//! Thin Tauri handlers: move work off the main thread and delegate to services.

use std::sync::Arc;

use tauri::State;

use crate::{
    errors::{AppError, AppResult},
    models::{DriveInfo, ResourceSnapshot, StartupReport, SystemInfo},
    services::{monitor::Monitor, startup, storage},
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
