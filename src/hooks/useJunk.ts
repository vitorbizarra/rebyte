import { useCallback, useRef, useState } from "react";
import { ipc, toAppError } from "../lib/ipc";
import { cleanRequest, type JunkChoice } from "../lib/junk";
import type { AppError, BinInfo, CleanProgress, JunkReport } from "../types/system";

export interface Junk {
  scanning: boolean;
  report: JunkReport | null;
  scannedAt: Date | null;
  error: AppError | null;
  cleaning: { progress: CleanProgress | null } | null;
  /** Result of the last cleanup, until the next scan. */
  cleaned: { moved: number; failed: number; movedBytes: number } | null;
  /** Null until read. The page works without it. */
  bin: BinInfo | null;
  scan: () => void;
  stop: () => void;
  clean: (leftOut: JunkChoice) => Promise<void>;
  readBin: () => void;
  openBin: () => void;
}

/** Lives above the pages, so work goes on while another section is open. */
export function useJunk(): Junk {
  const [scanning, setScanning] = useState(false);
  const [report, setReport] = useState<JunkReport | null>(null);
  const [scannedAt, setScannedAt] = useState<Date | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [cleaning, setCleaning] = useState<Junk["cleaning"]>(null);
  const [cleaned, setCleaned] = useState<Junk["cleaned"]>(null);
  const [bin, setBin] = useState<BinInfo | null>(null);
  const busy = useRef(false);

  const readBin = useCallback(() => {
    ipc.getRecycleBin().then(setBin, () => setBin(null));
  }, []);

  const run = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setCleaned(null);
    try {
      await work();
    } catch (e) {
      const failure = toAppError(e);
      if (failure.kind !== "cancelled") setError(failure);
    } finally {
      busy.current = false;
      setScanning(false);
      setCleaning(null);
    }
  };

  const scan = () =>
    void run(async () => {
      setScanning(true);
      setReport(await ipc.scanJunk());
      setScannedAt(new Date());
    });

  const clean = (leftOut: JunkChoice) =>
    run(async () => {
      if (!report) return;
      setCleaning({ progress: null });
      const { kinds, except } = cleanRequest(report, leftOut);
      const result = await ipc.cleanJunk(kinds, except, (progress) => {
        // A late message must not open the dialog again.
        if (busy.current) setCleaning({ progress });
      });
      setReport(result.left);
      setCleaned(result);
      readBin();
    });

  const fail = (e: unknown) => setError(toAppError(e));
  return {
    scanning,
    report,
    scannedAt,
    error,
    cleaning,
    cleaned,
    bin,
    scan,
    stop: () => void ipc.stopJunk().catch(fail),
    clean,
    readBin,
    openBin: () => void ipc.openRecycleBin().catch(fail),
  };
}
