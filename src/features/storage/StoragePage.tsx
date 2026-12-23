import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import type { Explorer } from "../../hooks/useExplorer";
import { useSystem } from "../../hooks/useSystem";
import { DriveTable } from "./DriveTable";
import { ExplorerWindow } from "./ExplorerWindow";

export function StoragePage({ explorer }: { explorer: Explorer }) {
  const { drives } = useSystem();
  return (
    <Page
      title="Storage"
      mascot={<Mascot scene="carrying" busy={explorer.scanning !== null} />}
    >
      <ExplorerWindow explorer={explorer} />
      <Panel title="Drives">
        <ResourceView resource={drives} loadingLabel="Reading drives">
          {(data) => <DriveTable drives={data} />}
        </ResourceView>
      </Panel>
    </Page>
  );
}
