import type { ReactNode } from "react";

interface PageProps {
  title: string;
  /** Stands on the first panel. Steps aside when `aside` needs the room. */
  mascot?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}

export function Page({ title, mascot, aside, children }: PageProps) {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-5 pb-8">
      <header className="@container mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex items-end gap-6">
          <h1 className="text-lg font-bold">{title}</h1>
          {mascot && <div className={`-mt-5 -mb-7 ${aside ? "hidden @2xl:block" : ""}`}>{mascot}</div>}
        </div>
        {/* A button here must not push the panels down, away from the mascot. */}
        {aside && <div className="-my-1.5 text-muted">{aside}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
