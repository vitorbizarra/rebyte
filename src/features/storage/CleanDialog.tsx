import { Meter } from "../../components/charts/Meter";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Loading } from "../../components/ui/States";
import { StatusTag } from "../../components/ui/StatusTag";
import type { Cleaning } from "../../hooks/useExplorer";
import { formatBytes, formatCount, percentOf } from "../../lib/format";
import type { CleanCheck, CleanProgress } from "../../types/system";
import { itemLabel } from "./StorageRing";

const LISTED = 5;

interface CleanDialogProps {
  cleaning: Cleaning;
  onConfirm: () => void;
  onStop: () => void;
  onClose: () => void;
}

export function CleanDialog({ cleaning, onConfirm, onStop, onClose }: CleanDialogProps) {
  const { path, step } = cleaning;
  const running = step.name === "cleaning";
  return (
    <Dialog
      title="Clean this folder"
      subject={path}
      locked={running}
      onClose={onClose}
      actions={
        <>
          {running ? (
            <Button onClick={onStop}>Stop</Button>
          ) : (
            <Button autoFocus onClick={onClose}>
              {step.name === "failed" ? "Close" : "Cancel"}
            </Button>
          )}
          {(step.name === "checking" || step.name === "ready") && (
            <Button
              variant="danger"
              disabled={step.name === "checking" || step.check.items === 0}
              onClick={onConfirm}
            >
              Move to Recycle Bin
            </Button>
          )}
        </>
      }
    >
      {step.name === "checking" && <Loading label="Reading what is in it now" />}
      {step.name === "ready" && <Contents check={step.check} />}
      {running && <CleanProgressMeter progress={step.progress} />}
      {step.name === "failed" && (
        <p role="alert" className="flex items-start gap-3 select-text">
          <StatusTag status="error" /> {step.error.message}
        </p>
      )}
    </Dialog>
  );
}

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

function Contents({ check: { folder, items, synced } }: { check: CleanCheck }) {
  if (items === 0) return <p>There is nothing to clean here.</p>;
  const listed = folder.items.filter((item) => item.kind !== "other").slice(0, LISTED);
  const more = items - listed.length;
  return (
    <>
      <p>
        Everything inside goes to the Recycle Bin:{" "}
        <strong>
          {formatCount(items, "item")}, {formatBytes(folder.sizeBytes)}
        </strong>
        . The folder itself stays.
      </p>
      <ul className="bg-surface px-3 py-2">
        {listed.map((item) => (
          <li key={`${item.kind}:${item.name}`} className="flex justify-between gap-4 py-0.5">
            <span className="truncate">
              {itemLabel(item)}
              {item.kind === "folder" && <span className="text-muted">\</span>}
            </span>
            <span className="whitespace-nowrap text-muted">{formatBytes(item.sizeBytes)}</span>
          </li>
        ))}
        {more > 0 && <li className="py-0.5 text-muted">and {more.toLocaleString("en")} more</li>}
      </ul>
      {synced && (
        <p className="flex items-start gap-3">
          <StatusTag status="warn" />
          This folder is in OneDrive, so its files also disappear from the cloud and your other devices.
        </p>
      )}
      <p className="text-muted">
        You can restore them from the bin. The space is freed when you empty it.
      </p>
    </>
  );
}
