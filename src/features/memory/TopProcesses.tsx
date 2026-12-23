import { Meter } from "../../components/charts/Meter";
import { ResourceView } from "../../components/ui/States";
import { useProcesses } from "../../hooks/useProcesses";
import { formatBytes, formatShare, percentOf } from "../../lib/format";
import { findProcesses } from "../../lib/processes";
import type { ProcessInfo } from "../../types/system";

const SHOWN = 8;

interface TopProcessesProps {
  totalBytes: number;
  onOpen: (process: ProcessInfo) => void;
}

export function TopProcesses({ totalBytes, onOpen }: TopProcessesProps) {
  return (
    <ResourceView resource={useProcesses()} loadingLabel="Reading processes">
      {(all) => (
        <ul>
          {findProcesses(all, "", { key: "memoryBytes", descending: true })
            .slice(0, SHOWN)
            .map((process) => {
              const percent = percentOf(process.memoryBytes, totalBytes);
              return (
                <li key={`${process.pid}:${process.startedAt}`} className="border-t border-line first:border-t-0">
                  <button
                    type="button"
                    title="Show in Processes"
                    onClick={() => onOpen(process)}
                    className="grid w-full grid-cols-[1fr_auto_5rem_6rem] items-center gap-4 px-2 py-1.5 text-left hover:bg-elevated focus-visible:-outline-offset-1"
                  >
                    <span className="truncate">{process.name}</span>
                    <Meter label={`Memory of ${process.name}`} percent={percent} width={30} />
                    <span className="text-right text-muted">{formatShare(process.memoryBytes, totalBytes)}</span>
                    <span className="text-right">{formatBytes(process.memoryBytes)}</span>
                  </button>
                </li>
              );
            })}
        </ul>
      )}
    </ResourceView>
  );
}
