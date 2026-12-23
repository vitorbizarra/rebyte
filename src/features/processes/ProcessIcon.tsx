import { AppWindow } from "lucide-react";
import { useEffect, useState } from "react";
import { knownIcon, loadIcon } from "../../lib/icons";
import type { ProcessInfo } from "../../types/system";

/** The icon of the program, or a plain window when Windows does not give one. */
export function ProcessIcon({ process }: { process: ProcessInfo }) {
  const [icon, setIcon] = useState(() => knownIcon(process));

  useEffect(() => {
    let current = true;
    void loadIcon(process).then((loaded) => {
      if (current) setIcon(loaded);
    });
    return () => {
      current = false;
    };
    // Each reading brings a new object for the same process.
  }, [process.path]);

  return icon ? (
    <img src={icon} alt="" className="size-4 shrink-0" />
  ) : (
    <AppWindow size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-muted" />
  );
}
