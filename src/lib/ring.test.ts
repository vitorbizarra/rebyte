import { describe, expect, it } from "vitest";
import type { StorageItem } from "../types/system";
import { layoutRing, sectorPath, stepArc, tickPath } from "./ring";

const item = (name: string, sizeBytes: number, children: StorageItem[] = []): StorageItem => ({
  id: 1,
  kind: "folder",
  name,
  sizeBytes,
  count: 1,
  unreadable: false,
  children,
});
const ticks = (path: string) => path.split("M").length - 1;

describe("layoutRing", () => {
  it("gives each item its share of the circle, inside its parent", () => {
    const arcs = layoutRing([item("a", 750, [item("a1", 500), item("a2", 250)]), item("b", 250)]);
    expect(arcs.map(({ key, level, start, end }) => [key, level, start, end])).toEqual([
      ["folder:a", 0, 0, 0.75],
      ["folder:a/folder:a1", 1, 0, 0.5],
      ["folder:a/folder:a2", 1, 0.5, 0.75],
      ["folder:b", 0, 0.75, 1],
    ]);
  });

  it("groups slivers and keeps their size", () => {
    const small = Array.from({ length: 50 }, (_, i) => item(`s${i}`, 2));
    const arcs = layoutRing([item("a", 900), ...small]);
    expect(arcs).toHaveLength(2);
    expect(arcs[1]?.item).toMatchObject({ kind: "other", count: 50, sizeBytes: 100 });
    expect(arcs[1]?.end).toBeCloseTo(1);
  });

  it("draws nothing for an empty folder", () => {
    expect(layoutRing([])).toEqual([]);
    expect(layoutRing([item("a", 0)])).toEqual([]);
  });
});

it("moves between arcs with the arrow keys", () => {
  const arcs = layoutRing([item("a", 600, [item("a1", 600)]), item("b", 400)]);
  const [a, a1, b] = arcs;
  expect(stepArc(arcs, undefined, "next")).toBe(a);
  expect(stepArc(arcs, a, "next")).toBe(b);
  expect(stepArc(arcs, b, "next")).toBe(a);
  expect(stepArc(arcs, a, "out")).toBe(a1);
  expect(stepArc(arcs, a1, "in")).toBe(a);
  expect(stepArc(arcs, b, "out")).toBe(b);
});

it("shares ticks between neighbours without overlap", () => {
  const full = ticks(tickPath({ level: 0, start: 0, end: 1 }));
  const halves = [
    tickPath({ level: 0, start: 0, end: 0.5 }),
    tickPath({ level: 0, start: 0.5, end: 1 }),
  ].map(ticks);
  // One tick per arc is given up as the gap.
  expect(halves[0]! + halves[1]!).toBe(full - 2);
});

it("draws a full circle as a real arc", () => {
  const [from, to] = sectorPath({ level: 0, start: 0, end: 1 }).match(/[\d.]+ [\d.]+(?=[AL])/g)!;
  expect(from).not.toBe(to);
});
