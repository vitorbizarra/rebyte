import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

type Listener = (hidden: boolean) => void;

const listeners = new Set<Listener>();
let minimized = false;

/** True while nobody can see the window: minimised, or reported hidden by the page. */
export function isHidden(): boolean {
  return minimized || document.hidden;
}

export function onVisibilityChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  for (const listener of listeners) listener(isHidden());
}

document.addEventListener("visibilitychange", notify);
if (isTauri()) {
  // Sent by `report_minimized` in src-tauri/src/lib.rs.
  listen<boolean>("window-minimized", ({ payload }) => {
    minimized = payload;
    notify();
  }).catch((error: unknown) => console.error("Cannot watch the window state", error));
}
