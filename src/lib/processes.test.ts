import { expect, it } from "vitest";
import type { ProcessInfo } from "../types/system";
import { findProcesses, nextSort, type Sort } from "./processes";

const process = (pid: number, name: string, memoryBytes = 0, path: string | null = null): ProcessInfo => ({
  pid,
  name,
  cpuPercent: 0,
  memoryBytes,
  path,
  parentPid: null,
  startedAt: 0,
  canEnd: true,
});
const LIST = [
  process(30, "chrome.exe", 5, "C:\\Google\\chrome.exe"),
  process(4, "System", 1),
  process(12, "Chrome.exe", 9),
];
const pids = (query: string, sort: Sort) => findProcesses(LIST, query, sort).map((p) => p.pid);

it("finds by name, path and number", () => {
  const byPid: Sort = { key: "pid", descending: false };
  expect(pids("", byPid)).toEqual([4, 12, 30]);
  expect(pids("CHROME", byPid)).toEqual([12, 30]);
  expect(pids("google chrome", byPid)).toEqual([30]);
  expect(pids("12", byPid)).toEqual([12]);
  expect(pids("nothing", byPid)).toEqual([]);
});

it("sorts and keeps ties in a steady order", () => {
  expect(pids("", { key: "memoryBytes", descending: true })).toEqual([12, 30, 4]);
  expect(pids("", { key: "name", descending: false })).toEqual([12, 30, 4]);
  expect(pids("", { key: "cpuPercent", descending: true })).toEqual([4, 12, 30]);
});

it("starts each column from its useful end", () => {
  const byName = nextSort({ key: "memoryBytes", descending: true }, "name");
  expect(byName).toEqual({ key: "name", descending: false });
  expect(nextSort(byName, "name").descending).toBe(true);
  expect(nextSort(byName, "cpuPercent").descending).toBe(true);
});
