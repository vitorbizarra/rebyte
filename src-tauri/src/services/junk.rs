//! Finds files that programs leave behind and can do without. Finding only reads;
//! removing goes through `cleaner`, which moves things to the Recycle Bin.

use std::{
    collections::HashSet,
    env, fs, io,
    path::{Path, PathBuf},
    sync::{
        Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, SystemTime},
};

use crate::{
    errors::{AppError, AppResult},
    models::{CleanProgress, JunkCategory, JunkCleanReport, JunkItem, JunkKind, JunkReport},
    services::{
        cleaner, processes,
        stop::{StopSwitch, lock},
    },
};

/// Setups and open programs still use what is newer.
const UNUSED_AFTER: Duration = Duration::from_secs(7 * 24 * 60 * 60);
const MAX_LISTED: usize = 100;

const KINDS: [JunkKind; 4] = [
    JunkKind::Temporary,
    JunkKind::BrowserCache,
    JunkKind::CrashReports,
    JunkKind::GraphicsCache,
];

/// Holds what the last scan found, so the window can only ask for those files.
#[derive(Default)]
pub struct JunkFinder {
    stop: StopSwitch,
    last: Mutex<Findings>,
}

#[derive(Default)]
struct Findings {
    found: Vec<Found>,
    /// Browsers that were open, and so left out.
    open_programs: Vec<&'static str>,
}

struct Found {
    kind: JunkKind,
    path: PathBuf,
    size: u64,
    files: u64,
    /// Must not be running when this is removed.
    program: Option<&'static str>,
}

impl JunkFinder {
    pub fn scan(&self) -> AppResult<JunkReport> {
        let stop = self.stop.renew();
        let findings = Sources::on_this_machine().find(&processes::running_names()?, &stop)?;
        let report = findings.report();
        *lock(&self.last) = findings;
        Ok(report)
    }

    pub fn stop(&self) {
        self.stop.stop();
    }

    /// Moves the chosen kinds, except for single items the user wants to keep.
    pub fn clean(
        &self,
        kinds: &[JunkKind],
        except: &[usize],
        on_progress: impl Fn(CleanProgress) + Send,
    ) -> AppResult<JunkCleanReport> {
        let stop = self.stop.renew();
        let running = processes::running_names()?;
        let mut last = lock(&self.last);
        let mut skipped = 0;
        let mut chosen = Vec::new();
        for (id, found) in last.found.iter().enumerate() {
            if !kinds.contains(&found.kind) || except.contains(&id) {
                continue;
            }
            // Time has passed since the scan.
            if found.is_in_use(&running, &stop) {
                skipped += 1;
            } else {
                chosen.push(found.path.clone());
            }
        }
        let outcome = cleaner::move_to_bin(&chosen, &stop, on_progress)?;

        let mut moved_bytes = 0;
        let chosen: HashSet<_> = chosen.into_iter().collect();
        last.found.retain(|found| {
            let gone = fs::symlink_metadata(&found.path)
                .is_err_and(|e| e.kind() == io::ErrorKind::NotFound);
            if gone && chosen.contains(&found.path) {
                moved_bytes += found.size;
            }
            !gone
        });
        Ok(JunkCleanReport {
            moved: outcome.moved,
            failed: outcome.failed + skipped,
            moved_bytes,
            left: last.report(),
        })
    }
}

impl Found {
    fn is_in_use(&self, running: &HashSet<String>, stop: &AtomicBool) -> bool {
        self.program.is_some_and(|name| running.contains(name))
            || self.kind == JunkKind::Temporary
                && !measure(&self.path, stop).is_ok_and(|now| now.is_unused())
    }
}

impl Findings {
    fn report(&self) -> JunkReport {
        let categories = KINDS
            .into_iter()
            .map(|kind| {
                let mut items: Vec<_> = self
                    .found
                    .iter()
                    .enumerate()
                    .filter(|(_, found)| found.kind == kind)
                    .map(|(id, found)| JunkItem {
                        id,
                        path: found.path.display().to_string(),
                        size_bytes: found.size,
                        files: found.files,
                    })
                    .collect();
                items.sort_by_key(|item| std::cmp::Reverse(item.size_bytes));
                JunkCategory {
                    kind,
                    size_bytes: items.iter().map(|item| item.size_bytes).sum(),
                    files: items.iter().map(|item| item.files).sum(),
                    unlisted: items.len().saturating_sub(MAX_LISTED),
                    items: {
                        items.truncate(MAX_LISTED);
                        items
                    },
                }
            })
            .collect();
        JunkReport {
            categories,
            open_programs: self.open_programs.iter().map(|&name| name.into()).collect(),
        }
    }
}

struct Browser {
    name: &'static str,
    process: &'static str,
    /// Holds one folder per profile.
    profiles: PathBuf,
    caches: &'static [&'static str],
}

struct Sources {
    temporary: Vec<PathBuf>,
    crash_reports: Vec<PathBuf>,
    graphics: Vec<PathBuf>,
    browsers: Vec<Browser>,
}

impl Sources {
    fn on_this_machine() -> Self {
        // Site data, history and sessions live elsewhere in the profile.
        const CHROMIUM: &[&str] = &["Cache", "Code Cache", "GPUCache"];
        let local = env::var_os("LOCALAPPDATA").map(PathBuf::from);
        let inside = |folders: &[&str]| -> Vec<PathBuf> {
            local
                .iter()
                .flat_map(|local| folders.iter().map(|folder| local.join(folder)))
                .collect()
        };
        let browser = |name, process, profiles: &str, caches| {
            Some(Browser {
                name,
                process,
                profiles: local.as_ref()?.join(profiles),
                caches,
            })
        };
        Self {
            temporary: env::var_os("TEMP").map(PathBuf::from).into_iter().collect(),
            crash_reports: inside(&[
                "CrashDumps",
                r"Microsoft\Windows\WER\ReportArchive",
                r"Microsoft\Windows\WER\ReportQueue",
            ]),
            graphics: inside(&[
                "D3DSCache",
                r"NVIDIA\DXCache",
                r"NVIDIA\GLCache",
                r"AMD\DxCache",
                r"AMD\DxcCache",
            ]),
            browsers: [
                browser(
                    "Google Chrome",
                    "chrome.exe",
                    r"Google\Chrome\User Data",
                    CHROMIUM,
                ),
                browser(
                    "Microsoft Edge",
                    "msedge.exe",
                    r"Microsoft\Edge\User Data",
                    CHROMIUM,
                ),
                browser(
                    "Brave",
                    "brave.exe",
                    r"BraveSoftware\Brave-Browser\User Data",
                    CHROMIUM,
                ),
                browser(
                    "Firefox",
                    "firefox.exe",
                    r"Mozilla\Firefox\Profiles",
                    &["cache2"],
                ),
            ]
            .into_iter()
            .flatten()
            .collect(),
        }
    }

    fn find(&self, running: &HashSet<String>, stop: &AtomicBool) -> AppResult<Findings> {
        let mut findings = Findings::default();
        let mut add = |kind, path: PathBuf, program| -> AppResult<()> {
            let measured = measure(&path, stop);
            if stop.load(Ordering::Relaxed) {
                return Err(AppError::Cancelled);
            }
            // What cannot be read cannot be judged, so it stays.
            let Ok(measured) = measured else {
                return Ok(());
            };
            if kind != JunkKind::Temporary || measured.is_unused() {
                findings.found.push(Found {
                    kind,
                    path,
                    size: measured.size,
                    files: measured.files,
                    program,
                });
            }
            Ok(())
        };

        for (kind, folders) in [
            (JunkKind::Temporary, &self.temporary),
            (JunkKind::CrashReports, &self.crash_reports),
            (JunkKind::GraphicsCache, &self.graphics),
        ] {
            for folder in folders {
                for path in entries(folder)? {
                    add(kind, path, None)?;
                }
            }
        }

        let mut open_programs = Vec::new();
        for browser in &self.browsers {
            let caches: Vec<_> = entries(&browser.profiles)?
                .iter()
                .flat_map(|profile| browser.caches.iter().map(|cache| profile.join(cache)))
                // Not `is_dir`, which follows links.
                .filter(|cache| fs::symlink_metadata(cache).is_ok_and(|found| found.is_dir()))
                .collect();
            if caches.is_empty() {
                continue;
            }
            if running.contains(browser.process) {
                open_programs.push(browser.name);
                continue;
            }
            for cache in caches {
                add(JunkKind::BrowserCache, cache, Some(browser.process))?;
            }
        }
        findings.open_programs = open_programs;
        Ok(findings)
    }
}

/// Like `cleaner::entries`, with its guards, for folders that need not exist.
fn entries(folder: &Path) -> AppResult<Vec<PathBuf>> {
    match fs::symlink_metadata(folder) {
        Err(_) => Ok(Vec::new()),
        Ok(_) => match cleaner::entries(folder) {
            Err(AppError::Protected(_) | AppError::PermissionDenied(_)) => Ok(Vec::new()),
            entries => entries,
        },
    }
}

struct Measured {
    size: u64,
    files: u64,
    newest: SystemTime,
}

impl Measured {
    fn is_unused(&self) -> bool {
        // A time in the future is an error, and says nothing.
        self.newest
            .elapsed()
            .is_ok_and(|elapsed| elapsed > UNUSED_AFTER)
    }
}

/// Everything at and below a path. Links are not followed.
fn measure(path: &Path, stop: &AtomicBool) -> io::Result<Measured> {
    let mut total = Measured {
        size: 0,
        files: 0,
        newest: SystemTime::UNIX_EPOCH,
    };
    let mut add = |metadata: &fs::Metadata| -> io::Result<()> {
        // Unpacked files keep their old change date, but not their creation date.
        total.newest = total
            .newest
            .max(metadata.modified()?)
            .max(metadata.created()?);
        if !metadata.is_dir() {
            total.size += metadata.len();
            total.files += 1;
        }
        Ok(())
    };

    let top = fs::symlink_metadata(path)?;
    add(&top)?;
    let mut folders = Vec::new();
    if top.is_dir() {
        folders.push(path.to_path_buf());
    }
    while let Some(folder) = folders.pop() {
        if stop.load(Ordering::Relaxed) {
            return Err(io::ErrorKind::Interrupted.into());
        }
        for entry in fs::read_dir(folder)? {
            let entry = entry?;
            let metadata = entry.metadata()?;
            add(&metadata)?;
            if metadata.is_dir() {
                folders.push(entry.path());
            }
        }
    }
    Ok(total)
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::services::test_support::TempTree;
    use std::os::windows::fs::{FileTimesExt, OpenOptionsExt};

    static KEEP_GOING: AtomicBool = AtomicBool::new(false);
    const DAY: Duration = Duration::from_secs(24 * 60 * 60);

    /// Makes a file or folder look `days` old.
    fn age(temp: &TempTree, path: &str, days: u32) {
        const FILE_FLAG_BACKUP_SEMANTICS: u32 = 0x0200_0000;
        let then = SystemTime::now() - DAY * days;
        fs::OpenOptions::new()
            .write(true)
            .custom_flags(FILE_FLAG_BACKUP_SEMANTICS)
            .open(temp.0.join(path))
            .unwrap()
            .set_times(fs::FileTimes::new().set_modified(then).set_created(then))
            .unwrap();
    }

    fn only(sources: impl FnOnce(&mut Sources)) -> Sources {
        let mut empty = Sources {
            temporary: vec![],
            crash_reports: vec![],
            graphics: vec![],
            browsers: vec![],
        };
        sources(&mut empty);
        empty
    }

    fn names(findings: &Findings) -> Vec<String> {
        let mut names: Vec<_> = findings
            .found
            .iter()
            .map(|found| found.path.file_name().unwrap().to_string_lossy().into())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn takes_only_temporary_files_unused_for_a_week() {
        let temp = TempTree::new(
            "junk-temp",
            &[("old", 5), ("new", 5), ("mixed/new", 5), ("stale/a/old", 7)],
        );
        temp.link("link", "stale");
        for (path, days) in [
            ("old", 8),
            ("mixed", 8),
            ("stale/a/old", 9),
            ("stale/a", 9),
            ("stale", 9),
        ] {
            age(&temp, path, days);
        }
        let findings = only(|s| s.temporary = vec![temp.0.clone()])
            .find(&HashSet::new(), &KEEP_GOING)
            .unwrap();
        assert_eq!(names(&findings), ["old", "stale"]);
        let report = findings.report();
        assert_eq!(report.categories[0].size_bytes, 12);
        assert_eq!(report.categories[0].files, 2);
        assert_eq!(report.categories[0].items[0].size_bytes, 7);
    }

    #[test]
    fn unpacked_files_with_old_dates_are_not_old() {
        let temp = TempTree::new("junk-unpacked", &[("setup", 1)]);
        let old = SystemTime::now() - DAY * 900;
        let file = fs::File::options()
            .write(true)
            .open(temp.0.join("setup"))
            .unwrap();
        file.set_modified(old).unwrap();
        assert!(
            !measure(&temp.0.join("setup"), &KEEP_GOING)
                .unwrap()
                .is_unused()
        );
    }

    #[test]
    fn takes_browser_caches_only_while_it_is_closed() {
        let temp = TempTree::new(
            "junk-browser",
            &[
                ("Default/Cache/data", 3),
                ("Default/History", 3),
                ("Profile 1/Cache/data", 4),
                ("Local State", 1),
            ],
        );
        let sources = only(|s| {
            s.browsers = vec![Browser {
                name: "Test",
                process: "test.exe",
                profiles: temp.0.clone(),
                caches: &["Cache"],
            }];
        });
        let closed = sources.find(&HashSet::new(), &KEEP_GOING).unwrap();
        assert_eq!(names(&closed), ["Cache", "Cache"]);
        assert_eq!(closed.report().categories[1].size_bytes, 7);

        let running = HashSet::from(["test.exe".to_owned()]);
        let open = sources.find(&running, &KEEP_GOING).unwrap();
        assert!(open.found.is_empty());
        assert_eq!(open.open_programs, ["Test"]);
        assert!(closed.found[0].is_in_use(&running, &KEEP_GOING));
    }

    #[test]
    fn ignores_missing_and_protected_folders() {
        let windows = PathBuf::from(env::var_os("SystemRoot").unwrap());
        let missing = windows.join("rebyte-does-not-exist");
        let findings = only(|s| s.crash_reports = vec![windows, missing])
            .find(&HashSet::new(), &KEEP_GOING)
            .unwrap();
        assert!(findings.found.is_empty());
    }

    #[test]
    fn stops_when_asked() {
        let temp = TempTree::new("junk-stop", &[("file", 1)]);
        let stopped = only(|s| s.graphics = vec![temp.0.clone()])
            .find(&HashSet::new(), &AtomicBool::new(true));
        assert!(matches!(stopped, Err(AppError::Cancelled)));
    }

    #[test]
    fn moves_nothing_that_was_not_chosen() {
        let temp = TempTree::new("junk-keep", &[("a", 1), ("b", 1)]);
        let findings = only(|s| s.graphics = vec![temp.0.clone()])
            .find(&HashSet::new(), &KEEP_GOING)
            .unwrap();
        let finder = JunkFinder::default();
        *lock(&finder.last) = findings;
        let other_kind = finder.clean(&[JunkKind::Temporary], &[], |_| {}).unwrap();
        let excepted = finder
            .clean(&[JunkKind::GraphicsCache], &[0, 1], |_| {})
            .unwrap();
        assert_eq!((other_kind.moved, excepted.moved), (0, 0));
        assert_eq!(excepted.left.categories[3].files, 2);
        assert!(temp.0.join("a").exists() && temp.0.join("b").exists());
    }
}
