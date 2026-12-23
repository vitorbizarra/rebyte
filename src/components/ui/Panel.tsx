import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  /** Short read-out set into the right end of the top border. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A TUI-style frame: the title interrupts the top border. */
export function Panel({ title, aside, className = "", children }: PanelProps) {
  return (
    <section className={`relative min-w-0 rounded-sm border border-line px-4 pt-5 pb-4 ${className}`}>
      <h2 className="absolute -top-2.5 left-3 bg-bg px-1.5 text-sm font-medium text-ink">{title}</h2>
      {aside && (
        <div className="absolute -top-2.5 right-3 bg-bg px-1.5 text-sm text-muted">{aside}</div>
      )}
      {children}
    </section>
  );
}
