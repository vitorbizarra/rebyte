import { Page } from "../../components/layout/Page";
import { Panel } from "../../components/ui/Panel";
import { NotBuilt } from "../../components/ui/States";

export function ProcessesPage() {
  return (
    <Page title="Processes">
      <Panel title="Running processes">
        <NotBuilt
          title="The process list comes in a later version."
          items={[
            "Name, PID, CPU and memory for each process",
            "Search, sorting and details",
            "End a process only after you confirm",
          ]}
        />
      </Panel>
    </Page>
  );
}
