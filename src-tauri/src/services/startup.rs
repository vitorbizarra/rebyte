//! Startup applications from the `Run` registry keys and the Startup folders. Store
//! apps, services and scheduled tasks are not covered.
//!
//! Turning one off writes the same record as Task Manager. The entry itself stays.

use crate::{
    errors::AppResult,
    models::{StartupReport, StartupSource},
};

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
pub fn set_startup_enabled(source: StartupSource, id: &str, enabled: bool) -> AppResult<()> {
    imp::set_enabled(source, id, enabled)
}

#[cfg(not(windows))]
pub fn set_startup_enabled(_: StartupSource, _: &str, _: bool) -> AppResult<()> {
    Err(crate::errors::AppError::SystemInfo(
        "startup applications are only supported on Windows".into(),
    ))
}

#[cfg(windows)]
mod imp {
    use std::{fs, io, path::PathBuf, time::SystemTime};

    use winreg::{
        HKCU, HKLM, RegKey, RegValue,
        enums::{KEY_READ, KEY_SET_VALUE, KEY_WOW64_32KEY, KEY_WOW64_64KEY, REG_BINARY},
        types::FromRegValue,
    };

    use crate::{
        errors::{AppError, AppResult},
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

    pub fn set_enabled(source: StartupSource, id: &str, enabled: bool) -> AppResult<()> {
        let failed = |e: io::Error| match e.kind() {
            io::ErrorKind::PermissionDenied => AppError::PermissionDenied(
                "This entry is for all users, so changing it needs administrator rights".into(),
            ),
            _ => AppError::io(format!("Could not change {id}"), e),
        };
        let entries = match read_source(source) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(failed(e)),
            entries => entries.unwrap_or_default(),
        };
        if !entries.iter().any(|entry| entry.id == id) {
            return Err(AppError::Gone("This entry is no longer there"));
        }
        let (root, name) = approved_place(source);
        let (key, _) = root
            .create_subkey_with_flags(
                approved_path(name),
                KEY_READ | KEY_SET_VALUE | KEY_WOW64_64KEY,
            )
            .map_err(failed)?;
        write_flag(&key, id, enabled).map_err(failed)
    }

    /// Where Windows records what is turned off.
    fn approved_place(source: StartupSource) -> (&'static RegKey, &'static str) {
        match source {
            StartupSource::UserRegistry => (HKCU, "Run"),
            StartupSource::MachineRegistry => (HKLM, "Run"),
            StartupSource::MachineRegistry32 => (HKLM, "Run32"),
            StartupSource::UserFolder => (HKCU, "StartupFolder"),
            StartupSource::CommonFolder => (HKLM, "StartupFolder"),
        }
    }

    fn approved_path(name: &str) -> String {
        format!(r"{EXPLORER}\StartupApproved\{name}")
    }

    /// Entries for this user always can. The others need administrator rights.
    fn can_change(source: StartupSource) -> bool {
        let for_this_user = matches!(
            source,
            StartupSource::UserRegistry | StartupSource::UserFolder
        );
        let (root, name) = approved_place(source);
        for_this_user
            || root
                .open_subkey_with_flags(approved_path(name), KEY_SET_VALUE | KEY_WOW64_64KEY)
                .is_ok()
    }

    /// Twelve bytes: the switch, three zeros, and when it was turned off.
    fn write_flag(approved: &RegKey, id: &str, enabled: bool) -> io::Result<()> {
        let current = optional(approved.get_raw_value(id))?;
        let flag = current
            .and_then(|value| value.bytes.first().copied())
            .unwrap_or(2);
        let mut bytes = vec![0; 12];
        // Only the lowest bit is the switch.
        bytes[0] = if enabled { flag & !1 } else { flag | 1 };
        if !enabled {
            bytes[4..].copy_from_slice(&filetime(SystemTime::now()).to_le_bytes());
        }
        approved.set_raw_value(
            id,
            &RegValue {
                bytes: bytes.into(),
                vtype: REG_BINARY,
            },
        )
    }

    /// Windows counts tenths of a microsecond since 1601.
    fn filetime(time: SystemTime) -> u64 {
        const SECONDS_1601_TO_1970: u64 = 11_644_473_600;
        let since_1970 = time
            .duration_since(SystemTime::UNIX_EPOCH)
            .unwrap_or_default();
        (since_1970.as_secs() + SECONDS_1601_TO_1970) * 10_000_000
            + u64::from(since_1970.subsec_nanos()) / 100
    }

    fn read_source(source: StartupSource) -> io::Result<Vec<StartupEntry>> {
        match source {
            StartupSource::UserRegistry => read_run_key(HKCU, 0, source),
            StartupSource::MachineRegistry => read_run_key(HKLM, KEY_WOW64_64KEY, source),
            StartupSource::MachineRegistry32 => read_run_key(HKLM, KEY_WOW64_32KEY, source),
            StartupSource::UserFolder => read_folder(HKCU, "Startup", source),
            StartupSource::CommonFolder => read_folder(HKLM, "Common Startup", source),
        }
    }

    fn read_run_key(
        root: &RegKey,
        view: u32,
        source: StartupSource,
    ) -> io::Result<Vec<StartupEntry>> {
        let key = root.open_subkey_with_flags(RUN, KEY_READ | view)?;
        let approved = open_approved(source)?;
        let can_change = can_change(source);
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
                id: name.clone(),
                name,
                command,
                source,
                can_change,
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
        let approved = open_approved(source)?;
        let can_change = can_change(source);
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
                id: file_name,
                can_change,
            });
        }
        Ok(entries)
    }

    fn open_approved(source: StartupSource) -> io::Result<Option<RegKey>> {
        let (root, name) = approved_place(source);
        optional(root.open_subkey_with_flags(approved_path(name), KEY_READ | KEY_WOW64_64KEY))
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
        fn turns_entries_off_and_on() {
            // Its own key, so no real startup entry changes.
            let path = format!(r"Software\rebyte-test-{}", std::process::id());
            let (key, _) = HKCU.create_subkey(&path).unwrap();
            let raw = |id| key.get_raw_value(id).unwrap().bytes.into_owned();

            write_flag(&key, "new", false).unwrap();
            assert!(!is_enabled(Some(&key), "new").unwrap());
            let off = raw("new");
            assert_eq!((off.len(), &off[..4]), (12, &[3, 0, 0, 0][..]));
            assert_ne!(off[4..], [0; 8]);
            write_flag(&key, "new", true).unwrap();
            assert!(is_enabled(Some(&key), "new").unwrap());
            assert_eq!(raw("new"), [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

            // The other bits belong to Windows.
            let six = RegValue {
                bytes: vec![6; 1].into(),
                vtype: REG_BINARY,
            };
            key.set_raw_value("six", &six).unwrap();
            write_flag(&key, "six", false).unwrap();
            assert_eq!(raw("six")[0], 7);

            HKCU.delete_subkey_all(&path).unwrap();
        }

        #[test]
        fn counts_time_like_windows() {
            let start_of_2020 =
                SystemTime::UNIX_EPOCH + std::time::Duration::from_secs(1_577_836_800);
            assert_eq!(filetime(start_of_2020), 132_223_104_000_000_000);
        }

        #[test]
        fn refuses_entries_that_do_not_exist() {
            let gone = set_enabled(StartupSource::UserRegistry, "rebyte-does-not-exist", false);
            assert!(matches!(gone, Err(AppError::Gone(_))));
        }

        #[test]
        fn reads_every_source_on_this_machine() {
            let report = collect();
            assert!(report.warnings.is_empty(), "{:?}", report.warnings);
        }
    }
}
