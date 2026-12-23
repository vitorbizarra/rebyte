use std::{io, path::Path, process::Command};

use crate::errors::{AppError, AppResult};

/// Opens Windows Terminal in a folder, or PowerShell where it is not installed.
pub fn open(folder: &Path) -> AppResult<()> {
    let failed = |e| {
        AppError::io(
            format!("Could not open a terminal in {}", folder.display()),
            e,
        )
    };
    if !folder.is_dir() {
        return Err(failed(io::ErrorKind::NotFound.into()));
    }
    // "." because Windows Terminal reads a semicolon in a path as a new command.
    let opened = Command::new("wt.exe")
        .args(["-d", "."])
        .current_dir(folder)
        .spawn();
    match opened {
        // conhost gives PowerShell a window and input of its own. Started directly, it
        // would share Rebyte's, and close at once when those lead nowhere.
        Err(e) if e.kind() == io::ErrorKind::NotFound => Command::new("conhost.exe")
            .arg("powershell.exe")
            .current_dir(folder)
            .spawn(),
        other => other,
    }
    .map(drop)
    .map_err(failed)
}
