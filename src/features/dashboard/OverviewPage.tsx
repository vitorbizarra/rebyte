import { FolderSearch, HardDrive, ScanLine } from "lucide-react";
import type { ReactNode } from "react";
import { HistoryChart } from "../../components/charts/HistoryChart";
import { Meter } from "../../components/charts/Meter";
import { Page } from "../../components/layout/Page";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import { type Status, StatusTag } from "../../components/ui/StatusTag";
import type { Resource } from "../../hooks/usePolling";
import { useSystem } from "../../hooks/useSystem";
import { formatPercent, formatUptime, memoryLevel, percentOf } from "../../lib/format";
import type { SectionId } from "../../lib/sections";
import { MemoryFigures } from "../memory/MemoryFigures";
import { DriveTable } from "../storage/DriveTable";

export function OverviewPage({ onNavigate }: { onNavigate: (id: SectionId) => void }) {
  const { info, resources, drives } = useSystem();
  const uptime = resources.data?.uptimeSeconds;
  const machine = [
    info.data?.hostName,
    info.data?.osVersion,
    uptime != null ? `up ${formatUptime(uptime)}` : null,
  ].filter(Boolean);

  return (
    <Page title="Overview" aside={machine.join(" · ")}>
      <div className="grid gap-4 lg:grid-cols-2">
        <CpuPanel />
        <MemoryPanel />
      </div>
      <Panel title="Storage">
        <ResourceView resource={drives} loadingLabel="Reading drives">
          {(data) => <DriveTable drives={data} />}
        </ResourceView>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <StatusPanel />
        <Panel title="Quick actions">
          <div className="flex flex-col items-start gap-2">
            <Button disabled aria-describedby="scan-note">
              <ScanLine size={16} strokeWidth={1.5} aria-hidden="true" /> Start system scan
            </Button>
            <p id="scan-note" className="mb-2 text-xs text-muted">
              Scanning isn't built yet. It arrives with the Cleaner.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => onNavigate("storage")}>
                <HardDrive size={16} strokeWidth={1.5} aria-hidden="true" /> Explore storage
              </Button>
              <Button onClick={() => onNavigate("cleaner")}>
                <FolderSearch size={16} strokeWidth={1.5} aria-hidden="true" /> Open Cleaner
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </Page>
  );
}

function CpuPanel() {
  const { info, resources, history } = useSystem();
  const cores = info.data;
  return (
    <Panel
      title="CPU"
      aside={
        cores &&
        [cores.physicalCores && `${cores.physicalCores} cores`, `${cores.logicalCores} threads`]
          .filter(Boolean)
          .join(" · ")
      }
    >
      <ResourceView resource={resources} loadingLabel="Sampling CPU">
        {({ cpu }) => (
          <div className="space-y-4">
            <div className="flex items-baseline gap-4">
              <span className="text-xl font-bold">
                {cpu.usagePercent === null ? "--" : formatPercent(cpu.usagePercent)}
              </span>
              <span className="truncate text-muted" title={cores?.cpuBrand ?? undefined}>
                {cores?.cpuBrand}
              </span>
            </div>
            <HistoryChart label="CPU usage" points={history.map((s) => ({ at: s.at, value: s.cpu }))} />
            <ul
              aria-label="Usage per thread"
              className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-x-4 text-xs"
            >
              {cpu.perCorePercent.map((usage, index) => (
                <li key={index} className="flex gap-2">
                  <span className="text-muted">{String(index).padStart(2, "0")}</span>
                  <Meter label={`Thread ${index}`} percent={usage} />
                  <span className="w-8 text-right">{formatPercent(usage)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ResourceView>
    </Panel>
  );
}

function MemoryPanel() {
  const { resources, history } = useSystem();
  return (
    <Panel title="Memory">
      <ResourceView resource={resources} loadingLabel="Reading memory">
        {({ memory }) => {
          const percent = percentOf(memory.usedBytes, memory.totalBytes);
          return (
            <div className="space-y-4">
              <div className="flex items-baseline gap-4">
                <span className="text-xl font-bold">{formatPercent(percent)}</span>
                <Meter label="Memory usage" percent={percent} width={40} level={memoryLevel(percent)} />
              </div>
              <HistoryChart
                label="Memory usage"
                points={history.map((s) => ({ at: s.at, value: s.memory }))}
              />
              <MemoryFigures memory={memory} />
            </div>
          );
        }}
      </ResourceView>
    </Panel>
  );
}

function statusOf(resource: Resource<unknown>): Status {
  if (resource.error) return "error";
  return resource.data === null ? "running" : "ok";
}

function StatusPanel() {
  const { resources, drives, startup } = useSystem();
  const entries = startup.data?.entries;
  const incomplete = !!startup.data?.warnings.length;
  return (
    <Panel title="System status">
      <dl className="space-y-1.5">
        <StatusRow status={statusOf(resources)} name="Monitor">
          {resources.error ? "Not responding" : resources.data ? "Sampling CPU and memory" : "Starting"}
        </StatusRow>
        <StatusRow status={statusOf(drives)} name="Drives">
          {drives.data ? `${drives.data.length} detected` : (drives.error?.message ?? "Reading")}
        </StatusRow>
        <StatusRow status={incomplete ? "warn" : statusOf(startup)} name="Startup apps">
          {entries
            ? `${entries.length} detected, ${entries.filter((e) => e.enabled).length} enabled${incomplete ? " (incomplete)" : ""}`
            : (startup.error?.message ?? "Reading")}
        </StatusRow>
        <StatusRow status="unavailable" name="Recoverable">
          Unknown until a scan runs
        </StatusRow>
        <StatusRow status="unavailable" name="Last scan">
          Never
        </StatusRow>
      </dl>
    </Panel>
  );
}

function StatusRow({ status, name, children }: { status: Status; name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.75rem_6.25rem_1fr] gap-2">
      <dt className="col-start-2 row-start-1">{name}</dt>
      <dd className="col-start-1 row-start-1">
        <StatusTag status={status} />
      </dd>
      <dd className="min-w-0 text-muted">{children}</dd>
    </div>
  );
}
