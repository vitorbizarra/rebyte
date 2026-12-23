import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Panel } from "../../components/ui/Panel";
import type { Updater } from "../../hooks/useUpdater";
import { REFRESH_OPTIONS, type Settings } from "../../hooks/useSettings";
import { UpdatesPanel } from "./UpdatesPanel";

interface SettingsPageProps {
  settings: Settings;
  updater: Updater;
  onChange: (patch: Partial<Settings>) => void;
}

export function SettingsPage({ settings, updater, onChange }: SettingsPageProps) {
  return (
    <Page title="Settings" mascot={<Mascot scene="fixing" />}>
      <Panel title="Monitoring">
        <fieldset>
          <legend>Update CPU and memory every</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {REFRESH_OPTIONS.map((ms) => (
              <label
                key={ms}
                className="border border-line-strong px-3 py-1.5 text-muted transition-colors duration-100 hover:text-ink has-checked:border-ink has-checked:bg-ink has-checked:text-bg has-focus-visible:outline has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name="refresh"
                  className="sr-only"
                  checked={settings.refreshMs === ms}
                  onChange={() => onChange({ refreshMs: ms })}
                />
                {ms / 1000} s
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-4 text-muted">
          Longer intervals use less power. Updates pause while the window is minimized.
        </p>
      </Panel>
      <UpdatesPanel
        updater={updater}
        checkOnStart={settings.checkUpdatesOnStart}
        onCheckOnStartChange={(checkUpdatesOnStart) => onChange({ checkUpdatesOnStart })}
      />
    </Page>
  );
}
