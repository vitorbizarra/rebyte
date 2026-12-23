import type { StorageItem } from "../types/system";

/** Drawing units of the square the ring sits in. */
export const RING_SIZE = 440;
/** Free circle in the middle, for the read-out. */
export const HOLE_RADIUS = 90;

/** One band per folder level, from the centre outwards. */
const BANDS = [
  { inner: 96, outer: 134 },
  { inner: 140, outer: 176 },
  { inner: 182, outer: 216 },
] as const;
export const LEVELS = BANDS.length;

/** Distance between ticks, measured at the middle of a band. */
const TICK_PITCH = 4;
/** Anything with fewer ticks is too thin to point at and joins "other". */
const MIN_TICKS = 3;

export interface Arc {
  /** Names of the items from the centre outwards. Unique within a view. */
  key: string;
  item: StorageItem;
  level: number;
  /** In turns, clockwise from twelve o'clock. */
  start: number;
  end: number;
  parent: Arc | null;
}

export function itemKey(item: StorageItem): string {
  return `${item.kind}:${item.name}`;
}

function ticksIn(level: number): number {
  const band = BANDS[level]!;
  return Math.round((Math.PI * (band.inner + band.outer)) / TICK_PITCH);
}

/** Turns nested items into arcs. A parent always comes before its children. */
export function layoutRing(items: StorageItem[]): Arc[] {
  const arcs: Arc[] = [];
  const place = (siblings: StorageItem[], level: number, start: number, end: number, parent: Arc | null) => {
    const total = siblings.reduce((sum, item) => sum + item.sizeBytes, 0);
    if (level >= LEVELS || total === 0) return;
    const minTurns = MIN_TICKS / ticksIn(level);
    const turnsOf = (bytes: number) => (bytes / total) * (end - start);

    const shown = siblings.filter((i) => i.kind !== "other" && turnsOf(i.sizeBytes) >= minTurns);
    // A single "other" around a folder would only repeat that folder.
    if (shown.length === 0 && parent) return;
    const rest = siblings.filter((item) => !shown.includes(item));
    if (rest.length > 0) shown.push(groupItems(rest));

    let at = start;
    for (const item of shown) {
      const turns = turnsOf(item.sizeBytes);
      const key = parent ? `${parent.key}/${itemKey(item)}` : itemKey(item);
      if (turns >= minTurns) {
        const arc: Arc = { key, item, level, start: at, end: at + turns, parent };
        arcs.push(arc);
        place(item.children, level + 1, arc.start, arc.end, arc);
      }
      at += turns;
    }
  };
  place(items, 0, 0, 1, null);
  return arcs;
}

function groupItems(items: StorageItem[]): StorageItem {
  return {
    id: null,
    kind: "other",
    name: "",
    sizeBytes: items.reduce((sum, item) => sum + item.sizeBytes, 0),
    count: items.reduce((sum, item) => sum + (item.kind === "other" ? item.count : 1), 0),
    unreadable: false,
    children: [],
  };
}

export function isWithin(arc: Arc, ancestor: Arc): boolean {
  for (let a: Arc | null = arc; a; a = a.parent) if (a === ancestor) return true;
  return false;
}

export type Direction = "next" | "previous" | "out" | "in";

/** The arc an arrow key leads to. Stays put when there is nothing that way. */
export function stepArc(arcs: Arc[], from: Arc | undefined, direction: Direction): Arc | undefined {
  if (!from) return arcs[0];
  if (direction === "in") return from.parent ?? from;
  if (direction === "out") return arcs.find((arc) => arc.parent === from) ?? from;
  const level = arcs.filter((arc) => arc.level === from.level).sort((a, b) => a.start - b.start);
  const step = direction === "next" ? 1 : -1;
  return level[(level.indexOf(from) + step + level.length) % level.length];
}

type Span = Pick<Arc, "level" | "start" | "end">;

function point(turns: number, radius: number): string {
  const angle = turns * 2 * Math.PI;
  const x = RING_SIZE / 2 + radius * Math.sin(angle);
  const y = RING_SIZE / 2 - radius * Math.cos(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

/** Radial strokes. One is left out at the start of each arc to separate it from the last. */
export function tickPath({ level, start, end }: Span): string {
  const { inner, outer } = BANDS[level]!;
  const count = ticksIn(level);
  const full = end - start > 0.9999;
  const first = Math.ceil(start * count - 0.5) + (full ? 0 : 1);
  let path = "";
  for (let i = first; (i + 0.5) / count < end; i++) {
    const turns = (i + 0.5) / count;
    path += `M${point(turns, inner)}L${point(turns, outer)}`;
  }
  return path;
}

/** The whole area of an arc, for the pointer. */
export function sectorPath({ level, start, end }: Span): string {
  const { inner, outer } = BANDS[level]!;
  // An SVG arc that ends where it starts draws nothing.
  const stop = Math.min(end, start + 0.9999);
  const large = stop - start > 0.5 ? 1 : 0;
  // Reaches over the gaps between bands, so the pointer never falls between two.
  const [near, far] = [inner - 3, outer + 3];
  return (
    `M${point(start, far)}A${far} ${far} 0 ${large} 1 ${point(stop, far)}` +
    `L${point(stop, near)}A${near} ${near} 0 ${large} 0 ${point(start, near)}Z`
  );
}
