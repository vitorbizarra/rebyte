import { HistoryChart } from "../../components/charts/HistoryChart";
import { Meter } from "../../components/charts/Meter";
import { Page } from "../../components/layout/Page";
import { Panel } from "../../components/ui/Panel";
import { NotBuilt, ResourceView } from "../../components/ui/States";
import { useSystem } from "../../hooks/useSystem";
import { formatPercent, memoryLevel, percentOf } from "../../lib/format";
import { MemoryFigures } from "./MemoryFigures";

export function MemoryPage() {
  const { resources, history } = useSystem();
  return (
    <Page title="Memory">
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
        <NotBuilt
          title="Per-process memory comes in a later version."
          items={["Processes using the most memory", "Shortcut to process details"]}
        />
      </Panel>
    </Page>
  );
}
