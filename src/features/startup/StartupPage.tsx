import { useState } from "react";
import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import { StatusTag } from "../../components/ui/StatusTag";
import { useSystem } from "../../hooks/useSystem";
import { ipc, toAppError } from "../../lib/ipc";
import type { AppError, StartupEntry, StartupSource } from "../../types/system";

const SOURCES: Record<StartupSource, string> = {
  userRegistry: "Registry, this user",
  machineRegistry: "Registry, all users",
  machineRegistry32: "Registry, all users (32-bit)",
  userFolder: "Startup folder, this user",
  commonFolder: "Startup folder, all users",
};

export function StartupPage() {
  const { startup } = useSystem();
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const toggle = async (entry: StartupEntry) => {
    setChanging(true);
    setError(null);
    try {
      await ipc.setStartupEnabled(entry, !entry.enabled);
    } catch (e) {
      setError(toAppError(e));
    } finally {
      setChanging(false);
      startup.refresh();
    }
  };

  return (
    <Page
      title="Startup"
      mascot={<Mascot scene="waking" />}
      aside={<Button onClick={startup.refresh}>Refresh</Button>}
    >
      <Panel title="Startup applications" aside={startup.data?.entries.length}>
        <ResourceView resource={startup} loadingLabel="Reading startup entries">
          {({ entries, warnings }) => (
            <>
              {error && (
                <p role="alert" className="mb-3 flex gap-3 select-text">
                  <StatusTag status="error" /> {error.message}
                </p>
              )}
              {warnings.map((warning) => (
                <p key={warning} className="mb-3 flex gap-3 select-text">
                  <StatusTag status="warn" /> {warning}
                </p>
              ))}
              {entries.length === 0 ? (
                <p className="py-2 text-muted">No startup applications were found.</p>
              ) : (
                <table className="w-full table-fixed text-left">
                  <thead className="text-xs text-muted">
                    <tr className="*:pb-2 *:font-normal">
                      <th className="w-20">Status</th>
                      <th>Application</th>
                      <th className="w-60">Source</th>
                      <th className="w-28">
                        <span className="sr-only">Change</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr
                        key={`${entry.source}:${entry.id}`}
                        className="border-t border-line align-top *:py-2 *:pr-4"
                      >
                        <td>
                          <StatusTag
                            status={entry.enabled ? "ok" : "idle"}
                            label={entry.enabled ? "ON" : "OFF"}
                          />
                        </td>
                        <td className="select-text">
                          <div className="truncate font-medium">{entry.name}</div>
                          <div className="truncate text-xs text-muted" title={entry.command}>
                            {entry.command}
                          </div>
                        </td>
                        <td className="text-muted">{SOURCES[entry.source]}</td>
                        <td>
                          {entry.canChange ? (
                            <Button
                              aria-label={`Turn ${entry.enabled ? "off" : "on"} ${entry.name}`}
                              disabled={changing}
                              onClick={() => void toggle(entry)}
                            >
                              Turn {entry.enabled ? "off" : "on"}
                            </Button>
                          ) : (
                            <span className="text-muted">Admin only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </ResourceView>
      </Panel>
      <p className="text-muted">
        Turning an application off only keeps it from opening with Windows. It is the same switch as in Task
        Manager. Entries for all users need administrator rights to change. This list covers the registry and Startup folders, not Microsoft Store apps, services or
        scheduled tasks.
      </p>
    </Page>
  );
}
