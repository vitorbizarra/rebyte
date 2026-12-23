//! Lists running processes and ends one when asked.

use std::{
    collections::HashSet,
    env,
    path::Path,
    sync::{Mutex, PoisonError},
    thread,
    time::{Duration, Instant},
};

use sysinfo::{Pid, Process, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

use crate::{
    errors::{AppError, AppResult},
    models::ProcessInfo,
    services::monitor::STALE_SAMPLE_AFTER,
};

/// Ending one of these takes Windows down or signs the user out.
const ESSENTIAL: [&str; 14] = [
    "System",
    "Registry",
    "Memory Compression",
    "Secure System",
    "smss.exe",
    "csrss.exe",
    "wininit.exe",
    "winlogon.exe",
    "services.exe",
    "lsass.exe",
    "lsaiso.exe",
    "svchost.exe",
    "fontdrvhost.exe",
    "dwm.exe",
];
const WEBVIEW: &str = "msedgewebview2.exe";
const END_TIMEOUT: Duration = Duration::from_secs(3);

/// Like `Monitor`, it samples only when asked: CPU load is the difference between two
/// calls, so the state lives here.
#[derive(Default)]
pub struct Processes {
    state: Mutex<Option<Sampler>>,
}

struct Sampler {
    system: System,
    sampled_at: Instant,
    has_cpu: bool,
}

impl Processes {
    pub fn list(&self) -> AppResult<Vec<ProcessInfo>> {
        let mut guard = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        let sampler = match guard.as_mut() {
            Some(sampler) => {
                let elapsed = sampler.sampled_at.elapsed();
                // Calls closer together than this give meaningless CPU figures.
                if elapsed >= sysinfo::MINIMUM_CPU_UPDATE_INTERVAL {
                    refresh(&mut sampler.system, ProcessesToUpdate::All);
                    sampler.sampled_at = Instant::now();
                    sampler.has_cpu = elapsed <= STALE_SAMPLE_AFTER;
                }
                sampler
            }
            None => {
                let mut system = new_system()?;
                refresh(&mut system, ProcessesToUpdate::All);
                guard.insert(Sampler {
                    system,
                    sampled_at: Instant::now(),
                    has_cpu: false,
                })
            }
        };
        Ok(describe(&sampler.system, sampler.has_cpu))
    }

    /// The icon of its program, as in `icons::of_program`.
    pub fn icon(&self, pid: u32, started_at: u64) -> AppResult<Vec<u8>> {
        let path = {
            let guard = self.state.lock().unwrap_or_else(PoisonError::into_inner);
            guard
                .as_ref()
                .and_then(|sampler| running(&sampler.system, Pid::from_u32(pid), started_at))
                .and_then(known_path)
                .map(Path::to_path_buf)
        };
        read_icon(&path.ok_or(AppError::Gone("This process has no known program file"))?)
    }

    /// `started_at` tells the process apart from a later one with the same number.
    pub fn end(&self, pid: u32, started_at: u64) -> AppResult<()> {
        let mut system = new_system()?;
        refresh(&mut system, ProcessesToUpdate::All);
        let pid = Pid::from_u32(pid);
        let Some(process) = running(&system, pid, started_at) else {
            return Err(AppError::Gone("This process has already ended"));
        };
        if is_essential(process) || own_family(&system).contains(&pid) {
            return Err(AppError::Protected(
                "Rebyte does not end this process, because Windows or Rebyte itself needs it"
                    .into(),
            ));
        }

        let name = process.name().to_string_lossy().into_owned();
        process.kill();
        let deadline = Instant::now() + END_TIMEOUT;
        while Instant::now() < deadline {
            refresh(&mut system, ProcessesToUpdate::Some(&[pid]));
            if running(&system, pid, started_at).is_none() {
                return Ok(());
            }
            thread::sleep(Duration::from_millis(50));
        }
        Err(AppError::PermissionDenied(format!(
            "{name} is still running. It may belong to Windows or to an administrator"
        )))
    }
}

/// Lower-case file names of everything that is running.
pub fn running_names() -> AppResult<HashSet<String>> {
    let mut system = new_system()?;
    system.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
    Ok(system
        .processes()
        .values()
        .map(|process| process.name().to_string_lossy().to_lowercase())
        .collect())
}

#[cfg(windows)]
fn read_icon(path: &Path) -> AppResult<Vec<u8>> {
    super::icons::of_program(path).map_err(|e| AppError::Internal(e.to_string()))
}

#[cfg(not(windows))]
fn read_icon(_: &Path) -> AppResult<Vec<u8>> {
    Err(AppError::Internal("icons need Windows".into()))
}

fn new_system() -> AppResult<System> {
    System::new().map_err(|e| AppError::SystemInfo(e.to_string()))
}

fn refresh(system: &mut System, which: ProcessesToUpdate) {
    system.refresh_processes_specifics(
        which,
        true,
        ProcessRefreshKind::nothing()
            .with_cpu()
            .with_memory()
            .with_exe(UpdateKind::OnlyIfNotSet),
    );
}

fn running(system: &System, pid: Pid, started_at: u64) -> Option<&Process> {
    system
        .process(pid)
        .filter(|process| process.start_time() == started_at)
}

fn describe(system: &System, has_cpu: bool) -> Vec<ProcessInfo> {
    let threads = thread::available_parallelism().map_or(1, |n| n.get()) as f32;
    let own = own_family(system);
    system
        .processes()
        .iter()
        // Number 0 stands for the time nothing runs.
        .filter(|(pid, _)| pid.as_u32() != 0)
        .map(|(pid, process)| ProcessInfo {
            pid: pid.as_u32(),
            name: process.name().to_string_lossy().into_owned(),
            // sysinfo counts one full thread as 100.
            cpu_percent: has_cpu.then(|| (process.cpu_usage() / threads).clamp(0.0, 100.0)),
            memory_bytes: process.memory(),
            path: known_path(process).map(|path| path.display().to_string()),
            parent_pid: process.parent().map(Pid::as_u32),
            started_at: process.start_time(),
            can_end: !is_essential(process) && !own.contains(pid),
        })
        .collect()
}

/// sysinfo gives an empty path when Windows does not tell, as for `System`.
fn known_path(process: &Process) -> Option<&Path> {
    process.exe().filter(|path| !path.as_os_str().is_empty())
}

fn is_essential(process: &Process) -> bool {
    is_essential_program(&process.name().to_string_lossy(), known_path(process))
}

fn is_essential_program(name: &str, path: Option<&Path>) -> bool {
    let listed = ESSENTIAL
        .iter()
        .any(|essential| name.eq_ignore_ascii_case(essential));
    // Malware likes these names. A known path outside Windows gives it away.
    listed && path.is_none_or(is_in_windows)
}

fn is_in_windows(path: &Path) -> bool {
    env::var("SystemRoot").map_or(true, |root| {
        path.to_string_lossy()
            .to_lowercase()
            .starts_with(&root.to_lowercase())
    })
}

/// Rebyte and the processes that draw its window. A terminal opened from it is not one.
fn own_family(system: &System) -> HashSet<Pid> {
    let mut family = HashSet::from([Pid::from_u32(std::process::id())]);
    loop {
        let before = family.len();
        for (pid, process) in system.processes() {
            if !process.name().eq_ignore_ascii_case(WEBVIEW) {
                continue;
            }
            let Some(parent) = process.parent().filter(|parent| family.contains(parent)) else {
                continue;
            };
            // Numbers are reused, so a "parent" may be younger than its child.
            let older = system
                .process(parent)
                .is_some_and(|parent| parent.start_time() <= process.start_time());
            if older {
                family.insert(*pid);
            }
        }
        if family.len() == before {
            return family;
        }
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn lists_this_process_and_measures_cpu() {
        let processes = Processes::default();
        let first = processes.list().unwrap();
        assert!(first.iter().all(|process| process.cpu_percent.is_none()));

        let busy = Instant::now();
        while busy.elapsed() < sysinfo::MINIMUM_CPU_UPDATE_INTERVAL * 2 {}
        let second = processes.list().unwrap();
        let own = second
            .iter()
            .find(|process| process.pid == std::process::id())
            .unwrap();
        assert!(own.cpu_percent.unwrap() > 0.0);
        assert!(own.memory_bytes > 0);
        assert!(own.path.is_some());
        assert!(!own.can_end);
    }

    #[test]
    fn tells_windows_programs_from_impostors() {
        let windows = env::var("SystemRoot").unwrap();
        let real = format!(r"{windows}\System32\svchost.exe");
        assert!(is_essential_program("svchost.exe", Some(Path::new(&real))));
        assert!(is_essential_program("System", None));
        let fake = Path::new(r"C:\Users\Ana\svchost.exe");
        assert!(!is_essential_program("svchost.exe", Some(fake)));
        assert!(!is_essential_program("notepad.exe", None));
    }

    #[test]
    fn never_reports_an_empty_path() {
        let list = Processes::default().list().unwrap();
        assert!(list.iter().all(|p| p.path.as_deref() != Some("")));
    }

    #[test]
    fn finds_icons_only_for_processes_it_listed() {
        let processes = Processes::default();
        assert!(processes.icon(std::process::id(), 0).is_err());
        let list = processes.list().unwrap();
        let own = list.iter().find(|p| p.pid == std::process::id()).unwrap();
        assert!(!processes.icon(own.pid, own.started_at).unwrap().is_empty());
        assert!(processes.icon(own.pid, own.started_at + 1).is_err());
    }

    #[test]
    fn protects_what_windows_needs() {
        let list = Processes::default().list().unwrap();
        for name in ["System", "csrss.exe", "winlogon.exe", "svchost.exe"] {
            let found: Vec<_> = list.iter().filter(|p| p.name == name).collect();
            assert!(!found.is_empty(), "{name} should be running");
            assert!(found.iter().all(|process| !process.can_end), "{name}");
        }
    }

    #[test]
    fn ends_only_the_process_it_was_asked_to() {
        // Started through PowerShell, which exits, so nothing here holds it open.
        let started = std::process::Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-Command",
                "(Start-Process ping.exe '-n 60 127.0.0.1' -WindowStyle Hidden -PassThru).Id",
            ])
            .output()
            .unwrap();
        let pid: u32 = String::from_utf8_lossy(&started.stdout)
            .trim()
            .parse()
            .unwrap();
        let processes = Processes::default();
        let find = || {
            let list = Processes::default().list().unwrap();
            list.into_iter().find(|process| process.pid == pid)
        };
        let ping = find().unwrap();
        assert_eq!(ping.name.to_lowercase(), "ping.exe");
        assert!(ping.can_end);

        let other = processes.end(pid, ping.started_at + 1);
        assert!(matches!(other, Err(AppError::Gone(_))));
        assert!(find().is_some());

        processes.end(pid, ping.started_at).unwrap();
        assert!(find().is_none());
    }

    #[test]
    fn refuses_to_end_itself() {
        let own = std::process::id();
        let list = Processes::default().list().unwrap();
        let process = list.iter().find(|process| process.pid == own).unwrap();
        let refused = Processes::default().end(own, process.started_at);
        assert!(matches!(refused, Err(AppError::Protected(_))));
    }
}
