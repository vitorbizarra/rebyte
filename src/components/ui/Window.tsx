import type { ReactNode } from "react";

/** A double-line terminal window. For the one main tool on a page; use Panel for the rest. */
export function Window({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="@container relative border-3 border-double border-line-strong px-5 pt-7 pb-5">
      <span aria-hidden="true" className="absolute -top-3 left-3 bg-bg px-1.5 text-muted">
        [<span className="mx-px inline-block size-2 bg-accent" />]
      </span>
      <h2 className="absolute -top-3 left-1/2 max-w-[70%] -translate-x-1/2 truncate bg-bg px-2 font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}
