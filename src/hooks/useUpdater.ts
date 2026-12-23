import { useCallback, useEffect, useRef, useState } from "react";
import { ipc, toAppError } from "../lib/ipc";
import type { AppError, UpdateInfo } from "../types/system";

export type UpdatePhase =
  | "idle"
  | "checking"
  | "current"
  | "available"
  | "downloading"
  | "ready"
  | "installing";

export interface Updater {
  /** Null until known. False in development and in builds without a signing key. */
  supported: boolean | null;
  phase: UpdatePhase;
  update: UpdateInfo | null;
  percent: number;
  error: AppError | null;
  check: () => void;
  download: () => void;
  install: () => void;
}

/** Nothing is downloaded or installed without a click. */
export function useUpdater(checkOnStart: boolean): Updater {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<UpdatePhase>("idle");
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<AppError | null>(null);
  const started = useRef(false);

  /** Runs one step and falls back to `onFail` if it fails. */
  const step = useCallback(
    async (during: UpdatePhase, onFail: UpdatePhase, work: () => Promise<UpdatePhase>) => {
      setError(null);
      setPhase(during);
      try {
        setPhase(await work());
      } catch (e) {
        setError(toAppError(e));
        setPhase(onFail);
      }
    },
    [],
  );

  const check = useCallback(
    () =>
      void step("checking", "idle", async () => {
        const found = await ipc.checkUpdate();
        setUpdate(found);
        return found ? "available" : "current";
      }),
    [step],
  );

  const download = useCallback(
    () =>
      void step("downloading", "available", async () => {
        setPercent(0);
        await ipc.downloadUpdate(setPercent);
        return "ready";
      }),
    [step],
  );

  const install = useCallback(
    () =>
      void step("installing", "ready", async () => {
        await ipc.installUpdate();
        return "installing";
      }),
    [step],
  );

  useEffect(() => {
    // Once per launch, even if the setting is switched on later.
    if (started.current) return;
    started.current = true;
    ipc.updatesSupported().then(
      (value) => {
        setSupported(value);
        if (value && checkOnStart) check();
      },
      () => setSupported(false),
    );
  }, [check, checkOnStart]);

  return { supported, phase, update, percent, error, check, download, install };
}
