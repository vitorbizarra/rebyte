/**
 * Draws the mascot as text. It is a set of ellipses painted over each other, and
 * each character cell takes the tone of the topmost one.
 */

/** Dark to light on a dark background. The first is empty. */
const TONES = " .:-=+*#%@";
/** A cell is about twice as tall as wide. */
export const ROWS = 40;
export const COLUMNS = 90;

/** Rows of text to lay over each other. No two have a character in the same place. */
export interface Drawing {
  tail: string;
  /** The eyes and the block it holds. */
  accent: string;
}

interface Ellipse {
  x: number;
  y: number;
  rx: number;
  ry: number;
  tone: number;
  turn?: number;
}

const mirrored = (e: Ellipse): Ellipse[] => [e, { ...e, x: -e.x, turn: -(e.turn ?? 0) }];

/** Back to front. */
const SHAPES: Ellipse[] = [
  { x: 0, y: 0.5, rx: 0.44, ry: 0.45, tone: 0.55 },
  { x: 0, y: 0.62, rx: 0.27, ry: 0.32, tone: 0.95 },
  ...mirrored({ x: 0.28, y: 0.91, rx: 0.2, ry: 0.08, tone: 0.3 }),
  ...mirrored({ x: 0.45, y: -0.71, rx: 0.18, ry: 0.25, tone: 1, turn: 0.4 }),
  ...mirrored({ x: 0.45, y: -0.67, rx: 0.09, ry: 0.15, tone: 0.15, turn: 0.4 }),
  ...mirrored({ x: 0.55, y: -0.15, rx: 0.22, ry: 0.15, tone: 1, turn: 0.5 }),
  { x: 0, y: -0.32, rx: 0.66, ry: 0.43, tone: 0.6 },
  ...mirrored({ x: 0.33, y: -0.35, rx: 0.31, ry: 0.2, tone: 1.05, turn: 0.35 }),
  { x: 0, y: -0.52, rx: 0.06, ry: 0.22, tone: 0.2 },
  ...mirrored({ x: 0.33, y: -0.24, rx: 0.28, ry: 0.15, tone: 0.12, turn: 0.45 }),
  { x: 0, y: -0.06, rx: 0.2, ry: 0.16, tone: 1.05 },
  { x: 0, y: -0.14, rx: 0.075, ry: 0.06, tone: 0.1 },
  ...mirrored({ x: 0.19, y: 0.42, rx: 0.09, ry: 0.11, tone: 0.12 }),
];
const EYE = { x: 0.25, y: -0.26, r: 0.07 };
const BLOCK = { x: 0, y: 0.42, half: 0.13 };

/** Points along the tail, from the body to the tip. */
const TAIL = [
  [0.3, 0.8],
  [0.7, 0.84],
  [1.0, 0.68],
  [1.12, 0.36],
  [1.02, 0.04],
  [0.84, -0.12],
] as const;

interface Cell {
  x: number;
  y: number;
  grain: number;
  /** The topmost ellipse here, and where in it. Null where only the tail can be. */
  hit: { tone: number; u: number; v: number } | null;
}

const CELLS: Cell[] = Array.from({ length: ROWS * COLUMNS }, (_, index) => {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  const x = ((column + 0.5) / COLUMNS - 0.5) * 2.25 + 0.27;
  const y = ((row + 0.5) / ROWS - 0.5) * 2;
  return { x, y, grain: grain(column, row), hit: hitAt(x, y) };
});

function paint(character: (cell: Cell) => string): string {
  const rows = Array.from({ length: ROWS }, (_, row) =>
    CELLS.slice(row * COLUMNS, (row + 1) * COLUMNS)
      .map(character)
      .join("")
      .trimEnd(),
  );
  return rows.join("\n");
}

/** Head and body. They keep still, so they are drawn once. */
export const STILL = paint(({ x, y, grain, hit }) =>
  hit && !isEye(x, y, 1) && !isBlock(x, y) ? character(hit.tone * shade(hit.u, hit.v), grain) : " ",
);

/** What moves: `seconds` sways the tail, blinks and changes the bits. */
export function drawRaccoon(seconds: number): Drawing {
  // Closed for a moment every five seconds.
  const open = seconds % 5 > 4.7 ? 0.2 : 1;
  const points = TAIL.map((_, index) => swayed(index, seconds));
  return {
    tail: paint(({ x, y, grain, hit }) => {
      const tone = hit ? null : tailTone(x, y, points);
      return tone === null ? " " : character(tone, grain);
    }),
    accent: paint(({ x, y, grain }) => {
      if (isEye(x, y, open)) return "@";
      if (isBlock(x, y)) return Math.floor(seconds * 0.8 + grain * 7) % 2 ? "1" : "0";
      return " ";
    }),
  };
}

function character(tone: number, grain: number): string {
  const level = Math.round(tone * (TONES.length - 1) + (grain - 0.5) * 0.9);
  return TONES[Math.min(TONES.length - 1, Math.max(1, level))]!;
}

function hitAt(x: number, y: number): Cell["hit"] {
  for (let i = SHAPES.length - 1; i >= 0; i--) {
    const { turn = 0, tone, ...shape } = SHAPES[i]!;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [dx, dy] = [x - shape.x, y - shape.y];
    const u = (dx * cos + dy * sin) / shape.rx;
    const v = (dy * cos - dx * sin) / shape.ry;
    if (u * u + v * v < 1) return { tone, u, v };
  }
  return null;
}

/** As if the ellipse were a ball lit from above. */
function shade(u: number, v: number): number {
  const depth = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return 0.7 + 0.3 * Math.max(0, -v * 0.45 + depth * 0.8);
}

function tailTone(x: number, y: number, tail: [number, number][]): number | null {
  // Nothing of it reaches this far left.
  if (x < 0.1) return null;
  const last = tail.length - 1;
  let best = { distance: Infinity, along: 0, side: 0 };
  for (let i = 0; i < last; i++) {
    const [ax, ay] = tail[i]!;
    const [bx, by] = tail[i + 1]!;
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const [ox, oy] = [x - ax - dx * t, y - ay - dy * t];
    const distance = Math.hypot(ox, oy);
    if (distance < best.distance) best = { distance, along: (i + t) / last, side: ox + oy };
  }
  const radius = 0.12 + 0.08 * Math.sin(Math.PI * Math.min(1, best.along * 0.85 + 0.1));
  if (best.distance > radius) return null;
  const ring = Math.floor(best.along * 9) % 2 ? 0.12 : 0.95;
  return ring * shade(Math.sign(best.side) * (best.distance / radius), 0);
}

function swayed(index: number, seconds: number): [number, number] {
  const [x, y] = TAIL[index]!;
  const reach = (index / (TAIL.length - 1)) ** 2;
  return [x + Math.sin(seconds * 1.3) * 0.07 * reach, y];
}

function isBlock(x: number, y: number): boolean {
  return Math.abs(x - BLOCK.x) < BLOCK.half && Math.abs(y - BLOCK.y) < BLOCK.half;
}

function isEye(x: number, y: number, open: number): boolean {
  const dx = (Math.abs(x) - EYE.x) / EYE.r;
  const dy = (y - EYE.y) / (EYE.r * open);
  return dx * dx + dy * dy < 1;
}

/** The same for a cell every time, so the fur does not flicker. */
function grain(column: number, row: number): number {
  const n = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
