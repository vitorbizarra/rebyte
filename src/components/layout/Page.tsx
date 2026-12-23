import type { ReactNode } from "react";

export function Page({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-5 pb-8">
      <header className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-lg font-bold">{title}</h1>
        {aside && <div className="text-muted">{aside}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
