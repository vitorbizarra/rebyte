import type { ReactNode } from "react";
import type { Resource } from "../../hooks/usePolling";
import type { AppError } from "../../types/system";
import { Button } from "./Button";
import { Mark } from "./Mark";
import { StatusTag } from "./StatusTag";

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-4 text-muted">
      <Mark size={16} spinning />
      {label}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: AppError; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 py-2">
      <StatusTag status="error" />
      <p className="min-w-0 flex-1 basis-60 select-text">{error.message}</p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}

/** Renders loading, error or content. Stale content stays visible under an error. */
export function ResourceView<T>({
  resource,
  loadingLabel,
  children,
}: {
  resource: Resource<T>;
  loadingLabel: string;
  children: (data: T) => ReactNode;
}) {
  const { data, error, refresh } = resource;
  if (data === null) {
    return error ? <ErrorState error={error} onRetry={refresh} /> : <Loading label={loadingLabel} />;
  }
  return (
    <>
      {error && <ErrorState error={error} onRetry={refresh} />}
      {children(data)}
    </>
  );
}

/** For parts of the product that do not exist yet. Never looks operational. */
export function NotBuilt({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="max-w-xl">
      <p className="flex flex-wrap items-center gap-3">
        <StatusTag status="unavailable" label="NOT BUILT" />
        {title}
      </p>
      <ul className="mt-3 space-y-1 text-muted">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden="true">·</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
