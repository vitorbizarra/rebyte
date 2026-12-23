/**
 * The mascot as pixel art: one raccoon, drawn once, with something to do on each
 * page. Letters are colours, and a dot is empty.
 *
 * f fur, w light, k dark, g green, m metal, y yellow, r red
 */
export type Color = "f" | "w" | "k" | "g" | "m" | "y" | "r";
export type SceneName =
  | "watching"
  | "digging"
  | "asleep"
  | "memory"
  | "carrying"
  | "searching"
  | "waking"
  | "fixing";

type Sprite = readonly string[];
/** A sprite and where its top left corner goes. Later ones cover earlier ones. */
type Layer = readonly [Sprite, number, number];
type Frame = readonly Layer[];

export const HEIGHT = 16;
export const WIDTH = 30;

const HEAD: Sprite = [
  ".ww......ww.",
  "wkkw....wkkw",
  "wffffkkffffw",
  "ffwwwkkwwwff",
  "fkkkkwwkkkkf",
  "kkgkkwwkkgkk",
  "wwkkwkkwkkww",
  "..wwwwwwww..",
];
const EYES_SHUT: Sprite = ["kkkkkwwkkkkk"];
const EYES_LEFT: Sprite = ["kgkkkwwkgkkk"];
const EYES_RIGHT: Sprite = ["kkkgkwwkkkgk"];
const BODY: Sprite = [
  "..ffffffff..",
  "..ffwwwwff..",
  "..ffwwwwff..",
  "..ffwwwwff..",
  "..kkk..kkk..",
];
const ARMS_DOWN: Sprite = ["k........k", "k........k"];
const TAIL_UP: Sprite = ["..ww", ".www", ".kkk", ".www", ".kkk", "www.", "kk.."];
const TAIL_OUT: Sprite = ["...ww", "..www", "..kkk", ".www.", ".kkk.", "www..", "kk..."];

/** The raccoon with its head at `x`. `dip` lowers the head by a pixel. */
function raccoon(x: number, frame: number, { dip = 0, eyes = null as Sprite | null } = {}): Frame {
  return [
    [frame % 2 ? TAIL_OUT : TAIL_UP, x + 10, 8],
    [BODY, x, 11],
    [HEAD, x, 3 + dip],
    ...(eyes ? [[eyes, x, 8 + dip] as const] : []),
  ];
}
const down = (x: number): Layer => [ARMS_DOWN, x + 1, 12];

const BIN: Sprite = [".mmmmmmm.", ".mkmkmkm.", ".mkmkmkm.", ".mkmkmkm.", ".mkmkmkm.", "..mmmmm.."];
const PAPER: Sprite = [".ww", "www", "ww."];
const CAN: Sprite = ["rr", "ww", "rr"];
const PEEL: Sprite = ["y.y", "yyy", ".y."];
const REACH: Sprite = ["kkk"];

/** Each thing comes out of the bin, flies up and lands behind it. */
const digging: Frame[] = [PAPER, CAN, PEEL].flatMap((thing, i) => [
  [...raccoon(11, i, { dip: 1, eyes: EYES_LEFT }), [BIN, 1, 10], [REACH, 9, 12]],
  [...raccoon(11, i, { eyes: EYES_LEFT }), [thing, 5, 7], [BIN, 1, 10], [REACH, 9, 11]],
  [...raccoon(11, i, { eyes: EYES_LEFT }), [thing, 4, 3], [BIN, 1, 10], [REACH, 9, 10]],
  [...raccoon(11, i, { eyes: EYES_LEFT }), [thing, 1, 0], [BIN, 1, 10], [REACH, 9, 11]],
]);

const CURLED: Sprite = [
  ".....ffffff....",
  "...ffffffffff..",
  "..ffffffffffff.",
  "fffffffffffffff",
  "fffffffffffffff",
  "kkwwwkkkwwwkkkw",
  "kkwwwkkkwwwkkkw",
];
const Z: Sprite = ["gggg", "..g.", ".g..", "gggg"];
const curled: Frame = [
  [CURLED, 13, 9],
  [HEAD, 3, 8],
  [EYES_SHUT, 3, 13],
];
const asleep: Frame[] = [
  curled,
  [...curled, [Z, 17, 4]],
  [...curled, [Z, 18, 3]],
  [...curled, [Z, 19, 1]],
];

const SCREEN: Sprite = [
  "mmmmmmmmm",
  "m.......m",
  "m.......m",
  "m.......m",
  "m.......m",
  "mmmmmmmmm",
  "...mmm...",
  "..mmmmm..",
];
const bars = (heights: string): Sprite =>
  [4, 3, 2, 1].map((level) => [...heights].map((h) => (Number(h) >= level ? "g" : ".")).join("."));
const watching: Frame[] = ["1243", "2342", "3421", "2134"].map((heights, i) => [
  ...raccoon(12, i >> 1, { eyes: i === 3 ? EYES_SHUT : EYES_LEFT }),
  down(12),
  [SCREEN, 1, 8],
  [bars(heights), 2, 9],
]);

/** A memory stick whose chips light up one after the other. */
const stick = (lit: number): Sprite => [
  "mmmmmmmmmmmmmm",
  `m${[0, 1, 2, 3].map((i) => (i === lit ? "ggg" : "kkk")).join("").slice(0, 12)}m`,
  "mmmmmmmmmmmmmm",
  ".y.y.y..y.y.y.",
];
const memory: Frame[] = [0, 1, 2, 3].map((i) => [
  ...raccoon(8, i >> 1),
  [stick(i), 7, 11],
  [["kk"], 7, 12],
  [["kk"], 19, 12],
]);

const BOX: Sprite = ["yyyyyyyy", "yyywwyyy", "yyywwyyy", "yyyyyyyy"];
const carrying: Frame[] = [0, 1, 2, 3].map((i) => {
  const lift = i % 2;
  return [
    [BOX, 0, 12],
    [BOX, 1, 8],
    [TAIL_OUT, 22, 8],
    [BODY, 12, 11],
    [HEAD, 12, 4],
    ...(i === 3 ? [[EYES_SHUT, 12, 9] as const] : []),
    [["k", "k", "k", "k", "k", "k"], 11, 4 - lift],
    [["k", "k", "k", "k", "k", "k"], 24, 4 - lift],
    [BOX, 14, 1 - lift],
    [["kkk"], 11, 3 - lift],
    [["kkk"], 22, 3 - lift],
  ];
});

const GLASS: Sprite = [".fff...", "f...f..", "f...f..", "f...f..", ".fff...", "....ff.", ".....ff"];
const searching: Frame[] = [0, 1, 2, 1].map((step, i) => [
  ...raccoon(10, i >> 1, { eyes: [EYES_LEFT, null, EYES_RIGHT][step] }),
  down(10),
  [GLASS, 1 + step * 2, 7],
  [["kk"], 7 + step * 2, 13],
]);

const MUG: Sprite = ["wwwww.", "wwwwww", "wwwwww", "wwwww."];
const steam = (i: number): Sprite => (i % 2 ? ["m..", ".m.", "m.."] : [".m.", "m..", ".m."]);
const waking: Frame[] = [0, 1, 2, 3].map((i) => [
  ...raccoon(9, i >> 1, { eyes: i < 2 ? EYES_SHUT : null, dip: i < 2 ? 1 : 0 }),
  down(9),
  [MUG, 2, 12],
  [steam(i), 3, 8],
  [["kk"], 8, 13],
]);

const WRENCH: Sprite = ["f.f", "fff", ".f.", ".f.", ".f.", ".f."];
const WRENCH_TILTED: Sprite = ["f.f...", "fff...", ".fff..", "...ff.", "....ff"];
const fixing: Frame[] = [0, 1, 2, 3].map((i) => [
  ...raccoon(9, i >> 1, { eyes: i === 3 ? EYES_SHUT : EYES_LEFT }),
  down(9),
  i % 2 ? [WRENCH_TILTED, 3, 8] : [WRENCH, 5, 7],
  [["kk"], i % 2 ? 7 : 6, 12],
]);

const SCENES: Record<SceneName, Frame[]> = {
  watching,
  digging,
  asleep,
  memory,
  carrying,
  searching,
  waking,
  fixing,
};

/** One SVG path per colour. */
export type Picture = Partial<Record<Color, string>>;

/** The frames of a scene, in order. They repeat. */
export function draw(name: SceneName): Picture[] {
  return SCENES[name].map((layers) => {
    const pixels = new Map<string, Color>();
    for (const [sprite, left, top] of layers) {
      sprite.forEach((row, y) =>
        [...row].forEach((color, x) => {
          if (color !== ".") pixels.set(`${left + x} ${top + y}`, color as Color);
        }),
      );
    }
    const picture: Picture = {};
    for (const [at, color] of pixels) picture[color] = `${picture[color] ?? ""}M${at}h1v1h-1z`;
    return picture;
  });
}
