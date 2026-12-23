import { version } from "../../../package.json";
import { Page } from "../../components/layout/Page";
import { Portrait } from "../../components/mascot/Portrait";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import { useSystem } from "../../hooks/useSystem";
import { BANNER } from "./banner";

export function AboutPage() {
  const { info } = useSystem();
  return (
    <Page title="About">
      <div className="flex flex-wrap items-center justify-between gap-6 py-2">
        <div>
          <pre role="img" aria-label="Rebyte" className="text-xs leading-[0.95rem]">
            {BANNER}
          </pre>
          <p className="mt-5 text-muted">System utilities v{version}</p>
        </div>
        <Portrait />
      </div>
      <Panel title="Privacy">
        <p className="max-w-xl">
          Everything runs on this computer. Rebyte has no account and no telemetry. It
          connects to the internet only to look for updates on GitHub, when you ask it to or turn that
          on in Settings.
        </p>
      </Panel>
      <Panel title="This computer">
        <ResourceView resource={info} loadingLabel="Reading system information">
          {(data) => (
            <Facts
              rows={[
                ["Name", data.hostName],
                ["System", data.osVersion],
                ["Build", data.kernelVersion],
                ["Processor", data.cpuBrand],
                [
                  "Topology",
                  `${data.physicalCores ?? "unknown"} cores, ${data.logicalCores} threads`,
                ],
              ]}
            />
          )}
        </ResourceView>
      </Panel>
      <Panel title="License">
        <p>MIT. JetBrains Mono is included under the SIL Open Font License 1.1.</p>
      </Panel>
    </Page>
  );
}

function Facts({ rows }: { rows: [string, string | null][] }) {
  return (
    <dl className="space-y-1">
      {rows.map(([name, value]) => (
        <div key={name} className="grid grid-cols-[7rem_1fr]">
          <dt className="text-muted">{name}</dt>
          <dd className="select-text">{value ?? "Unavailable"}</dd>
        </div>
      ))}
    </dl>
  );
}
