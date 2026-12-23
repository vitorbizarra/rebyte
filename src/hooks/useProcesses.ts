import { ipc } from "../lib/ipc";
import type { ProcessInfo } from "../types/system";
import { type Resource, usePolling } from "./usePolling";
import { useSystem, WARM_UP_MS } from "./useSystem";

/** Follows the running processes while the component is on screen, and only then. */
export function useProcesses(): Resource<ProcessInfo[]> {
  const { refreshMs } = useSystem();
  return usePolling(ipc.listProcesses, (data) =>
    // CPU figures need a second sample; fetch it quickly.
    data?.[0]?.cpuPercent === null ? WARM_UP_MS : refreshMs,
  );
}
