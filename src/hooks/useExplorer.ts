import { useCallback, useRef, useState } from "react";
import { ipc, toAppError } from "../lib/ipc";
import type { AppError, FolderView, ScanProgress } from "../types/system";

export interface Explorer {
  /** The path being scanned, or null when no scan is running. */
  scanning: string | null;
  progress: ScanProgress | null;
  /** The open folder of the last finished scan. */
  folder: FolderView | null;
  unreadableFolders: number;
  error: AppError | null;
  scan: (path: string) => void;
  cancel: () => void;
  open: (id: number) => void;
  openTerminal: (id: number) => void;
}

/** Lives above the pages, so a scan goes on while another section is open. */
export function useExplorer(): Explorer {
  const [scanning, setScanning] = useState<string | null>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [folder, setFolder] = useState<FolderView | null>(null);
  const [unreadableFolders, setUnreadableFolders] = useState(0);
  const [error, setError] = useState<AppError | null>(null);
  /** Answers to anything but the latest request are ignored. */
  const latest = useRef(0);

  const scan = useCallback(async (path: string) => {
    const request = ++latest.current;
    const isCurrent = () => request === latest.current;
    setScanning(path);
    setProgress(null);
    setError(null);
    try {
      const report = await ipc.scanFolder(path, (p) => isCurrent() && setProgress(p));
      if (!isCurrent()) return;
      setFolder(report.folder);
      setUnreadableFolders(report.unreadableFolders);
    } catch (e) {
      const failure = toAppError(e);
      if (isCurrent() && failure.kind !== "cancelled") setError(failure);
    } finally {
      if (isCurrent()) setScanning(null);
    }
  }, []);

  const cancel = useCallback(() => {
    ipc.cancelScan().catch((e: unknown) => setError(toAppError(e)));
  }, []);

  const open = useCallback(async (id: number) => {
    const request = ++latest.current;
    setError(null);
    try {
      const next = await ipc.getFolder(id);
      if (request === latest.current) setFolder(next);
    } catch (e) {
      if (request === latest.current) setError(toAppError(e));
    }
  }, []);

  const openTerminal = useCallback((id: number) => {
    setError(null);
    ipc.openTerminal(id).catch((e: unknown) => setError(toAppError(e)));
  }, []);

  return { scanning, progress, folder, unreadableFolders, error, scan, cancel, open, openTerminal };
}
