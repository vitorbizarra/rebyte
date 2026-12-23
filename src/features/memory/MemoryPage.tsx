import { HistoryChart } from "../../components/charts/HistoryChart";
import { Meter } from "../../components/charts/Meter";
import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import { useSystem } from "../../hooks/useSystem";
import { formatPercent, memoryLevel, percentOf } from "../../lib/format";
import type { ProcessInfo } from "../../types/system";
import { MemoryFigures } from "./MemoryFigures";
import { TopProcesses } from "./TopProcesses";

export function MemoryPage({ onOpenProcess }: { onOpenProcess: (process: ProcessInfo) => void }) {
  const { resources, history } = useSystem();
  return (
    <Page title="Memory" mascot={<Mascot scene="memory" />}>
      <Panel title="Physical memory">
        <ResourceView resource={resources} loadingLabel="Reading memory">
          {({ memory }) => {
            const percent = percentOf(memory.usedBytes, memory.totalBytes);
            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <span className="text-xl font-bold">{formatPercent(percent)}</span>
                  <Meter label="Memory usage" percent={percent} width={80} level={memoryLevel(percent)} />
                </div>
                <MemoryFigures memory={memory} />
                <HistoryChart
                  label="Memory usage"
                  heightClass="h-44"
                  points={history.map((s) => ({ at: s.at, value: s.memory }))}
                />
              </div>
            );
          }}
        </ResourceView>
      </Panel>
      <Panel title="Top processes">
        <TopProcesses totalBytes={resources.data?.memory.totalBytes ?? 0} onOpen={onOpenProcess} />
      </Panel>
    </Page>
  );
}
