//! Read-only discovery of startup applications from the `Run` registry keys and
//! the Startup folders. Store apps, services and scheduled tasks are not covered.

use crate::{errors::AppResult, models::StartupReport};

#[cfg(windows)]
pub fn list_startup_entries() -> AppResult<StartupReport> {
    Ok(imp::collect())
}

#[cfg(not(windows))]
pub fn list_startup_entries() -> AppResult<StartupReport> {
    Err(crate::errors::AppError::SystemInfo(
        "startup applications are only supported on Windows".into(),
    ))
}

#[cfg(windows)]
mod imp {
    use std::{fs, io, path::PathBuf};

    use winreg::{
        HKCU, HKLM, RegKey,
        enums::{KEY_READ, KEY_WOW64_32KEY, KEY_WOW64_64KEY},
        types::FromRegValue,
    };

    use crate::{
        errors::AppError,
        models::{StartupEntry, StartupReport, StartupSource},
    };

    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const EXPLORER: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer";

    pub fn collect() -> StartupReport {
        let mut report = StartupReport {
            entries: Vec::new(),
            warnings: Vec::new(),
        };
        let sources = [
            StartupSource::UserRegistry,
            StartupSource::MachineRegistry,
            StartupSource::MachineRegistry32,
            StartupSource::UserFolder,
            StartupSource::CommonFolder,
        ];
        for source in sources {
            match read_source(source) {
                Ok(entries) => report.entries.extend(entries),
                // Most machines lack at least one of these locations.
                Err(e) if e.kind() == io::ErrorKind::NotFound => {}
                Err(e) => report
                    .warnings
                    .push(AppError::io(format!("Could not read {source:?}"), e).to_string()),
            }
        }
        report
            .entries
            .sort_by_key(|entry| entry.name.to_lowercase());
        report
    }

    fn read_source(source: StartupSource) -> io::Result<Vec<StartupEntry>> {
        match source {
            StartupSource::UserRegistry => read_run_key(HKCU, 0, "Run", source),
            StartupSource::MachineRegistry => read_run_key(HKLM, KEY_WOW64_64KEY, "Run", source),
            StartupSource::MachineRegistry32 => {
                read_run_key(HKLM, KEY_WOW64_32KEY, "Run32", source)
            }
            StartupSource::UserFolder => read_folder(HKCU, "Startup", source),
            StartupSource::CommonFolder => read_folder(HKLM, "Common Startup", source),
        }
    }

    fn read_run_key(
        root: &RegKey,
        view: u32,
        approved_name: &str,
        source: StartupSource,
    ) -> io::Result<Vec<StartupEntry>> {
        let key = root.open_subkey_with_flags(RUN, KEY_READ | view)?;
        let approved = open_approved(root, approved_name)?;
        let mut entries = Vec::new();
        for value in key.enum_values() {
            let (name, value) = value?;
            // The unnamed default value is not a startup entry, nor is non-text data.
            let Ok(command) = String::from_reg_value(&value) else {
                continue;
            };
            if name.is_empty() || command.trim().is_empty() {
                continue;
            }
            entries.push(StartupEntry {
                enabled: is_enabled(approved.as_ref(), &name)?,
                name,
                command,
                source,
            });
        }
        Ok(entries)
    }

    fn read_folder(
        root: &RegKey,
        value_name: &str,
        source: StartupSource,
    ) -> io::Result<Vec<StartupEntry>> {
        // "Shell Folders" holds the expanded path and follows folder redirection.
        let folder: String = root
            .open_subkey_with_flags(format!(r"{EXPLORER}\Shell Folders"), KEY_READ)?
            .get_value(value_name)?;
        let approved = open_approved(root, "StartupFolder")?;
        let mut entries = Vec::new();
        for item in fs::read_dir(PathBuf::from(folder))? {
            let item = item?;
            let file_name = item.file_name().to_string_lossy().into_owned();
            if file_name.eq_ignore_ascii_case("desktop.ini") || !item.file_type()?.is_file() {
                continue;
            }
            let path = item.path();
            entries.push(StartupEntry {
                name: path
                    .file_stem()
                    .map_or_else(|| file_name.clone(), |s| s.to_string_lossy().into_owned()),
                command: path.display().to_string(),
                source,
                enabled: is_enabled(approved.as_ref(), &file_name)?,
            });
        }
        Ok(entries)
    }

    fn open_approved(root: &RegKey, name: &str) -> io::Result<Option<RegKey>> {
        optional(root.open_subkey_with_flags(
            format!(r"{EXPLORER}\StartupApproved\{name}"),
            KEY_READ | KEY_WOW64_64KEY,
        ))
    }

    fn is_enabled(approved: Option<&RegKey>, name: &str) -> io::Result<bool> {
        let Some(key) = approved else {
            return Ok(true);
        };
        let value = optional(key.get_raw_value(name))?;
        Ok(value.is_none_or(|value| approved_flag_enabled(&value.bytes)))
    }

    fn optional<T>(result: io::Result<T>) -> io::Result<Option<T>> {
        match result {
            Ok(value) => Ok(Some(value)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(e) => Err(e),
        }
    }

    /// Task Manager records its on/off switch in the first byte: even (`02`, `06`)
    /// means enabled, odd (`03`, `07`) disabled. No record means never disabled.
    fn approved_flag_enabled(bytes: &[u8]) -> bool {
        bytes.first().is_none_or(|flag| flag & 1 == 0)
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn decodes_task_manager_flag() {
            assert!(approved_flag_enabled(&[0x02, 0, 0]));
            assert!(approved_flag_enabled(&[0x06, 0, 0]));
            assert!(!approved_flag_enabled(&[0x03, 0, 0]));
            assert!(!approved_flag_enabled(&[0x07, 0, 0]));
            assert!(approved_flag_enabled(&[]));
        }

        #[test]
        fn reads_every_source_on_this_machine() {
            let report = collect();
            assert!(report.warnings.is_empty(), "{:?}", report.warnings);
        }
    }
}
