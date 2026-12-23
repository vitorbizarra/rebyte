import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { formatBytes, formatCount } from "../../lib/format";
import { chosenIn, type JunkChoice, toggled } from "../../lib/junk";
import type { JunkCategory, JunkKind, JunkReport } from "../../types/system";
import { CATEGORIES } from "./categories";

const CHECKBOX = "size-4 shrink-0 accent-accent";

interface CategoryListProps {
  report: JunkReport;
  leftOut: JunkChoice;
  onChange: (leftOut: JunkChoice) => void;
}

export function CategoryList({ report, leftOut, onChange }: CategoryListProps) {
  const [open, setOpen] = useState<ReadonlySet<JunkKind>>(new Set());
  return (
    <ul className="border-b border-line">
      {report.categories.map((category) => {
        const { kind, files } = category;
        const { name, about } = CATEGORIES[kind];
        const expanded = open.has(kind) && files > 0;
        const Arrow = expanded ? ChevronDown : ChevronRight;
        return (
          <li key={kind} className="border-t border-line">
            <div className="flex items-center gap-4 py-2.5">
              <label className="flex min-w-0 flex-1 items-center gap-4">
                <input
                  type="checkbox"
                  className={CHECKBOX}
                  disabled={files === 0}
                  checked={files > 0 && !leftOut.kinds.has(kind)}
                  onChange={() => onChange({ ...leftOut, kinds: toggled(leftOut.kinds, kind) })}
                />
                <span className="min-w-0">
                  <span className={`block font-medium ${files === 0 ? "text-muted" : ""}`}>{name}</span>
                  <span className="block text-xs text-muted">{about}</span>
                </span>
              </label>
              <span className="w-24 text-right whitespace-nowrap">
                {files === 0 ? <span className="text-muted">Nothing</span> : formatBytes(category.sizeBytes)}
              </span>
              <button
                type="button"
                aria-expanded={expanded}
                disabled={files === 0}
                onClick={() => setOpen((current) => toggled(current, kind))}
                className="flex w-32 items-center gap-1 text-muted hover:text-ink disabled:invisible"
              >
                <Arrow size={14} aria-hidden="true" /> {formatCount(files, "file")}
              </button>
            </div>
            {expanded && <Items category={category} leftOut={leftOut} onChange={onChange} />}
          </li>
        );
      })}
    </ul>
  );
}

function Items({ category, leftOut, onChange }: { category: JunkCategory } & Omit<CategoryListProps, "report">) {
  const off = leftOut.kinds.has(category.kind);
  const chosen = chosenIn(category, leftOut);
  return (
    <div className="mb-3 ml-8 bg-surface px-3 py-2">
      <ul className="max-h-72 overflow-y-auto">
        {category.items.map((item) => (
          <li key={item.path}>
            <label className="flex items-center gap-3 py-1 text-xs">
              <input
                type="checkbox"
                className={CHECKBOX}
                disabled={off}
                checked={!off && !leftOut.items.has(item.path)}
                onChange={() => onChange({ ...leftOut, items: toggled(leftOut.items, item.path) })}
              />
              <span className="min-w-0 flex-1 truncate" title={item.path}>
                {item.path}
              </span>
              <span className="whitespace-nowrap text-muted">{formatBytes(item.sizeBytes)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">
        {category.unlisted > 0 && `And ${category.unlisted.toLocaleString("en")} smaller, chosen with the category. `}
        {off ? "Nothing chosen here." : `${formatBytes(chosen.sizeBytes)} chosen here.`}
      </p>
    </div>
  );
}
