use sysinfo::{DiskKind, DiskRefreshKind, Disks};

use crate::{
    errors::{AppError, AppResult},
    models::{DriveInfo, DriveKind},
};

pub fn list_drives() -> AppResult<Vec<DriveInfo>> {
    let disks = Disks::new_with_refreshed_list_specifics(
        DiskRefreshKind::nothing().with_kind().with_storage(),
    )
    .map_err(|e| AppError::SystemInfo(e.to_string()))?;

    let mut drives: Vec<DriveInfo> = disks
        .iter()
        // Empty card readers and optical drives report no capacity.
        .filter(|disk| disk.total_space() > 0)
        .map(|disk| {
            let total = disk.total_space();
            let free = disk.available_space().min(total);
            DriveInfo {
                mount_point: disk.mount_point().display().to_string(),
                label: disk.name().to_string_lossy().into_owned(),
                file_system: disk.file_system().to_string_lossy().into_owned(),
                kind: match disk.kind() {
                    DiskKind::SSD => DriveKind::Ssd,
                    DiskKind::HDD => DriveKind::Hdd,
                    _ => DriveKind::Unknown,
                },
                is_removable: disk.is_removable(),
                total_bytes: total,
                used_bytes: total - free,
                free_bytes: free,
            }
        })
        .collect();
    drives.sort_by(|a, b| a.mount_point.cmp(&b.mount_point));
    Ok(drives)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_at_least_one_consistent_drive() {
        let drives = list_drives().unwrap();
        assert!(!drives.is_empty());
        for drive in drives {
            assert_eq!(drive.used_bytes + drive.free_bytes, drive.total_bytes);
        }
    }
}
