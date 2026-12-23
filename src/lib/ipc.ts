import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import type {
  AppError,
  DriveInfo,
  ResourceSnapshot,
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
  updatesSupported: () => call<boolean>("updates_supported"),
  checkUpdate: () => call<UpdateInfo | null>("check_update"),
  downloadUpdate: (onProgress: (percent: number) => void) =>
    call<void>("download_update", { onProgress: new Channel<number>(onProgress) }),
  installUpdate: () => call<void>("install_update"),
};
