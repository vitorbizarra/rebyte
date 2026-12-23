//! App updates from GitHub Releases, through Tauri's updater plugin. This is the
//! only part of Rebyte that uses the network, and only when the UI asks for it.
//! A package is installed only if its signature matches the public key in
//! `tauri.conf.json`.

use std::sync::{Mutex, MutexGuard};

use serde::Serialize;
use tauri::{AppHandle, State, ipc::Channel};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

use crate::errors::{AppError, AppResult};

struct Pending {
    update: Update,
    /// The verified package, once downloaded.
    package: Option<Vec<u8>>,
}

/// The update found by the last check.
#[derive(Default)]
pub struct PendingUpdate(Mutex<Option<Pending>>);

impl PendingUpdate {
    fn lock(&self) -> AppResult<MutexGuard<'_, Option<Pending>>> {
        self.0
            .lock()
            .map_err(|_| AppError::Internal("update state is poisoned".into()))
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    version: String,
    notes: String,
}

fn describe(error: Error) -> AppError {
    AppError::Update(match error {
        Error::Reqwest(_) | Error::Network(_) => "Could not connect to GitHub".into(),
        Error::ReleaseNotFound => "No published release was found on GitHub".into(),
        Error::TargetNotFound(_) | Error::TargetsNotFound(_) => {
            "The new version has no package for this system".into()
        }
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => {
            "The package signature is not valid, so it was discarded".into()
        }
        other => format!("Update failed: {other}"),
    })
}

/// False in development and in builds without a public key, such as forks.
#[tauri::command]
pub fn updates_supported(app: AppHandle) -> bool {
    let updater = app.config().plugins.0.get("updater");
    let key = updater.and_then(|c| c["pubkey"].as_str()).unwrap_or("");
    !tauri::is_dev() && !key.is_empty()
}

/// Looks for a newer version. `None` when this one is current.
#[tauri::command]
pub async fn check_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> AppResult<Option<UpdateInfo>> {
    let update = app
        .updater()
        .map_err(describe)?
        .check()
        .await
        .map_err(describe)?;
    let info = update.as_ref().map(|update| UpdateInfo {
        version: update.version.clone(),
        notes: update.body.clone().unwrap_or_default(),
    });
    *pending.lock()? = update.map(|update| Pending {
        update,
        package: None,
    });
    Ok(info)
}

/// Downloads the package and verifies its signature, without installing it.
/// Reports progress as a percentage.
#[tauri::command]
pub async fn download_update(
    pending: State<'_, PendingUpdate>,
    on_progress: Channel<u8>,
) -> AppResult<()> {
    let update = pending
        .lock()?
        .as_ref()
        .map(|pending| pending.update.clone())
        .ok_or_else(|| AppError::Update("There is no update to download".into()))?;

    let mut received: u64 = 0;
    let mut last_sent = 0;
    let package = update
        .download(
            |chunk, total| {
                received += chunk as u64;
                let Some(total) = total.filter(|total| *total > 0) else {
                    return;
                };
                let percent = (received * 100 / total).min(100) as u8;
                if percent > last_sent {
                    last_sent = percent;
                    // The page may have reloaded; the download still counts.
                    let _ = on_progress.send(percent);
                }
            },
            || {},
        )
        .await
        .map_err(describe)?;
    *pending.lock()? = Some(Pending {
        update,
        package: Some(package),
    });
    Ok(())
}

/// Installs the downloaded package. On Windows the installer closes the app and
/// reopens it.
#[tauri::command]
pub async fn install_update(app: AppHandle, pending: State<'_, PendingUpdate>) -> AppResult<()> {
    // The package stays in memory so a failed install can be retried.
    let (update, package) = match &*pending.lock()? {
        Some(Pending {
            update,
            package: Some(package),
        }) => (update.clone(), package.clone()),
        _ => {
            return Err(AppError::Update(
                "The update has not been downloaded yet".into(),
            ));
        }
    };
    tauri::async_runtime::spawn_blocking(move || update.install(package))
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?
        .map_err(describe)?;
    app.restart()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mismatched_version_is_reported_as_a_bad_signature() {
        let error = describe(Error::SignedVersionMismatch {
            signed: "0.1.0".into(),
            announced: "9.0.0".into(),
        });
        assert!(error.to_string().contains("signature"));
    }

    /// Without these, a forged latest.json could roll the app back to an old version.
    #[test]
    fn config_rejects_downgrades_and_plain_http() {
        let conf: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let updater = &conf["plugins"]["updater"];
        assert_eq!(updater["requireSignedVersion"], true);
        assert!(updater["allowDowngrades"].is_null());
        for url in updater["endpoints"].as_array().unwrap() {
            assert!(url.as_str().unwrap().starts_with("https://"));
        }
    }
}
