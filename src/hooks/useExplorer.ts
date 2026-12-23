import { useCallback, useRef, useState } from "react";
import { ipc, toAppError } from "../lib/ipc";
import type { AppError, CleanCheck, CleanProgress, FolderView, ScanProgress } from "../types/system";

export interface Cleaning {
  id: number;
  path: string;
  step:
    | { name: "checking" }
    | { name: "ready"; check: CleanCheck }
    | { name: "cleaning"; progress: CleanProgress | null }
    | { name: "failed"; error: AppError };
}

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
  /** Set while the cleaning dialog is open. */
  cleaning: Cleaning | null;
  /** Result of the last cleanup, until another folder is opened. */
  cleaned: { moved: number; failed: number } | null;
  /** Reads the open folder again and asks. Nothing moves before `confirmClean`. */
  askToClean: () => void;
  confirmClean: () => void;
  closeClean: () => void;
}

/** Lives above the pages, so a scan goes on while another section is open. */
export function useExplorer(): Explorer {
  const [scanning, setScanning] = useState<string | null>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [folder, setFolder] = useState<FolderView | null>(null);
  const [unreadableFolders, setUnreadableFolders] = useState(0);
  const [error, setError] = useState<AppError | null>(null);
  const [cleaning, setCleaning] = useState<Cleaning | null>(null);
  const [cleaned, setCleaned] = useState<Explorer["cleaned"]>(null);
  /** Answers to anything but the latest request are ignored. */
  const latest = useRef(0);

  const scan = useCallback(async (path: string) => {
    const request = ++latest.current;
    const isCurrent = () => request === latest.current;
    setScanning(path);
    setProgress(null);
    setError(null);
    setCleaned(null);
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
    setCleaned(null);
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

  const askToClean = async () => {
    if (!folder) return;
    const request = ++latest.current;
    const { id, path } = folder;
    setCleaned(null);
    setCleaning({ id, path, step: { name: "checking" } });
    try {
      const check = await ipc.checkClean(id);
      if (request !== latest.current) return;
      setFolder(check.folder);
      setCleaning({ id, path, step: { name: "ready", check } });
    } catch (e) {
      if (request === latest.current) setCleaning({ id, path, step: { name: "failed", error: toAppError(e) } });
    }
  };

  const confirmClean = async () => {
    if (cleaning?.step.name !== "ready") return;
    const { id, path } = cleaning;
    const request = ++latest.current;
    const show = (step: Cleaning["step"]) =>
      request === latest.current && setCleaning({ id, path, step });
    show({ name: "cleaning", progress: null });
    try {
      const report = await ipc.cleanFolder(id, (progress) => show({ name: "cleaning", progress }));
      if (request !== latest.current) return;
      // A late progress message must not open the dialog again.
      latest.current++;
      setFolder(report.folder);
      setCleaned(report);
      setCleaning(null);
    } catch (e) {
      show({ name: "failed", error: toAppError(e) });
    }
  };

  const closeClean = () => {
    if (cleaning?.step.name === "checking") cancel();
    latest.current++;
    setCleaning(null);
  };

  return {
    scanning,
    progress,
    folder,
    unreadableFolders,
    error,
    scan,
    cancel,
    open,
    openTerminal,
    cleaning,
    cleaned,
    askToClean,
    confirmClean,
    closeClean,
  };
}
