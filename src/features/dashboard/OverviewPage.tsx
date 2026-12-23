import { HardDrive, ScanLine } from "lucide-react";
import type { ReactNode } from "react";
import { HistoryChart } from "../../components/charts/HistoryChart";
import { Meter } from "../../components/charts/Meter";
import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import { type Status, StatusTag } from "../../components/ui/StatusTag";
import type { Junk } from "../../hooks/useJunk";
import type { Resource } from "../../hooks/usePolling";
import { useSystem } from "../../hooks/useSystem";
import { formatBytes, formatPercent, formatUptime, memoryLevel, percentOf } from "../../lib/format";
import { recoverable } from "../../lib/junk";
import type { SectionId } from "../../lib/sections";
import { MemoryFigures } from "../memory/MemoryFigures";
import { DriveTable } from "../storage/DriveTable";

interface OverviewPageProps {
  junk: Junk;
  onNavigate: (id: SectionId) => void;
}

export function OverviewPage({ junk, onNavigate }: OverviewPageProps) {
  const { info, resources, drives } = useSystem();
  const uptime = resources.data?.uptimeSeconds;
  const machine = [
    info.data?.hostName,
    info.data?.osVersion,
    uptime != null ? `up ${formatUptime(uptime)}` : null,
  ].filter(Boolean);

  return (
    <Page title="Overview" mascot={<Mascot scene="watching" />} aside={machine.join(" · ")}>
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
        <StatusPanel junk={junk} />
        <Panel title="Quick actions">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                junk.scan();
                onNavigate("cleaner");
              }}
            >
              <ScanLine size={16} strokeWidth={1.5} aria-hidden="true" /> Scan for unnecessary files
            </Button>
            <Button onClick={() => onNavigate("storage")}>
              <HardDrive size={16} strokeWidth={1.5} aria-hidden="true" /> Explore storage
            </Button>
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

function StatusPanel({ junk }: { junk: Junk }) {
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
        <StatusRow status={junk.scanning ? "running" : junk.report ? "ok" : "unavailable"} name="Recoverable">
          {junk.scanning
            ? "Scanning"
            : junk.report
              ? `${formatBytes(recoverable(junk.report))} in unnecessary files`
              : "Unknown until a scan runs"}
        </StatusRow>
        <StatusRow status={junk.scannedAt ? "ok" : "unavailable"} name="Last scan">
          {junk.scannedAt
            ? junk.scannedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "Not since Rebyte opened"}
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
