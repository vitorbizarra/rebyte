import { describe, expect, it } from "vitest";
import { diskLevel, formatBytes, formatUptime, meterCells, percentOf } from "./format";

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1536, "1.5 KB"],
    [16 * 1024 ** 3, "16.0 GB"],
    [238 * 1024 ** 3, "238 GB"],
  ])("%d -> %s", (bytes, text) => expect(formatBytes(bytes)).toBe(text));
});

describe("meterCells", () => {
  const filled = (percent: number) => meterCells(percent, 10).filled.length;

  it("keeps a constant width", () => {
    for (let p = 0; p <= 100; p++) {
      const cells = meterCells(p, 10);
      expect(cells.filled.length + cells.empty.length).toBe(10);
    }
  });
  it("only looks empty or full at the true ends", () => {
    expect([0, 0.4, 60, 99.6, 100].map(filled)).toEqual([0, 1, 6, 9, 10]);
  });
  it("clamps out-of-range input", () => {
    expect([-5, 140].map(filled)).toEqual([0, 10]);
  });
});

it("formats uptime at each scale", () => {
  expect([59, 3_700, 200_000].map(formatUptime)).toEqual(["0m", "1h 1m", "2d 7h"]);
});

it("does not divide by zero", () => expect(percentOf(1, 0)).toBe(0));

it("grades disk usage", () => {
  expect([84, 85, 95].map(diskLevel)).toEqual(["normal", "warn", "danger"]);
});
