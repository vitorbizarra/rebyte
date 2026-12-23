// Draws the README pictures from the same code as the app: `npm run readme-art`.
// Each has its own dark background, because GitHub also has a light theme.
import { mkdirSync, writeFileSync } from "node:fs";
import { draw, HEIGHT, WIDTH } from "../src/components/mascot/scenes.ts";
import { BANNER } from "../src/features/about/banner.ts";
import { drawRaccoon, STILL } from "../src/lib/raccoon.ts";

const OUT = new URL("../docs/art/", import.meta.url);
const BG = "#0a0a0c";
const INK = "#edede8";
const MUTED = "#9b9a93";
const ACCENT = "#72db99";
/** The same as in Mascot.tsx. */
const FILLS = { f: MUTED, w: INK, k: "#45444a", g: ACCENT, m: "#58575b", y: "#e8b04b", r: "#e5645a" };

/** Shows one group after the other. Without animations, only the first. */
function animated(frames, seconds) {
  const share = 100 / frames.length;
  const style =
    `.f{visibility:hidden;animation:f ${seconds}s step-end infinite}.f:first-of-type{visibility:visible}` +
    `@keyframes f{0%{visibility:visible}${share}%{visibility:hidden}100%{visibility:hidden}}` +
    "@media (prefers-reduced-motion:reduce){.f{animation:none}}";
  const groups = frames.map(
    (frame, i) => `<g class="f" style="animation-delay:${((i * seconds) / frames.length).toFixed(3)}s">${frame}</g>`,
  );
  // In a group of its own, so that "first" means the first frame.
  return `<style>${style}</style><g>${groups.join("")}</g>`;
}

function scene(name) {
  const frames = draw(name).map((picture) =>
    Object.entries(picture)
      .map(([color, path]) => `<path fill="${FILLS[color]}" d="${path}"/>`)
      .join(""),
  );
  const [w, h] = [WIDTH + 4, HEIGHT + 4];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 4}" height="${h * 4}" viewBox="-2 -2 ${w} ${h}" shape-rendering="crispEdges">` +
    `<rect x="-2" y="-2" width="${w}" height="${h}" fill="${BG}"/>${animated(frames, frames.length * 0.6)}</svg>`
  );
}

const [CELL, LINE] = [4.2, 8.4];

/** Text with a fixed width per run, so it lines up whatever font the reader has. */
function text(rows, left, top) {
  return rows
    .split("\n")
    .flatMap((row, y) =>
      [...row.matchAll(/\S+/g)].map(({ 0: run, index }) => {
        const x = (left + index * CELL).toFixed(1);
        const width = (run.length * CELL).toFixed(1);
        const escaped = run.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
        return `<text x="${x}" y="${(top + (y + 0.8) * LINE).toFixed(1)}" textLength="${width}">${escaped}</text>`;
      }),
    )
    .join("");
}

function header() {
  const [width, height] = [900, 380];
  const [left, top] = [492, 22];
  const letters = BANNER.split("\n")
    .flatMap((row, y) =>
      [...row.matchAll(/█+/g)].map(({ 0: run, index }) => `M${48 + index * 6.4} ${142 + y * 14}h${run.length * 6.4}v14h-${run.length * 6.4}z`),
    )
    .join("");
  // One full sway of the tail.
  const seconds = (2 * Math.PI) / 1.3;
  const frames = Array.from({ length: 12 }, (_, i) => {
    const { tail, accent } = drawRaccoon((i * seconds) / 12);
    return `<g fill="${INK}">${text(tail, left, top)}</g><g fill="${ACCENT}">${text(accent, left, top)}</g>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'JetBrains Mono',Consolas,Menlo,monospace" font-size="7">` +
    `<rect width="${width}" height="${height}" fill="${BG}"/>` +
    `<rect x="8.5" y="8.5" width="${width - 17}" height="${height - 17}" fill="none" stroke="#58575b"/>` +
    `<rect x="11.5" y="11.5" width="${width - 23}" height="${height - 23}" fill="none" stroke="#58575b"/>` +
    `<path fill="${INK}" d="${letters}"/>` +
    `<text x="48" y="246" fill="${MUTED}" font-size="15" textLength="378">Local-first system utilities for Windows</text>` +
    `<g fill="${INK}">${text(STILL, left, top)}</g>${animated(frames, seconds)}</svg>`
  );
}

mkdirSync(OUT, { recursive: true });
writeFileSync(new URL("header.svg", OUT), `${header()}\n`);
for (const name of ["watching", "digging", "memory", "carrying", "searching", "waking", "fixing", "asleep"]) {
  writeFileSync(new URL(`${name}.svg`, OUT), `${scene(name)}\n`);
}
