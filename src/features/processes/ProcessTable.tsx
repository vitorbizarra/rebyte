import { ChevronDown, ChevronUp } from "lucide-react";
import { Fragment, useState } from "react";
import { Button } from "../../components/ui/Button";
import { formatBytes, formatLoad } from "../../lib/format";
import type { Sort, SortKey } from "../../lib/processes";
import type { ProcessInfo } from "../../types/system";
import { ProcessIcon } from "./ProcessIcon";

const COLUMNS: { key: SortKey; label: string; className: string }[] = [
  { key: "name", label: "Name", className: "" },
  { key: "pid", label: "PID", className: "w-24 text-right" },
  { key: "cpuPercent", label: "CPU", className: "w-24 text-right" },
  { key: "memoryBytes", label: "Memory", className: "w-32 text-right" },
];

interface ProcessTableProps {
  processes: ProcessInfo[];
  /** Without the search, to name parents that it hides. */
  all: ProcessInfo[];
  sort: Sort;
  onSort: (key: SortKey) => void;
  onEnd: (process: ProcessInfo) => void;
}

export function ProcessTable({ processes, all, sort, onSort, onEnd }: ProcessTableProps) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <table className="w-full table-fixed text-left">
      <thead className="text-xs text-muted">
        <tr>
          {COLUMNS.map(({ key, label, className }) => {
            const Arrow = sort.descending ? ChevronDown : ChevronUp;
            return (
              <th
                key={key}
                aria-sort={sort.key !== key ? undefined : sort.descending ? "descending" : "ascending"}
                className={`px-2 pb-2 font-normal ${className}`}
              >
                <button
                  type="button"
                  onClick={() => onSort(key)}
                  className={`inline-flex items-center gap-1 hover:text-ink ${sort.key === key ? "text-ink" : ""}`}
                >
                  {label}
                  {sort.key === key && <Arrow size={12} aria-hidden="true" />}
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {processes.map((process) => {
          // A number alone could be a new process in the place of an old one.
          const key = `${process.pid}:${process.startedAt}`;
          const expanded = open === key;
          return (
            <Fragment key={key}>
              <tr
                onClick={() => setOpen(expanded ? null : key)}
                className={`border-t border-line *:px-2 *:py-1.5 hover:bg-elevated ${expanded ? "bg-elevated" : ""}`}
              >
                <td>
                  {/* The click is handled by the row. */}
                  <button
                    type="button"
                    aria-expanded={expanded}
                    className="flex w-full items-center gap-2.5 text-left focus-visible:-outline-offset-1"
                  >
                    <ProcessIcon process={process} />
                    <span className="truncate">{process.name}</span>
                  </button>
                </td>
                <td className="text-right text-muted">{process.pid}</td>
                <td className="text-right">{process.cpuPercent === null ? "--" : formatLoad(process.cpuPercent)}</td>
                <td className="text-right">{process.memoryBytes ? formatBytes(process.memoryBytes) : "--"}</td>
              </tr>
              {expanded && (
                <tr className="bg-elevated">
                  <td colSpan={COLUMNS.length} className="px-2 pt-1 pb-3">
                    <Details process={process} all={all} onEnd={() => onEnd(process)} />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

function Details({ process, all, onEnd }: { process: ProcessInfo; all: ProcessInfo[]; onEnd: () => void }) {
  const parent = all.find((p) => p.pid === process.parentPid && p.startedAt <= process.startedAt);
  const rows = [
    ["Path", process.path ?? "Not available without administrator rights"],
    ["Started", process.startedAt ? new Date(process.startedAt * 1000).toLocaleString() : "Unknown"],
    ["Started by", parent ? `${parent.name} (${parent.pid})` : "A process that has ended"],
  ];
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <dl className="min-w-0 flex-1 basis-96 space-y-1">
        {rows.map(([name, value]) => (
          <div key={name} className="grid grid-cols-[7rem_1fr]">
            <dt className="text-muted">{name}</dt>
            <dd className="break-all select-text">{value}</dd>
          </div>
        ))}
      </dl>
      {process.canEnd ? (
        <Button onClick={onEnd}>End process</Button>
      ) : (
        <p className="text-muted">Needed by Windows or Rebyte</p>
      )}
    </div>
  );
}
