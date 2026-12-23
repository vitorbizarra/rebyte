import { formatPercent, type Level, meterTicks } from "../../lib/format";

const FILL: Record<Level, string> = {
  normal: "text-accent",
  warn: "text-warn",
  danger: "text-danger",
};
/** A tick and the space after it. Matches `.ticks` in index.css. */
const PITCH = 4;

interface MeterProps {
  label: string;
  percent: number;
  /** Number of ticks. */
  width?: number;
  level?: Level;
}

export function Meter({ label, percent, width = 20, level = "normal" }: MeterProps) {
  const filled = meterTicks(percent, width);
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-valuetext={formatPercent(percent)}
      className="inline-flex h-3 shrink-0 self-center align-middle"
    >
      <span className={`ticks ${FILL[level]}`} style={{ width: filled * PITCH }} />
      <span className="ticks text-line-strong" style={{ width: (width - filled) * PITCH }} />
    </span>
  );
}
