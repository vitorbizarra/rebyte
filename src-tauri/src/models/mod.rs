//! Data sent to the UI. Mirrored by hand in `src/types/system.ts`.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub host_name: Option<String>,
    pub os_version: Option<String>,
    pub kernel_version: Option<String>,
    pub cpu_brand: Option<String>,
    pub physical_cores: Option<usize>,
    pub logical_cores: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResourceSnapshot {
    pub cpu: CpuUsage,
    pub memory: MemoryUsage,
    pub uptime_seconds: Option<u64>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CpuUsage {
    /// Percentage, 0-100. `None` until two samples exist to compare.
    pub usage_percent: Option<f32>,
    pub per_core_percent: Vec<f32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryUsage {
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub available_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveInfo {
    pub mount_point: String,
    pub label: String,
    pub file_system: String,
    pub kind: DriveKind,
    pub is_removable: bool,
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub free_bytes: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DriveKind {
    Ssd,
    Hdd,
    Unknown,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartupReport {
    pub entries: Vec<StartupEntry>,
    /// Sources that could not be read. Non-empty means `entries` is incomplete.
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartupEntry {
    /// Unique within its source.
    pub id: String,
    pub name: String,
    /// Registry command line, or the path of the item in the Startup folder.
    pub command: String,
    pub source: StartupSource,
    pub enabled: bool,
    /// False when that needs administrator rights.
    pub can_change: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum StartupSource {
    UserRegistry,
    MachineRegistry,
    #[serde(rename = "machineRegistry32")]
    MachineRegistry32,
    UserFolder,
    CommonFolder,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanProgress {
    pub files: u64,
    pub folders: usize,
    pub bytes: u64,
    /// A folder about to be read.
    pub path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanReport {
    pub folder: FolderView,
    /// Folders whose contents are missing from the totals.
    pub unreadable_folders: usize,
}

/// Shown before cleaning, so the user confirms what is there now.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanCheck {
    pub folder: FolderView,
    /// Files and folders directly inside.
    pub items: usize,
    /// Cleaning here also deletes from the cloud.
    pub synced: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanProgress {
    pub done: usize,
    pub total: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanReport {
    pub moved: usize,
    pub failed: usize,
    /// As it is after cleaning.
    pub folder: FolderView,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderView {
    pub id: usize,
    pub path: String,
    /// From the scanned folder down to this one, both included.
    pub ancestors: Vec<FolderCrumb>,
    pub size_bytes: u64,
    pub files: u64,
    pub folders: u64,
    pub unreadable: bool,
    /// Largest first. Together they add up to `size_bytes`.
    pub items: Vec<StorageItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderCrumb {
    pub id: usize,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageItem {
    /// Only folders can be opened.
    pub id: Option<usize>,
    pub kind: ItemKind,
    /// Empty for `Other`.
    pub name: String,
    pub size_bytes: u64,
    /// Files inside a folder, or items grouped into `Other`.
    pub count: u64,
    pub unreadable: bool,
    /// Only for the levels the ring draws, and only when large enough to see.
    pub children: Vec<StorageItem>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ItemKind {
    Folder,
    File,
    Other,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum JunkKind {
    Temporary,
    BrowserCache,
    CrashReports,
    GraphicsCache,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JunkReport {
    /// One of each kind, also when nothing was found.
    pub categories: Vec<JunkCategory>,
    /// Their caches are left out until they are closed.
    pub open_programs: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JunkCategory {
    pub kind: JunkKind,
    pub size_bytes: u64,
    pub files: u64,
    /// Largest first.
    pub items: Vec<JunkItem>,
    /// Smaller items that are counted but not in `items`.
    pub unlisted: usize,
}

/// A file or folder that is moved as a whole.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JunkItem {
    pub id: usize,
    pub path: String,
    pub size_bytes: u64,
    pub files: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JunkCleanReport {
    pub moved: usize,
    pub failed: usize,
    pub moved_bytes: u64,
    /// With new ids.
    pub left: JunkReport,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BinInfo {
    pub items: u64,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessInfo {
    pub pid: u32,
    pub name: String,
    /// Share of the whole processor, 0-100. `None` until two samples exist to compare.
    pub cpu_percent: Option<f32>,
    /// What it holds in physical memory, including parts it shares with others.
    pub memory_bytes: u64,
    pub path: Option<String>,
    pub parent_pid: Option<u32>,
    /// Seconds since 1970. With the pid, it identifies the process.
    pub started_at: u64,
    pub can_end: bool,
}
