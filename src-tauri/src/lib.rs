mod commands;
mod errors;
mod models;
mod services;
mod updater;

use std::sync::{Arc, Mutex};

use services::{analyzer::Analyzer, junk::JunkFinder, monitor::Monitor, processes::Processes};
use tauri::{Emitter, Window, WindowEvent};

/// WebView2 does not tell the page that its window was minimised, so the page
/// would keep polling. Listened to in `src/lib/visibility.ts`.
const MINIMIZED_EVENT: &str = "window-minimized";

fn report_minimized(window: &Window, event: &WindowEvent) {
    static LAST_REPORTED: Mutex<bool> = Mutex::new(false);
    if !matches!(event, WindowEvent::Resized(_)) {
        return;
    }
    // While the event is being handled the window still gives its previous state,
    // and the size in the event is unreliable. Asking from another thread waits
    // for the event to finish. The lock makes the last answer the current one.
    let window = window.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let Ok(mut last) = LAST_REPORTED.lock() else {
            return;
        };
        let Ok(minimized) = window.is_minimized() else {
            return;
        };
        if *last != minimized {
            *last = minimized;
            // Failing only means the page keeps polling.
            let _ = window.emit(MINIMIZED_EVENT, minimized);
        }
    });
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Arc::new(Monitor::default()))
        .manage(Arc::new(Analyzer::default()))
        .manage(Arc::new(JunkFinder::default()))
        .manage(Arc::new(Processes::default()))
        .manage(updater::PendingUpdate::default())
        .on_window_event(report_minimized)
        .invoke_handler(tauri::generate_handler![
            commands::get_system_info,
            commands::get_resource_snapshot,
            commands::list_drives,
            commands::list_startup_entries,
            commands::set_startup_enabled,
            commands::scan_folder,
            commands::cancel_scan,
            commands::get_folder,
            commands::open_terminal,
            commands::check_clean,
            commands::clean_folder,
            commands::scan_junk,
            commands::stop_junk,
            commands::clean_junk,
            commands::get_recycle_bin,
            commands::open_recycle_bin,
            commands::list_processes,
            commands::get_process_icon,
            commands::end_process,
            updater::updates_supported,
            updater::check_update,
            updater::download_update,
            updater::install_update,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Rebyte");
}
