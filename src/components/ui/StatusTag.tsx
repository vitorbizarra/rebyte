export type Status = "ok" | "running" | "warn" | "error" | "idle" | "unavailable";

const STYLES: Record<Status, { label: string; className: string }> = {
  ok: { label: "OK", className: "text-accent" },
  running: { label: "RUNNING", className: "text-accent" },
  warn: { label: "WARN", className: "text-warn" },
  error: { label: "ERROR", className: "text-danger" },
  idle: { label: "IDLE", className: "text-muted" },
  unavailable: { label: "N/A", className: "text-muted" },
};

export function StatusTag({ status, label }: { status: Status; label?: string }) {
  const style = STYLES[status];
  return (
    <span className="whitespace-nowrap text-muted">
      [ <span className={`font-medium ${style.className}`}>{label ?? style.label}</span> ]
    </span>
  );
}
