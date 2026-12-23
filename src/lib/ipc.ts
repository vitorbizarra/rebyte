import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import type {
  AppError,
  BinInfo,
  CleanCheck,
  CleanProgress,
  CleanReport,
  DriveInfo,
  FolderView,
  JunkCleanReport,
  JunkKind,
  JunkReport,
  ProcessInfo,
  ResourceSnapshot,
  ScanProgress,
  ScanReport,
  StartupEntry,
  StartupReport,
  SystemInfo,
  UpdateInfo,
} from "../types/system";

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri()) {
    throw {
      kind: "backendUnavailable",
      message: "The native backend is not running. Start the app with: npm run tauri dev",
    } satisfies AppError;
  }
  return invoke<T>(command, args);
}

export function toAppError(error: unknown): AppError {
  if (typeof error === "object" && error !== null && "kind" in error && "message" in error) {
    return error as AppError;
  }
  return { kind: "internal", message: error instanceof Error ? error.message : String(error) };
}

export const ipc = {
  getSystemInfo: () => call<SystemInfo>("get_system_info"),
  getResourceSnapshot: () => call<ResourceSnapshot>("get_resource_snapshot"),
  listDrives: () => call<DriveInfo[]>("list_drives"),
  listStartupEntries: () => call<StartupReport>("list_startup_entries"),
  setStartupEnabled: ({ source, id }: StartupEntry, enabled: boolean) =>
    call<void>("set_startup_enabled", { source, id, enabled }),
  /** Rejects with kind "cancelled" when stopped, or replaced by a newer scan. */
  scanFolder: (path: string, onProgress: (progress: ScanProgress) => void) =>
    call<ScanReport>("scan_folder", { path, onProgress: new Channel<ScanProgress>(onProgress) }),
  /** Also stops a cleanup, which then reports what it had done. */
  cancelScan: () => call<void>("cancel_scan"),
  getFolder: (id: number) => call<FolderView>("get_folder", { id }),
  openTerminal: (id: number) => call<void>("open_terminal", { id }),
  checkClean: (id: number) => call<CleanCheck>("check_clean", { id }),
  cleanFolder: (id: number, onProgress: (progress: CleanProgress) => void) =>
    call<CleanReport>("clean_folder", { id, onProgress: new Channel<CleanProgress>(onProgress) }),
  scanJunk: () => call<JunkReport>("scan_junk"),
  /** Stops a scan, or a cleanup, which then reports what it had done. */
  stopJunk: () => call<void>("stop_junk"),
  /** Ids come from the last report. */
  cleanJunk: (kinds: JunkKind[], except: number[], onProgress: (progress: CleanProgress) => void) =>
    call<JunkCleanReport>("clean_junk", {
      kinds,
      except,
      onProgress: new Channel<CleanProgress>(onProgress),
    }),
  getRecycleBin: () => call<BinInfo>("get_recycle_bin"),
  openRecycleBin: () => call<void>("open_recycle_bin"),
  listProcesses: () => call<ProcessInfo[]>("list_processes"),
  /** Raw pixels, four bytes each. */
  getProcessIcon: (pid: number, startedAt: number) =>
    call<ArrayBuffer>("get_process_icon", { pid, startedAt }),
  /** The start time makes sure it is still the same process. */
  endProcess: (pid: number, startedAt: number) => call<void>("end_process", { pid, startedAt }),
  updatesSupported: () => call<boolean>("updates_supported"),
  checkUpdate: () => call<UpdateInfo | null>("check_update"),
  downloadUpdate: (onProgress: (percent: number) => void) =>
    call<void>("download_update", { onProgress: new Channel<number>(onProgress) }),
  installUpdate: () => call<void>("install_update"),
};
