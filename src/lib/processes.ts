import type { ProcessInfo } from "../types/system";

export type SortKey = "name" | "pid" | "cpuPercent" | "memoryBytes";

export interface Sort {
  key: SortKey;
  descending: boolean;
}

/** Text starts from A and numbers from the largest, which is what people look for. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) return { key, descending: !current.descending };
  return { key, descending: key === "cpuPercent" || key === "memoryBytes" };
}

/** Every word has to appear in the name, the path or the number. */
export function findProcesses(processes: ProcessInfo[], query: string, sort: Sort): ProcessInfo[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = processes.filter((process) => {
    const text = `${process.name} ${process.pid} ${process.path ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const direction = sort.descending ? -1 : 1;
  return found.sort((a, b) => direction * compare(a, b, sort.key) || a.pid - b.pid);
}

function compare(a: ProcessInfo, b: ProcessInfo, key: SortKey): number {
  if (key === "name") return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  return (a[key] ?? 0) - (b[key] ?? 0);
}
