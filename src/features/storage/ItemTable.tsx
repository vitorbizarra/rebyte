import { Meter } from "../../components/charts/Meter";
import { StatusTag } from "../../components/ui/StatusTag";
import { formatBytes, formatShare, percentOf } from "../../lib/format";
import { itemKey } from "../../lib/ring";
import type { FolderView } from "../../types/system";
import { itemLabel } from "./StorageRing";

interface ItemTableProps {
  folder: FolderView;
  active: string | null;
  onActive: (key: string | null) => void;
  onOpen: (id: number) => void;
}

export function ItemTable({ folder, active, onActive, onOpen }: ItemTableProps) {
  if (folder.items.length === 0) {
    return (
      <p className="py-2 text-muted">
        {folder.unreadable ? "Windows did not allow this folder to be read." : "This folder is empty."}
      </p>
    );
  }
  return (
    <div className="max-h-110 overflow-y-auto" onPointerLeave={() => onActive(null)}>
      <table className="w-full table-fixed text-left">
        <thead className="sticky top-0 bg-bg text-xs text-muted">
          <tr className="*:pb-2 *:font-normal">
            <th className="pl-2">Name</th>
            <th className="w-24">Share</th>
            <th className="w-12 text-right" aria-label="Percent" />
            <th className="w-24 pr-2 text-right">Size</th>
          </tr>
        </thead>
        <tbody>
          {folder.items.map((item) => {
            const key = itemKey(item);
            const label = itemLabel(item);
            const { id } = item;
            // Nothing at all was read, so its size is unknown rather than zero.
            const noAccess = item.unreadable && item.sizeBytes === 0;
            return (
              <tr
                key={key}
                // An arc further out highlights the row it belongs to.
                data-active={active === key || active?.startsWith(`${key}/`) || undefined}
                onPointerMove={() => onActive(key)}
                onClick={() => id !== null && onOpen(id)}
                className="border-t border-line *:py-1.5 data-active:bg-elevated"
              >
                <td className="pr-3 pl-2">
                  <div className="flex items-center gap-2">
                    {id === null ? (
                      <span className="truncate text-muted" title={label}>
                        {label}
                      </span>
                    ) : (
                      // The click is handled by the row.
                      <button
                        type="button"
                        title={`Open ${label}`}
                        onFocus={() => onActive(key)}
                        className="truncate text-left hover:text-accent focus-visible:-outline-offset-1"
                      >
                        {label}
                        <span className="text-muted">\</span>
                      </button>
                    )}
                    {item.unreadable && !noAccess && <StatusTag status="warn" label="PARTIAL" />}
                  </div>
                </td>
                <td>
                  {noAccess ? (
                    <StatusTag status="unavailable" label="NO ACCESS" />
                  ) : (
                    <Meter label={`Share of ${label}`} percent={percentOf(item.sizeBytes, folder.sizeBytes)} />
                  )}
                </td>
                <td className="text-right text-muted">
                  {noAccess ? "--" : formatShare(item.sizeBytes, folder.sizeBytes)}
                </td>
                <td className="pr-2 text-right">{noAccess ? "--" : formatBytes(item.sizeBytes)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
