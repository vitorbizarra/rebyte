/** Mirrors `src-tauri/src/models/mod.rs`. */

export interface SystemInfo {
  hostName: string | null;
  osVersion: string | null;
  kernelVersion: string | null;
  cpuBrand: string | null;
  physicalCores: number | null;
  logicalCores: number;
}

export interface ResourceSnapshot {
  cpu: {
    /** Null until the backend has two samples to compare. */
    usagePercent: number | null;
    perCorePercent: number[];
  };
  memory: {
    totalBytes: number;
    usedBytes: number;
    availableBytes: number;
  };
  uptimeSeconds: number | null;
}

export interface DriveInfo {
  mountPoint: string;
  label: string;
  fileSystem: string;
  kind: "ssd" | "hdd" | "unknown";
  isRemovable: boolean;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
}

export type StartupSource =
  | "userRegistry"
  | "machineRegistry"
  | "machineRegistry32"
  | "userFolder"
  | "commonFolder";

export interface StartupEntry {
  /** Unique within its source. */
  id: string;
  name: string;
  command: string;
  source: StartupSource;
  enabled: boolean;
  /** False when that needs administrator rights. */
  canChange: boolean;
}

export interface StartupReport {
  entries: StartupEntry[];
  warnings: string[];
}

export interface UpdateInfo {
  version: string;
  notes: string;
}

export interface AppError {
  kind: "systemInfo" | "io" | "permissionDenied" | "update" | "invalidPath" | "protected" | "gone" | "cancelled" | "internal" | "backendUnavailable";
  message: string;
}

export interface ScanProgress {
  files: number;
  folders: number;
  bytes: number;
  path: string | null;
}

export interface StorageItem {
  /** Only folders can be opened. */
  id: number | null;
  kind: "folder" | "file" | "other";
  /** Empty for "other". */
  name: string;
  sizeBytes: number;
  /** Files inside a folder, or items grouped into "other". */
  count: number;
  unreadable: boolean;
  children: StorageItem[];
}

export interface FolderView {
  id: number;
  path: string;
  /** From the scanned folder down to this one, both included. */
  ancestors: { id: number; name: string }[];
  sizeBytes: number;
  files: number;
  folders: number;
  unreadable: boolean;
  /** Largest first. */
  items: StorageItem[];
}

export interface ScanReport {
  folder: FolderView;
  unreadableFolders: number;
}

/** What cleaning a folder would move, read just before asking. */
export interface CleanCheck {
  folder: FolderView;
  /** Files and folders directly inside. */
  items: number;
  /** Cleaning here also deletes from the cloud. */
  synced: boolean;
}

export interface CleanProgress {
  done: number;
  total: number;
}

export interface CleanReport {
  moved: number;
  failed: number;
  folder: FolderView;
}

export type JunkKind = "temporary" | "browserCache" | "crashReports" | "graphicsCache";

export interface JunkReport {
  /** One of each kind, also when nothing was found. */
  categories: JunkCategory[];
  /** Their caches are left out until they are closed. */
  openPrograms: string[];
}

export interface JunkCategory {
  kind: JunkKind;
  sizeBytes: number;
  files: number;
  /** Largest first. */
  items: JunkItem[];
  /** Smaller items that are counted but not in `items`. */
  unlisted: number;
}

/** A file or folder that is moved as a whole. */
export interface JunkItem {
  /** Only valid for the report it came with. */
  id: number;
  path: string;
  sizeBytes: number;
  files: number;
}

export interface JunkCleanReport {
  moved: number;
  failed: number;
  movedBytes: number;
  left: JunkReport;
}

export interface BinInfo {
  items: number;
  sizeBytes: number;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  /** Share of the whole processor. Null until the backend has two samples to compare. */
  cpuPercent: number | null;
  memoryBytes: number;
  /** Null when Windows does not tell without administrator rights. */
  path: string | null;
  parentPid: number | null;
  /** Seconds since 1970. With the pid, it identifies the process. */
  startedAt: number;
  canEnd: boolean;
}
