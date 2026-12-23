export type Status = "ok" | "running" | "warn" | "error" | "idle" | "unavailable";

const STYLES: Record<Status, { label: string; className: string }> = {
  ok: { label: "OK", className: "bg-accent text-bg" },
  running: { label: "RUNNING", className: "bg-accent text-bg" },
  warn: { label: "WARN", className: "bg-warn text-bg" },
  error: { label: "ERROR", className: "bg-danger text-bg" },
  idle: { label: "IDLE", className: "bg-elevated text-muted" },
  unavailable: { label: "N/A", className: "bg-elevated text-muted" },
};

export function StatusTag({ status, label }: { status: Status; label?: string }) {
  const style = STYLES[status];
  return (
    <span className={`inline-block px-1.5 text-xs font-bold whitespace-nowrap ${style.className}`}>
      {label ?? style.label}
    </span>
  );
}
