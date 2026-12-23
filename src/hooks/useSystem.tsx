import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { percentOf } from "../lib/format";
import { ipc } from "../lib/ipc";
import type { DriveInfo, ResourceSnapshot, StartupReport, SystemInfo } from "../types/system";
import { type Resource, usePolling } from "./usePolling";

export const HISTORY_LENGTH = 60;
const DRIVES_REFRESH_MS = 30_000;
/** The first CPU reading needs a second sample; fetch it quickly. */
export const WARM_UP_MS = 400;

export interface Sample {
  at: number;
  cpu: number | null;
  memory: number;
}

interface SystemState {
  /** How often live readings update. */
  refreshMs: number;
  info: Resource<SystemInfo>;
  resources: Resource<ResourceSnapshot>;
  history: Sample[];
  drives: Resource<DriveInfo[]>;
  startup: Resource<StartupReport>;
  refreshAll: () => void;
}

const SystemContext = createContext<SystemState | null>(null);
const once = () => null;

export function SystemProvider({ refreshMs, children }: { refreshMs: number; children: ReactNode }) {
  const info = usePolling(ipc.getSystemInfo, once);
  const resources = usePolling(ipc.getResourceSnapshot, (data) =>
    data && data.cpu.usagePercent === null ? WARM_UP_MS : refreshMs,
  );
  const drives = usePolling(ipc.listDrives, () => DRIVES_REFRESH_MS);
  const startup = usePolling(ipc.listStartupEntries, once);

  const [history, setHistory] = useState<Sample[]>([]);
  const snapshot = resources.data;
  useEffect(() => {
    if (!snapshot) return;
    const sample: Sample = {
      at: Date.now(),
      cpu: snapshot.cpu.usagePercent,
      memory: percentOf(snapshot.memory.usedBytes, snapshot.memory.totalBytes),
    };
    setHistory((past) => {
      const last = past.at(-1);
      // After a pause, start over instead of drawing a line across the gap.
      const continuous = last && sample.at - last.at < 15_000;
      return continuous ? [...past, sample].slice(-HISTORY_LENGTH) : [sample];
    });
  }, [snapshot]);

  const value = useMemo<SystemState>(
    () => ({
      refreshMs,
      info,
      resources,
      history,
      drives,
      startup,
      refreshAll: () => {
        for (const resource of [info, resources, drives, startup]) resource.refresh();
      },
    }),
    // Each resource object is rebuilt per render; its contents are what matter.
    [refreshMs, info.data, info.error, resources.data, resources.error, history, drives.data, drives.error, startup.data, startup.error],
  );
  return <SystemContext value={value}>{children}</SystemContext>;
}

export function useSystem(): SystemState {
  const state = useContext(SystemContext);
  if (!state) throw new Error("useSystem must be used inside SystemProvider");
  return state;
}
