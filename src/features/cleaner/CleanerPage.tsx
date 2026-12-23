import { Page } from "../../components/layout/Page";
import { Panel } from "../../components/ui/Panel";
import { NotBuilt } from "../../components/ui/States";

export function CleanerPage() {
  return (
    <Page title="Cleaner">
      <Panel title="Cleanup engine">
        <NotBuilt
          title="The Cleaner is the next version's work. Nothing on this PC has been scanned."
          items={[
            "Scan for unnecessary files, grouped by category",
            "Review files and sizes before choosing what to remove",
            "Delete only after you confirm",
          ]}
        />
      </Panel>
    </Page>
  );
}
