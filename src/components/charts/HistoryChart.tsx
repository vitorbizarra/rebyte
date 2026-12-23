import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { HISTORY_LENGTH } from "../../hooks/useSystem";
import { formatPercent } from "../../lib/format";

export interface HistoryPoint {
  at: number;
  value: number | null;
}

interface HistoryChartProps {
  label: string;
  points: HistoryPoint[];
  heightClass?: string;
}

const LAST = HISTORY_LENGTH - 1;

/** A 0-100% line over the last samples, newest at the right edge. */
export function HistoryChart({ label, points, heightClass = "h-28" }: HistoryChartProps) {
  // Distance from the newest sample, so the crosshair stays put as data scrolls.
  const [offset, setOffset] = useState<number | null>(null);

  const known = points.filter((p): p is { at: number; value: number } => p.value !== null);
  const newest = known.at(-1);
  const xOf = (index: number) => LAST - (known.length - 1 - index);
  const coords = known.map((p, i) => `${xOf(i)},${100 - p.value}`);
  const active = offset === null ? undefined : known[known.length - 1 - offset];

  const move = (next: number) =>
    setOffset(known.length ? Math.min(known.length - 1, Math.max(0, next)) : null);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    move(LAST - Math.round(((event.clientX - box.left) / box.width) * LAST));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move((offset ?? 0) + (event.key === "ArrowLeft" ? 1 : -1));
  };

  const leftPercent = offset === null ? 0 : ((LAST - offset) / LAST) * 100;
  const age = active && newest ? Math.round((newest.at - active.at) / 1000) : 0;

  return (
    <div className="flex gap-2">
      <div aria-hidden="true" className="flex w-7 flex-col justify-between text-right text-xs text-muted">
        <span className="-mt-2">100</span>
        <span>50</span>
        <span className="-mb-2">0</span>
      </div>
      <div
        role="img"
        aria-label={`${label}, recent history. Now ${newest ? formatPercent(newest.value) : "unknown"}. Use the left and right arrow keys to inspect.`}
        tabIndex={0}
        className={`relative min-w-0 flex-1 border-y border-line ${heightClass}`}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setOffset(null)}
        onKeyDown={onKeyDown}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && move(0)}
        onBlur={() => setOffset(null)}
      >
        <div className="absolute inset-x-0 top-1/2 border-t border-line/60" />
        <svg
          viewBox={`0 0 ${LAST} 100`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden="true"
        >
          {coords.length > 1 && (
            <>
              <polygon
                points={`${xOf(0)},100 ${coords.join(" ")} ${LAST},100`}
                className="fill-accent/10"
              />
              <polyline
                points={coords.join(" ")}
                fill="none"
                strokeWidth={1.5}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className="stroke-accent"
              />
            </>
          )}
        </svg>
        {active && (
          <>
            <div
              className="pointer-events-none absolute inset-y-0 border-l border-muted"
              style={{ left: `${leftPercent}%` }}
            />
            <div
              className="pointer-events-none absolute size-2 -translate-1/2 bg-accent outline-2 outline-bg"
              style={{ left: `${leftPercent}%`, top: `${100 - active.value}%` }}
            />
            <div
              className={`pointer-events-none absolute top-1 whitespace-nowrap rounded-sm border border-line bg-elevated px-2 py-0.5 text-xs text-muted ${leftPercent > 50 ? "-translate-x-full -ml-2" : "ml-2"}`}
              style={{ left: `${leftPercent}%` }}
              aria-live="polite"
            >
              <span className="font-medium text-ink">{formatPercent(active.value)}</span>{" "}
              {age === 0 ? "now" : `${age}s ago`}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
