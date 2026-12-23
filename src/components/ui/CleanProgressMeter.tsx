import { percentOf } from "../../lib/format";
import type { CleanProgress } from "../../types/system";
import { Meter } from "../charts/Meter";

export function CleanProgressMeter({ progress }: { progress: CleanProgress | null }) {
  return (
    <p role="status" className="flex flex-wrap items-center gap-3">
      <Meter label="Progress" percent={progress ? percentOf(progress.done, progress.total) : 0} width={40} />
      {progress
        ? `${progress.done.toLocaleString("en")} of ${progress.total.toLocaleString("en")}`
        : "Starting"}
    </p>
  );
}
