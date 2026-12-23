import { formatPercent, type Level, meterCells } from "../../lib/format";

const FILL: Record<Level, string> = {
  normal: "text-accent",
  warn: "text-warn",
  danger: "text-danger",
};

interface MeterProps {
  label: string;
  percent: number;
  /** Number of character cells. */
  width?: number;
  level?: Level;
}

export function Meter({ label, percent, width = 10, level = "normal" }: MeterProps) {
  const { filled, empty } = meterCells(percent, width);
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-valuetext={formatPercent(percent)}
      className="whitespace-pre text-muted"
    >
      [<span className={FILL[level]}>{filled}</span>
      <span className="text-line">{empty}</span>]
    </span>
  );
}
