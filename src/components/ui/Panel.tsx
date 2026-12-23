import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  /** Short read-out at the right end of the title row. */
  aside?: ReactNode;
  children: ReactNode;
}

export function Panel({ title, aside, children }: PanelProps) {
  return (
    <section className="min-w-0 bg-surface p-4">
      <header className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-bold">{title}</h2>
        {aside && <div className="text-muted">{aside}</div>}
      </header>
      {children}
    </section>
  );
}
