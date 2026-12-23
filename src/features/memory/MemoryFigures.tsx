import { formatBytes } from "../../lib/format";
import type { ResourceSnapshot } from "../../types/system";

export function MemoryFigures({ memory }: { memory: ResourceSnapshot["memory"] }) {
  const rows = [
    ["Used", memory.usedBytes],
    ["Available", memory.availableBytes],
    ["Total", memory.totalBytes],
  ] as const;
  return (
    <dl className="grid grid-cols-3 gap-4">
      {rows.map(([label, bytes]) => (
        <div key={label}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="text-base">{formatBytes(bytes)}</dd>
        </div>
      ))}
    </dl>
  );
}
