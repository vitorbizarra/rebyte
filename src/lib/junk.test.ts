import { expect, it } from "vitest";
import type { JunkReport } from "../types/system";
import { chosenIn, chosenTotal, cleanRequest, NOTHING_LEFT_OUT, recoverable, toggled } from "./junk";

const report: JunkReport = {
  openPrograms: [],
  categories: [
    {
      kind: "temporary",
      sizeBytes: 100,
      files: 7,
      // Together less than the category, because small items are not listed.
      items: [
        { id: 3, path: "C:\\a", sizeBytes: 60, files: 2 },
        { id: 0, path: "C:\\b", sizeBytes: 30, files: 1 },
      ],
      unlisted: 4,
    },
    { kind: "crashReports", sizeBytes: 5, files: 1, items: [{ id: 9, path: "C:\\c", sizeBytes: 5, files: 1 }], unlisted: 0 },
  ],
};

it("chooses everything until something is left out", () => {
  expect(chosenTotal(report, NOTHING_LEFT_OUT)).toEqual({ sizeBytes: 105, files: 8 });
  expect(cleanRequest(report, NOTHING_LEFT_OUT)).toEqual({ kinds: ["temporary", "crashReports"], except: [] });
  expect(recoverable(report)).toBe(105);
});

it("leaves out single items but keeps the unlisted ones", () => {
  const leftOut = { ...NOTHING_LEFT_OUT, items: new Set(["C:\\a"]) };
  expect(chosenIn(report.categories[0]!, leftOut)).toEqual({ sizeBytes: 40, files: 5 });
  expect(cleanRequest(report, leftOut).except).toEqual([3]);
});

it("leaves out a whole category", () => {
  const leftOut = { kinds: new Set(["temporary" as const]), items: new Set(["C:\\a"]) };
  expect(chosenTotal(report, leftOut)).toEqual({ sizeBytes: 5, files: 1 });
  expect(cleanRequest(report, leftOut).kinds).toEqual(["crashReports"]);
});

it("toggles without changing the original", () => {
  const before = new Set(["a"]);
  expect([...toggled(before, "b")]).toEqual(["a", "b"]);
  expect([...toggled(before, "a")]).toEqual([]);
  expect([...before]).toEqual(["a"]);
});
