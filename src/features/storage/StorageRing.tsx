import { type KeyboardEvent, type ReactNode, useMemo } from "react";
import { formatBytes, formatShare } from "../../lib/format";
import {
  type Arc,
  type Direction,
  HOLE_RADIUS,
  isWithin,
  LEVELS,
  layoutRing,
  RING_SIZE,
  sectorPath,
  stepArc,
  tickPath,
} from "../../lib/ring";
import type { FolderView, StorageItem } from "../../types/system";

const DIRECTIONS: Record<string, Direction> = {
  ArrowRight: "next",
  ArrowLeft: "previous",
  ArrowUp: "out",
  ArrowDown: "in",
};
/** Further out is further down the tree, and quieter. */
const LEVEL_OPACITY = [1, 0.7, 0.5];
/** Share of a turn left empty between two bits. */
const BIT_GAP = 0.006;

export function itemLabel(item: StorageItem): string {
  if (item.kind !== "other") return item.name;
  return `${item.count.toLocaleString("en")} smaller ${item.count === 1 ? "item" : "items"}`;
}

interface StorageRingProps {
  folder: FolderView;
  /** Key of the highlighted arc. Null highlights the largest item. */
  active: string | null;
  onActive: (key: string | null) => void;
  onOpen: (id: number) => void;
}

/** Each band is one folder level and each arc one item. Longer means more space. */
export function StorageRing({ folder, active, onActive, onOpen }: StorageRingProps) {
  const arcs = useMemo(() => layoutRing(folder.items), [folder]);
  const pointed = arcs.find((arc) => arc.key === active);
  const lit = pointed ?? arcs.find((arc) => arc.item.kind !== "other");
  const parent = folder.ancestors.at(-2);
  const name = folder.ancestors.at(-1)?.name ?? folder.path;

  const openArc = (arc: Arc | undefined) => {
    if (arc?.item.id != null) onOpen(arc.item.id);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // The button in the middle handles its own keys.
    if (event.target !== event.currentTarget || event.ctrlKey || event.altKey) return;
    const direction = DIRECTIONS[event.key];
    if (direction) {
      event.preventDefault();
      onActive(stepArc(arcs, pointed, direction)?.key ?? null);
    } else if (event.key === "Enter") {
      event.preventDefault();
      openArc(pointed);
    }
  };
  const toneOf = (arc: Arc) => {
    if (lit && (isWithin(arc, lit) || isWithin(lit, arc))) return "stroke-accent";
    return arc.item.kind === "folder" ? "stroke-ink" : "stroke-muted";
  };

  return (
    <RingFrame
      role="group"
      aria-label={`Ring of ${name}. Left and right arrows move around, up and down change level, Enter opens a folder, Backspace goes back up. The table has the same items.`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerLeave={() => onActive(null)}
      center={
        <>
          <div aria-live="polite" className="contents">
            <span className="line-clamp-2 max-w-36 text-xs break-words text-muted">
              {pointed ? itemLabel(pointed.item) : name}
            </span>
            <span className="text-lg font-bold">
              {formatBytes(pointed ? pointed.item.sizeBytes : folder.sizeBytes)}
            </span>
            {pointed && (
              <span className="text-xs text-muted">
                {formatShare(pointed.item.sizeBytes, folder.sizeBytes)}
                {pointed.item.kind === "file" && " · file"}
              </span>
            )}
          </div>
          {!pointed && parent && (
            <button
              type="button"
              onClick={() => onOpen(parent.id)}
              className="mt-1 max-w-32 truncate px-1.5 text-xs text-accent hover:underline"
            >
              Up to {parent.name}
            </button>
          )}
        </>
      }
    >
      <g key={folder.id}>
        {arcs.map((arc) => (
          <path
            key={arc.key}
            d={tickPath(arc)}
            className={`arc-in transition-colors duration-100 ${toneOf(arc)}`}
            strokeWidth={2}
            opacity={pointed && !isWithin(arc, pointed) && !isWithin(pointed, arc) ? 0.25 : LEVEL_OPACITY[arc.level]}
            style={{ animationDelay: `${Math.round(arc.start * 240)}ms` }}
          />
        ))}
      </g>
      {arcs.map((arc) => (
        <path
          key={arc.key}
          d={sectorPath(arc)}
          fill="transparent"
          onPointerMove={() => onActive(arc.key)}
          onClick={() => openArc(arc)}
          className={arc.item.id === null ? undefined : "cursor-pointer"}
        />
      ))}
    </RingFrame>
  );
}

/** The logo's eight bits, as a ring. They light up in turn during a scan. */
export function IdleRing({ spinning = false, children }: { spinning?: boolean; children: ReactNode }) {
  return (
    <RingFrame center={children}>
      <g className={spinning ? "ring-spin stroke-accent" : "stroke-line"} strokeWidth={2}>
        {Array.from({ length: LEVELS * 8 }, (_, i) => {
          const level = Math.floor(i / 8);
          const bit = i % 8;
          return (
            <path
              key={i}
              d={tickPath({ level, start: bit / 8 + BIT_GAP, end: (bit + 1) / 8 - BIT_GAP })}
              style={spinning ? { animationDelay: `${((bit + level) * 1.2) / 8 - 2.4}s` } : undefined}
            />
          );
        })}
      </g>
    </RingFrame>
  );
}

function RingFrame({
  center,
  children,
  ...props
}: { center: ReactNode; children: ReactNode } & Omit<React.ComponentProps<"div">, "children">) {
  return (
    <div {...props} className="relative mx-auto aspect-square w-full max-w-110">
      <svg viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} aria-hidden="true" className="size-full">
        {children}
      </svg>
      <div
        className="pointer-events-none absolute inset-0 m-auto flex flex-col items-center justify-center text-center *:pointer-events-auto"
        style={{ width: `${((HOLE_RADIUS * 2) / RING_SIZE) * 100}%`, height: `${((HOLE_RADIUS * 2) / RING_SIZE) * 100}%` }}
      >
        {center}
      </div>
    </div>
  );
}
