import { expect, it } from "vitest";
import { COLUMNS, drawRaccoon, ROWS, STILL } from "../../lib/raccoon";
import { draw, HEIGHT, type SceneName, WIDTH } from "./scenes";

const SCENES: SceneName[] = ["watching", "digging", "asleep", "memory", "carrying", "searching", "waking", "fixing"];

it.each(SCENES)("keeps %s inside its picture, standing on the ground", (scene) => {
  const frames = draw(scene);
  expect(frames.length).toBeGreaterThan(1);
  for (const picture of frames) {
    const pixels = Object.values(picture)
      .join("")
      .matchAll(/M(-?\d+) (-?\d+)/g);
    const at = [...pixels].map(([, x, y]) => [Number(x), Number(y)] as const);
    expect(at.every(([x, y]) => x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT)).toBe(true);
    expect(at.some(([, y]) => y === HEIGHT - 1)).toBe(true);
  }
});

it("draws the portrait in layers that never overlap", () => {
  for (const seconds of [0, 4.9, 123.4]) {
    const { tail, accent } = drawRaccoon(seconds);
    const layers = [STILL, tail, accent].map((layer) => layer.split("\n"));
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const used = layers.filter((rows) => (rows[row]?.[column] ?? " ") !== " ");
        expect(used.length).toBeLessThanOrEqual(1);
      }
    }
  }
});

it("blinks", () => {
  const eyes = (seconds: number) => drawRaccoon(seconds).accent.split("@").length;
  expect(eyes(4.9)).toBeLessThan(eyes(0));
});
