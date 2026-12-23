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
  name: string;
  command: string;
  source: StartupSource;
  enabled: boolean;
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
  kind: "systemInfo" | "io" | "permissionDenied" | "update" | "internal" | "backendUnavailable";
  message: string;
}
