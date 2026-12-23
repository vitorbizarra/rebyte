import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { StatusTag } from "../../components/ui/StatusTag";
import { ipc, toAppError } from "../../lib/ipc";
import type { AppError, ProcessInfo } from "../../types/system";

interface EndProcessDialogProps {
  process: ProcessInfo;
  onClose: () => void;
  onEnded: () => void;
}

export function EndProcessDialog({ process, onClose, onEnded }: EndProcessDialogProps) {
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const end = async () => {
    setEnding(true);
    try {
      await ipc.endProcess(process.pid, process.startedAt);
      onEnded();
    } catch (e) {
      const failure = toAppError(e);
      // It is what was asked for, only sooner.
      if (failure.kind === "gone") onEnded();
      else setError(failure);
    } finally {
      setEnding(false);
    }
  };

  return (
    <Dialog
      title={`End ${process.name}`}
      subject={process.path ?? undefined}
      locked={ending}
      onClose={onClose}
      actions={
        <>
          <Button autoFocus disabled={ending} onClick={onClose}>
            {error ? "Close" : "Cancel"}
          </Button>
          {!error && (
            <Button variant="danger" disabled={ending} onClick={end}>
              {ending ? "Ending" : "End process"}
            </Button>
          )}
        </>
      }
    >
      {error ? (
        <p role="alert" className="flex items-start gap-3 select-text">
          <StatusTag status="error" /> {error.message}
        </p>
      ) : (
        <p>It closes at once, and anything not saved in it is lost. PID {process.pid}.</p>
      )}
    </Dialog>
  );
}
