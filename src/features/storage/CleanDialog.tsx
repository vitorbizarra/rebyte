import { useEffect, useRef } from "react";
import { Meter } from "../../components/charts/Meter";
import { Button } from "../../components/ui/Button";
import { Loading } from "../../components/ui/States";
import { StatusTag } from "../../components/ui/StatusTag";
import type { Cleaning } from "../../hooks/useExplorer";
import { formatBytes, formatCount, percentOf } from "../../lib/format";
import type { CleanCheck } from "../../types/system";
import { itemLabel } from "./StorageRing";

const LISTED = 5;

interface CleanDialogProps {
  cleaning: Cleaning;
  onConfirm: () => void;
  onStop: () => void;
  onClose: () => void;
}

/** Mounted only while open. The native dialog handles focus trapping and Escape. */
export function CleanDialog({ cleaning, onConfirm, onStop, onClose }: CleanDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { path, step } = cleaning;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="clean-title"
      onCancel={(event) => {
        event.preventDefault();
        // While files are moving, only Stop ends it.
        if (step.name !== "cleaning") onClose();
      }}
      className="m-auto w-[min(34rem,90vw)] border-3 border-double border-line-strong bg-bg p-5 text-ink backdrop:bg-bg/70"
    >
      <h2 id="clean-title" className="text-lg font-bold">
        Clean this folder
      </h2>
      <p className="mt-1 break-all text-muted select-text">{path}</p>
      <div className="my-5 space-y-4">
        {step.name === "checking" && <Loading label="Reading what is in it now" />}
        {step.name === "ready" && <Contents check={step.check} />}
        {step.name === "cleaning" && (
          <p role="status" className="flex flex-wrap items-center gap-3">
            <Meter
              label="Progress"
              percent={step.progress ? percentOf(step.progress.done, step.progress.total) : 0}
              width={40}
            />
            {step.progress
              ? `${step.progress.done.toLocaleString("en")} of ${step.progress.total.toLocaleString("en")}`
              : "Starting"}
          </p>
        )}
        {step.name === "failed" && (
          <p role="alert" className="flex items-start gap-3 select-text">
            <StatusTag status="error" /> {step.error.message}
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {step.name === "cleaning" ? (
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
      </div>
    </dialog>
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
