import type { JunkCategory, JunkKind, JunkReport } from "../types/system";

/** What the user left out. Paths, because ids change with every report. */
export interface JunkChoice {
  kinds: ReadonlySet<JunkKind>;
  items: ReadonlySet<string>;
}

export const NOTHING_LEFT_OUT: JunkChoice = { kinds: new Set(), items: new Set() };

export function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

/** What a category would remove. */
export function chosenIn(category: JunkCategory, leftOut: JunkChoice): { sizeBytes: number; files: number } {
  if (leftOut.kinds.has(category.kind)) return { sizeBytes: 0, files: 0 };
  return category.items
    .filter((item) => leftOut.items.has(item.path))
    .reduce(
      (rest, item) => ({ sizeBytes: rest.sizeBytes - item.sizeBytes, files: rest.files - item.files }),
      { sizeBytes: category.sizeBytes, files: category.files },
    );
}

export function chosenTotal(report: JunkReport, leftOut: JunkChoice): { sizeBytes: number; files: number } {
  return report.categories
    .map((category) => chosenIn(category, leftOut))
    .reduce((a, b) => ({ sizeBytes: a.sizeBytes + b.sizeBytes, files: a.files + b.files }), { sizeBytes: 0, files: 0 });
}

/** The same choice in the terms of the last report, for the backend. */
export function cleanRequest(report: JunkReport, leftOut: JunkChoice): { kinds: JunkKind[]; except: number[] } {
  return {
    kinds: report.categories.map((c) => c.kind).filter((kind) => !leftOut.kinds.has(kind)),
    except: report.categories.flatMap((c) => c.items).filter((item) => leftOut.items.has(item.path)).map((item) => item.id),
  };
}

export function recoverable(report: JunkReport): number {
  return report.categories.reduce((sum, category) => sum + category.sizeBytes, 0);
}
