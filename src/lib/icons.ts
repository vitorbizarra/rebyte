import type { ProcessInfo } from "../types/system";
import { ipc } from "./ipc";

/** Pixels per side, as in `icons.rs`. */
const SIDE = 32;

/** By program, so its many processes share one icon. */
const icons = new Map<string, string>();
const loading = new Map<string, Promise<string | null>>();
let last: Promise<unknown> = Promise.resolve();

export function knownIcon({ path }: ProcessInfo): string | null {
  return (path && icons.get(path)) || null;
}

/** An image address, or null without an icon. Reads one at a time, to stay light. */
export function loadIcon(process: ProcessInfo): Promise<string | null> {
  const { path } = process;
  if (!path) return Promise.resolve(null);
  const current = loading.get(path);
  if (current) return current;
  const next = last.then(async () => {
    try {
      const icon = toImage(await ipc.getProcessIcon(process.pid, process.startedAt));
      icons.set(path, icon);
      return icon;
    } catch {
      // It may have ended. Another process of the same program can try again.
      loading.delete(path);
      return null;
    }
  });
  loading.set(path, next);
  last = next;
  return next;
}

function toImage(pixels: ArrayBuffer): string {
  const canvas = document.createElement("canvas");
  canvas.width = SIDE;
  canvas.height = SIDE;
  canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(pixels), SIDE), 0, 0);
  return canvas.toDataURL();
}
