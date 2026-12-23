import { CleanProgressMeter } from "../../components/ui/CleanProgressMeter";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import type { Junk } from "../../hooks/useJunk";
import { formatBytes } from "../../lib/format";
import { chosenIn, chosenTotal, type JunkChoice } from "../../lib/junk";
import type { JunkReport } from "../../types/system";
import { CATEGORIES } from "./categories";

interface CleanJunkDialogProps {
  junk: Junk;
  report: JunkReport;
  leftOut: JunkChoice;
  onConfirm: () => void;
  onClose: () => void;
}

export function CleanJunkDialog({ junk, report, leftOut, onConfirm, onClose }: CleanJunkDialogProps) {
  const { cleaning } = junk;
  return (
    <Dialog
      title="Clean the chosen files"
      locked={cleaning !== null}
      onClose={onClose}
      actions={
        cleaning ? (
          <Button onClick={junk.stop}>Stop</Button>
        ) : (
          <>
            <Button autoFocus onClick={onClose}>
              Cancel
            </Button>
            <Button variant="danger" onClick={onConfirm}>
              Move to Recycle Bin
            </Button>
          </>
        )
      }
    >
      {cleaning ? (
        <CleanProgressMeter progress={cleaning.progress} />
      ) : (
        <>
          <p>
            <strong>{formatBytes(chosenTotal(report, leftOut).sizeBytes)}</strong> goes to the Recycle Bin:
          </p>
          <ul className="bg-surface px-3 py-2">
            {report.categories
              .map((category) => ({ kind: category.kind, ...chosenIn(category, leftOut) }))
              .filter(({ files }) => files > 0)
              .map(({ kind, sizeBytes }) => (
                <li key={kind} className="flex justify-between gap-4 py-0.5">
                  {CATEGORIES[kind].name}
                  <span className="text-muted">{formatBytes(sizeBytes)}</span>
                </li>
              ))}
          </ul>
          <p className="text-muted">
            You can restore them from the bin. The space is freed when you empty it.
          </p>
        </>
      )}
    </Dialog>
  );
}
