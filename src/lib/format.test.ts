import { describe, expect, it } from "vitest";
import { baseName, diskLevel, formatBytes, formatCount, formatShare, formatUptime, meterTicks, percentOf } from "./format";

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1536, "1.5 KB"],
    [16 * 1024 ** 3, "16.0 GB"],
    [238 * 1024 ** 3, "238 GB"],
  ])("%d -> %s", (bytes, text) => expect(formatBytes(bytes)).toBe(text));
});

describe("meterTicks", () => {
  const lit = (percent: number) => meterTicks(percent, 10);

  it("only looks empty or full at the true ends", () => {
    expect([0, 0.4, 60, 99.6, 100].map(lit)).toEqual([0, 1, 6, 9, 10]);
  });
  it("clamps out-of-range input", () => {
    expect([-5, 140].map(lit)).toEqual([0, 10]);
  });
});

it("never rounds a share down to nothing", () => {
  expect([0, 1, 10, 1000].map((part) => formatShare(part, 1000))).toEqual(["0%", "<1%", "1%", "100%"]);
});

it("counts in words", () => {
  expect([0, 1, 1204].map((n) => formatCount(n, "file"))).toEqual(["0 files", "1 file", "1,204 files"]);
});

it("shortens paths to their last part", () => {
  expect(["C:\\", "C:\\Users", "C:\\Users\\Ana\\"].map(baseName)).toEqual(["C:\\", "Users", "Ana"]);
});

it("formats uptime at each scale", () => {
  expect([59, 3_700, 200_000].map(formatUptime)).toEqual(["0m", "1h 1m", "2d 7h"]);
});

it("does not divide by zero", () => expect(percentOf(1, 0)).toBe(0));

it("grades disk usage", () => {
  expect([84, 85, 95].map(diskLevel)).toEqual(["normal", "warn", "danger"]);
});
