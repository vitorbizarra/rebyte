const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/** Binary multiples with the short labels Windows Explorer uses. */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
}

/** `1 file`, `1,204 files`. */
export function formatCount(count: number, noun: string, plural = `${noun}s`): string {
  return `${count.toLocaleString("en")} ${count === 1 ? noun : plural}`;
}

/** The last part of a path. A drive stays as it is. */
export function baseName(path: string): string {
  return path.split("\\").filter(Boolean).length > 1 ? path.replace(/\\+$/, "").split("\\").pop()! : path;
}

export function percentOf(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0;
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** One decimal, because most single processes are below 1%. */
export function formatLoad(percent: number): string {
  return `${percent.toFixed(1)}%`;
}

export function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** A share for lists of many parts, where rounding down to 0% would hide small ones. */
export function formatShare(part: number, total: number): string {
  const percent = percentOf(part, total);
  return percent > 0 && percent < 1 ? "<1%" : formatPercent(percent);
}

/** How many of a meter's ticks are lit. */
export function meterTicks(percent: number, width: number): number {
  const clamped = Math.min(100, Math.max(0, percent));
  let count = Math.round((clamped / 100) * width);
  // Only a true 0 or 100 may look empty or full.
  if (clamped > 0) count = Math.max(1, count);
  if (clamped < 100) count = Math.min(width - 1, count);
  return count;
}

export type Level = "normal" | "warn" | "danger";

export function levelFor(percent: number, warnAt: number, dangerAt: number): Level {
  if (percent >= dangerAt) return "danger";
  return percent >= warnAt ? "warn" : "normal";
}

export const memoryLevel = (percent: number) => levelFor(percent, 80, 92);
export const diskLevel = (percent: number) => levelFor(percent, 85, 95);
