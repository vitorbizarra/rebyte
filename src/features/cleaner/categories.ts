import type { JunkKind } from "../../types/system";

export const CATEGORIES: Record<JunkKind, { name: string; about: string }> = {
  temporary: { name: "Temporary files", about: "Left by programs and setups, and unused for a week" },
  browserCache: { name: "Browser caches", about: "Copies of web pages. Logins, history and passwords stay" },
  crashReports: { name: "Crash reports", about: "Records of programs that stopped working" },
  graphicsCache: { name: "Graphics caches", about: "Games and apps build them again, and may start slower once" },
};
