import { Page } from "../../components/layout/Page";
import { Panel } from "../../components/ui/Panel";
import { NotBuilt, ResourceView } from "../../components/ui/States";
import { useSystem } from "../../hooks/useSystem";
import { DriveTable } from "./DriveTable";

export function StoragePage() {
  const { drives } = useSystem();
  return (
    <Page title="Storage">
      <Panel title="Drives">
        <ResourceView resource={drives} loadingLabel="Reading drives">
          {(data) => <DriveTable drives={data} />}
        </ResourceView>
      </Panel>
      <Panel title="Analyzer">
        <NotBuilt
          title="Finding what fills a drive comes in a later version."
          items={[
            "A ring chart of the folders taking the most space",
            "Click a folder to look inside it",
            "Largest folders and files as a list",
          ]}
        />
      </Panel>
    </Page>
  );
}
