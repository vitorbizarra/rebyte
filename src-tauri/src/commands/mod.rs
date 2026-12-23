//! Thin Tauri handlers: move work off the main thread and delegate to services.

use std::sync::Arc;

use tauri::{State, ipc::Channel};

use crate::{
    errors::{AppError, AppResult},
    models::{
        DriveInfo, FolderView, ResourceSnapshot, ScanProgress, ScanReport, StartupReport,
        SystemInfo,
    },
    services::{analyzer::Analyzer, monitor::Monitor, startup, storage, terminal},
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

/// Takes the id of a scanned folder, never a path.
#[tauri::command]
pub async fn open_terminal(id: usize, analyzer: State<'_, Arc<Analyzer>>) -> AppResult<()> {
    let analyzer = Arc::clone(&analyzer);
    blocking(move || terminal::open(&analyzer.path(id)?)).await
}
