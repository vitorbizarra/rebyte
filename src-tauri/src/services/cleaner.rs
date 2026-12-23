//! Empties a folder into the Recycle Bin. The folder itself stays, and so do links,
//! because the scan does not show them.

use std::{
    env, fs, io,
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
};

use crate::{
    errors::{AppError, AppResult},
    models::{BinInfo, CleanProgress},
    services::storage,
};

pub struct Outcome {
    pub moved: usize,
    /// In use, not allowed, or impossible to recycle.
    pub failed: usize,
}

/// What `clean` would move. Fails when the folder is one that must not be emptied.
pub fn entries(folder: &Path) -> AppResult<Vec<PathBuf>> {
    let folder = resolve(folder)?;
    if let Some(reason) = Places::on_this_machine().reason_to_keep(&folder) {
        return Err(refusal(reason));
    }
    if !is_on_local_drive(&folder)? {
        return Err(refusal("network folders have no Recycle Bin"));
    }

    let failed = |e| AppError::io(format!("Could not open {}", folder.display()), e);
    let mut entries = Vec::new();
    for entry in fs::read_dir(&folder).map_err(failed)? {
        let entry = entry.map_err(failed)?;
        if !entry.file_type().map_err(failed)?.is_symlink() {
            entries.push(entry.path());
        }
    }
    Ok(entries)
}

fn refusal(reason: &str) -> AppError {
    AppError::Protected(format!("Rebyte does not clean this folder: {reason}"))
}

/// Whether deleting here also deletes from the cloud and the user's other devices.
pub fn is_synced(folder: &Path) -> bool {
    let Ok(folder) = resolve(folder) else {
        return false;
    };
    ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"]
        .into_iter()
        .filter_map(place)
        .any(|root| folder.starts_with(root))
}

pub fn clean(
    folder: &Path,
    stop: &AtomicBool,
    on_progress: impl Fn(CleanProgress) + Send,
) -> AppResult<Outcome> {
    move_to_bin(&entries(folder)?, stop, on_progress)
}

/// The caller has to know that these may go: only `entries` checks that.
#[cfg(windows)]
pub fn move_to_bin(
    paths: &[PathBuf],
    stop: &AtomicBool,
    on_progress: impl Fn(CleanProgress) + Send,
) -> AppResult<Outcome> {
    use super::recycle::RecycleBin;

    // COM belongs to a thread, so it gets one that ends with the work.
    std::thread::scope(|scope| {
        let work = scope.spawn(move || {
            let bin = RecycleBin::open().map_err(|e| AppError::Internal(e.to_string()))?;
            let mut outcome = Outcome {
                moved: 0,
                failed: 0,
            };
            for (done, path) in paths.iter().enumerate() {
                if stop.load(Ordering::Relaxed) {
                    break;
                }
                on_progress(CleanProgress {
                    done,
                    total: paths.len(),
                });
                if bin.take(path) {
                    outcome.moved += 1;
                } else {
                    outcome.failed += 1;
                }
            }
            Ok(outcome)
        });
        work.join()
            .map_err(|_| AppError::Internal("cleaning stopped unexpectedly".into()))?
    })
}

#[cfg(not(windows))]
pub fn move_to_bin(
    _: &[PathBuf],
    _: &AtomicBool,
    _: impl Fn(CleanProgress) + Send,
) -> AppResult<Outcome> {
    Err(AppError::Internal("cleaning needs Windows".into()))
}

#[cfg(windows)]
pub fn bin_info() -> AppResult<BinInfo> {
    super::recycle::info().map_err(|e| AppError::Internal(e.to_string()))
}

#[cfg(not(windows))]
pub fn bin_info() -> AppResult<BinInfo> {
    Err(AppError::Internal("the Recycle Bin needs Windows".into()))
}

/// Emptying it is left to Windows, which asks first.
pub fn open_bin() -> AppResult<()> {
    std::process::Command::new("explorer.exe")
        .arg("shell:RecycleBinFolder")
        .spawn()
        .map(drop)
        .map_err(|e| AppError::io("Could not open the Recycle Bin".to_string(), e))
}

/// The real path: no links, short names or odd casing that could slip past the rules.
fn resolve(path: &Path) -> AppResult<PathBuf> {
    real_path(path).map_err(|e| AppError::io(format!("Could not open {}", path.display()), e))
}

fn real_path(path: &Path) -> io::Result<PathBuf> {
    let real = fs::canonicalize(path)?;
    // The shell does not take the \\?\ form. Network paths keep it and are refused.
    let text = real.to_string_lossy();
    Ok(match text.strip_prefix(r"\\?\") {
        Some(plain) if !plain.starts_with("UNC") => plain.into(),
        _ => real,
    })
}

fn place(variable: &str) -> Option<PathBuf> {
    real_path(Path::new(&env::var_os(variable)?)).ok()
}

fn is_on_local_drive(folder: &Path) -> AppResult<bool> {
    let drives = storage::list_drives()?;
    Ok(drives
        .iter()
        .any(|drive| folder.starts_with(&drive.mount_point)))
}

struct Places {
    /// Windows and installed programs: nothing at or below these.
    system: Vec<PathBuf>,
    /// Home and its AppData folders: not these as a whole, but folders inside are fine.
    personal: Vec<PathBuf>,
    /// Rebyte's own program file.
    program: Option<PathBuf>,
}

impl Places {
    fn on_this_machine() -> Self {
        let local = place("LOCALAPPDATA");
        let app_data = local.as_deref().and_then(Path::parent).map(PathBuf::from);
        Self {
            system: [
                "SystemRoot",
                "ProgramFiles",
                "ProgramFiles(x86)",
                "ProgramW6432",
                "ProgramData",
            ]
            .into_iter()
            .filter_map(place)
            .collect(),
            personal: [place("USERPROFILE"), place("APPDATA"), local]
                .into_iter()
                .flatten()
                .chain(app_data.iter().map(|dir| dir.join("LocalLow")))
                .collect(),
            program: env::current_exe().and_then(|exe| real_path(&exe)).ok(),
        }
    }

    fn reason_to_keep(&self, folder: &Path) -> Option<&'static str> {
        let Some(parent) = folder.parent() else {
            return Some("a whole drive is too much to clean at once");
        };
        let at_drive_root = |name: &str| {
            name.starts_with('$')
                || ["System Volume Information", "Recovery", "Boot", "EFI"]
                    .iter()
                    .any(|system| name.eq_ignore_ascii_case(system))
        };
        let top = folder.components().nth(2).map(|c| c.as_os_str());
        if self.system.iter().any(|dir| folder.starts_with(dir))
            || top.is_some_and(|name| at_drive_root(&name.to_string_lossy()))
        {
            return Some("Windows or installed programs need what is in it");
        }
        let holds = |dir: &PathBuf| dir.starts_with(folder);
        if self.system.iter().any(holds) {
            return Some("it holds Windows or installed programs");
        }
        // Next to this user's home are the homes of others.
        if self.personal.iter().any(holds)
            || self.personal.first().and_then(|home| home.parent()) == Some(parent)
        {
            return Some("it holds a user's settings and files. Open a folder inside it");
        }
        if self.program.as_ref().is_some_and(holds) {
            return Some("Rebyte is running from it");
        }
        None
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::services::test_support::TempTree;

    #[test]
    fn keeps_folders_that_would_break_something() {
        let places = Places {
            system: vec![r"C:\Windows".into(), r"C:\Program Files".into()],
            personal: vec![
                r"C:\Users\Ana".into(),
                r"C:\Users\Ana\AppData\Roaming".into(),
                r"C:\Users\Ana\AppData\Local".into(),
            ],
            program: Some(r"D:\Tools\Rebyte\rebyte.exe".into()),
        };
        for kept in [
            r"C:\",
            r"D:\",
            r"C:\Windows",
            r"C:\Windows\Temp",
            r"C:\Program Files\App",
            r"C:\$Recycle.Bin\S-1-5",
            r"D:\System Volume Information",
            r"C:\Users",
            r"C:\Users\Ana",
            r"C:\Users\Rui",
            r"C:\Users\Ana\AppData",
            r"C:\Users\Ana\AppData\Local",
            r"D:\Tools",
            r"D:\Tools\Rebyte",
        ] {
            assert!(places.reason_to_keep(Path::new(kept)).is_some(), "{kept}");
        }
        for allowed in [
            r"C:\Users\Ana\Downloads",
            r"C:\Users\Ana\AppData\Local\Temp",
            r"C:\WindowsOld",
            r"D:\Games",
            r"D:\Tools\Other",
        ] {
            assert_eq!(places.reason_to_keep(Path::new(allowed)), None, "{allowed}");
        }
    }

    #[test]
    fn recognises_the_real_places() {
        for variable in ["SystemRoot", "ProgramFiles", "USERPROFILE", "LOCALAPPDATA"] {
            // Another casing must not get past the rules.
            let path = env::var(variable).unwrap().to_uppercase();
            assert!(
                matches!(entries(Path::new(&path)), Err(AppError::Protected(_))),
                "{path}"
            );
        }
    }

    #[test]
    fn leaves_links_alone() {
        let temp = TempTree::new("clean-links", &[("real/file", 1), ("top", 1)]);
        temp.link("link", "real");
        let names: Vec<_> = entries(&temp.0)
            .unwrap()
            .iter()
            .map(|path| path.file_name().unwrap().to_owned())
            .collect();
        assert_eq!(names, ["real", "top"]);
    }

    #[test]
    #[ignore = "leaves two items in the Recycle Bin"]
    fn moves_contents_to_the_bin_and_reports_what_stays() {
        use std::os::windows::fs::OpenOptionsExt;

        let temp = TempTree::new("clean", &[("a/deep/file", 10), ("free", 10), ("busy", 10)]);
        let busy = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(temp.0.join("busy"))
            .unwrap();
        let outcome = clean(&temp.0, &AtomicBool::new(false), |_| {}).unwrap();
        drop(busy);

        assert_eq!((outcome.moved, outcome.failed), (2, 1));
        assert!(temp.0.join("busy").exists());
        assert!(!temp.0.join("a").exists() && !temp.0.join("free").exists());
    }

    #[test]
    fn stops_when_asked() {
        let temp = TempTree::new("clean-stop", &[("file", 1)]);
        let outcome = clean(&temp.0, &AtomicBool::new(true), |_| {}).unwrap();
        assert_eq!((outcome.moved, outcome.failed), (0, 0));
        assert!(temp.0.join("file").exists());
    }
}
