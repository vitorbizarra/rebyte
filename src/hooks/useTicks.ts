import { useEffect, useState } from "react";
import { isHidden, onVisibilityChange } from "../lib/visibility";

/**
 * Counts up for animations. Stands still while nobody can see the window, and for
 * people who turned animations off in Windows.
 */
export function useTicks(everyMs: number): number {
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    const update = () => {
      window.clearInterval(timer);
      if (!isHidden() && !still.matches) timer = window.setInterval(() => setTicks((n) => n + 1), everyMs);
    };
    update();
    still.addEventListener("change", update);
    const stopWatching = onVisibilityChange(update);
    return () => {
      window.clearInterval(timer);
      still.removeEventListener("change", update);
      stopWatching();
    };
  }, [everyMs]);
  return ticks;
}
