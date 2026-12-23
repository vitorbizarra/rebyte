import { useCallback, useState } from "react";

export const REFRESH_OPTIONS = [1_000, 2_000, 5_000, 10_000] as const;

export interface Settings {
  refreshMs: number;
  checkUpdatesOnStart: boolean;
}

const KEY = "rebyte.settings";
const DEFAULTS: Settings = {
  refreshMs: 2_000,
  // Off: Rebyte stays offline unless asked otherwise.
  checkUpdatesOnStart: false,
};

function read(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    const refreshMs = REFRESH_OPTIONS.find((ms) => ms === stored.refreshMs);
    return {
      refreshMs: refreshMs ?? DEFAULTS.refreshMs,
      checkUpdatesOnStart: stored.checkUpdatesOnStart === true,
    };
  } catch {
    return DEFAULTS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(read);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  return { settings, update };
}
