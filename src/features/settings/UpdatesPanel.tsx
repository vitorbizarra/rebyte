import { version } from "../../../package.json";
import { Meter } from "../../components/charts/Meter";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusTag } from "../../components/ui/StatusTag";
import type { Updater } from "../../hooks/useUpdater";
import { formatPercent } from "../../lib/format";

interface UpdatesPanelProps {
  updater: Updater;
  checkOnStart: boolean;
  onCheckOnStartChange: (value: boolean) => void;
}

export function UpdatesPanel({ updater, checkOnStart, onCheckOnStartChange }: UpdatesPanelProps) {
  return (
    <Panel title="Updates" aside={`v${version}`}>
      {updater.supported === false ? (
        <p className="flex flex-wrap items-center gap-3">
          <StatusTag status="unavailable" />
          This build does not update itself. Only published releases do.
        </p>
      ) : (
        <div className="space-y-4">
          <Progress updater={updater} />
          {updater.error && (
            <p role="alert" className="flex flex-wrap items-center gap-3 select-text">
              <StatusTag status="error" /> {updater.error.message}
            </p>
          )}
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={checkOnStart}
              onChange={(event) => onCheckOnStartChange(event.target.checked)}
              className="size-4 accent-accent"
            />
            Check when Rebyte opens
          </label>
          <p className="max-w-xl text-muted">
            Checking connects to GitHub and sends nothing about this computer or its files. Updates
            download and install only when you choose to.
          </p>
        </div>
      )}
    </Panel>
  );
}

function Progress({ updater }: { updater: Updater }) {
  const { supported, phase, update, percent, check, download, install } = updater;
  if (phase === "idle" || phase === "checking" || phase === "current") {
    return (
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={check} disabled={!supported || phase === "checking"}>
          Check for updates
        </Button>
        <span role="status" className="text-muted">
          {phase === "checking" && "Checking"}
          {phase === "current" && "You have the latest version."}
        </span>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="font-medium">Version {update?.version} is available</p>
      {update?.notes && (
        <pre className="max-h-60 max-w-3xl overflow-y-auto border-l border-line pl-4 whitespace-pre-wrap text-muted select-text">
          {update.notes}
        </pre>
      )}
      {phase === "available" && (
        <Button variant="primary" onClick={download}>
          Download update
        </Button>
      )}
      {phase === "downloading" && (
        <p className="flex gap-3">
          <Meter label="Download progress" percent={percent} width={60} /> {formatPercent(percent)}
        </p>
      )}
      {phase === "ready" && (
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" onClick={install}>
            Install and restart
          </Button>
          <span className="text-muted">Downloaded and verified. Rebyte will close and reopen.</span>
        </div>
      )}
      {phase === "installing" && (
        <p role="status" className="text-muted">
          Installing
        </p>
      )}
    </div>
  );
}
