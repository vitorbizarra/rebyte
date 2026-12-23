//! Thin Tauri handlers: move work off the main thread and delegate to services.

use std::sync::{Arc, atomic::AtomicBool};

use tauri::{
    State,
    ipc::{Channel, Response},
};

use crate::{
    errors::{AppError, AppResult},
    models::{
        BinInfo, CleanCheck, CleanProgress, CleanReport, DriveInfo, FolderView, JunkCleanReport,
        JunkKind, JunkReport, ProcessInfo, ResourceSnapshot, ScanProgress, ScanReport,
        StartupReport, StartupSource, SystemInfo,
    },
    services::{
        analyzer::Analyzer, cleaner, junk::JunkFinder, monitor::Monitor, processes::Processes,
        startup, storage, terminal,
    },
};

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> AppResult<T> + Send + 'static,
) -> AppResult<T> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?
}

#[tauri::command]
pub async fn get_system_info(monitor: State<'_, Arc<Monitor>>) -> AppResult<SystemInfo> {
    let monitor = Arc::clone(&monitor);
    blocking(move || monitor.system_info()).await
}

#[tauri::command]
pub async fn get_resource_snapshot(
    monitor: State<'_, Arc<Monitor>>,
) -> AppResult<ResourceSnapshot> {
    let monitor = Arc::clone(&monitor);
    blocking(move || monitor.snapshot()).await
}

#[tauri::command]
pub async fn list_drives() -> AppResult<Vec<DriveInfo>> {
    blocking(storage::list_drives).await
}

#[tauri::command]
pub async fn list_startup_entries() -> AppResult<StartupReport> {
    blocking(startup::list_startup_entries).await
}

#[tauri::command]
pub async fn set_startup_enabled(
    source: StartupSource,
    id: String,
    enabled: bool,
) -> AppResult<()> {
    blocking(move || startup::set_startup_enabled(source, &id, enabled)).await
}

#[tauri::command]
pub async fn scan_folder(
    path: String,
    on_progress: Channel<ScanProgress>,
    analyzer: State<'_, Arc<Analyzer>>,
) -> AppResult<ScanReport> {
    let analyzer = Arc::clone(&analyzer);
    blocking(move || {
        analyzer.scan(&path, |progress| {
            // Failing only means nobody is listening any more.
            let _ = on_progress.send(progress);
        })
    })
    .await
}

#[tauri::command]
pub fn cancel_scan(analyzer: State<'_, Arc<Analyzer>>) {
    analyzer.cancel();
}

#[tauri::command]
pub async fn get_folder(id: usize, analyzer: State<'_, Arc<Analyzer>>) -> AppResult<FolderView> {
    let analyzer = Arc::clone(&analyzer);
    blocking(move || analyzer.folder(id)).await
}

// The commands below take the id of a scanned folder, never a path.

#[tauri::command]
pub async fn open_terminal(id: usize, analyzer: State<'_, Arc<Analyzer>>) -> AppResult<()> {
    let analyzer = Arc::clone(&analyzer);
    blocking(move || terminal::open(&analyzer.path(id)?)).await
}

#[tauri::command]
pub async fn check_clean(id: usize, analyzer: State<'_, Arc<Analyzer>>) -> AppResult<CleanCheck> {
    let analyzer = Arc::clone(&analyzer);
    blocking(move || {
        let path = analyzer.path(id)?;
        // First, because it refuses protected folders.
        let items = cleaner::entries(&path)?.len();
        Ok(CleanCheck {
            folder: analyzer.refresh(id, &analyzer.start())?,
            items,
            synced: cleaner::is_synced(&path),
        })
    })
    .await
}

#[tauri::command]
pub async fn clean_folder(
    id: usize,
    on_progress: Channel<CleanProgress>,
    analyzer: State<'_, Arc<Analyzer>>,
) -> AppResult<CleanReport> {
    let analyzer = Arc::clone(&analyzer);
    blocking(move || {
        let outcome = cleaner::clean(&analyzer.path(id)?, &analyzer.start(), |progress| {
            // Failing only means nobody is listening any more.
            let _ = on_progress.send(progress);
        })?;
        Ok(CleanReport {
            moved: outcome.moved,
            failed: outcome.failed,
            // Not stoppable: the files have moved, so the result has to arrive.
            folder: analyzer.refresh(id, &AtomicBool::new(false))?,
        })
    })
    .await
}

#[tauri::command]
pub async fn scan_junk(finder: State<'_, Arc<JunkFinder>>) -> AppResult<JunkReport> {
    let finder = Arc::clone(&finder);
    blocking(move || finder.scan()).await
}

#[tauri::command]
pub fn stop_junk(finder: State<'_, Arc<JunkFinder>>) {
    finder.stop();
}

/// Takes ids from the last scan, never paths.
#[tauri::command]
pub async fn clean_junk(
    kinds: Vec<JunkKind>,
    except: Vec<usize>,
    on_progress: Channel<CleanProgress>,
    finder: State<'_, Arc<JunkFinder>>,
) -> AppResult<JunkCleanReport> {
    let finder = Arc::clone(&finder);
    blocking(move || {
        finder.clean(&kinds, &except, |progress| {
            let _ = on_progress.send(progress);
        })
    })
    .await
}

#[tauri::command]
pub async fn get_recycle_bin() -> AppResult<BinInfo> {
    blocking(cleaner::bin_info).await
}

#[tauri::command]
pub async fn open_recycle_bin() -> AppResult<()> {
    blocking(cleaner::open_bin).await
}

#[tauri::command]
pub async fn list_processes(processes: State<'_, Arc<Processes>>) -> AppResult<Vec<ProcessInfo>> {
    let processes = Arc::clone(&processes);
    blocking(move || processes.list()).await
}

/// Raw pixels, because JSON would make them several times larger.
#[tauri::command]
pub async fn get_process_icon(
    pid: u32,
    started_at: u64,
    processes: State<'_, Arc<Processes>>,
) -> AppResult<Response> {
    let processes = Arc::clone(&processes);
    blocking(move || processes.icon(pid, started_at).map(Response::new)).await
}

#[tauri::command]
pub async fn end_process(
    pid: u32,
    started_at: u64,
    processes: State<'_, Arc<Processes>>,
) -> AppResult<()> {
    let processes = Arc::clone(&processes);
    blocking(move || processes.end(pid, started_at)).await
}
