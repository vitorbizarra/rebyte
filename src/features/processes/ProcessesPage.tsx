import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { ResourceView } from "../../components/ui/States";
import { useProcesses } from "../../hooks/useProcesses";
import { formatCount } from "../../lib/format";
import { findProcesses, nextSort, type Sort } from "../../lib/processes";
import type { ProcessInfo } from "../../types/system";
import { EndProcessDialog } from "./EndProcessDialog";
import { ProcessTable } from "./ProcessTable";

interface ProcessesPageProps {
  /** Lives above the pages, so another section can open this one with a search. */
  query: string;
  onQueryChange: (query: string) => void;
}

export function ProcessesPage({ query, onQueryChange }: ProcessesPageProps) {
  const processes = useProcesses();
  const [sort, setSort] = useState<Sort>({ key: "memoryBytes", descending: true });
  const [ending, setEnding] = useState<ProcessInfo | null>(null);
  const shown = useMemo(
    () => findProcesses(processes.data ?? [], query, sort),
    [processes.data, query, sort],
  );

  return (
    <Page title="Processes" mascot={<Mascot scene="searching" />}>
      <Panel title="Running processes" aside={processes.data && formatCount(processes.data.length, "process", "processes")}>
        <ResourceView resource={processes} loadingLabel="Reading processes">
          {(all) => (
            <>
              <div className="mb-4 flex max-w-md gap-2">
                <input
                  type="search"
                  aria-label="Search processes"
                  value={query}
                  onChange={(event) => onQueryChange(event.target.value)}
                  placeholder="Name, path or PID"
                  spellCheck={false}
                  autoComplete="off"
                  className="min-w-0 flex-1 border border-line-strong bg-bg px-3 py-1.5 caret-accent select-text placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <Button aria-label="Clear search" onClick={() => onQueryChange("")}>
                    <X size={16} strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                )}
              </div>
              {shown.length === 0 ? (
                <p className="py-2 text-muted">No process matches this search.</p>
              ) : (
                <ProcessTable
                  processes={shown}
                  all={all}
                  sort={sort}
                  onSort={(key) => setSort((current) => nextSort(current, key))}
                  onEnd={setEnding}
                />
              )}
            </>
          )}
        </ResourceView>
      </Panel>
      {ending && (
        <EndProcessDialog
          process={ending}
          onClose={() => setEnding(null)}
          onEnded={() => {
            setEnding(null);
            processes.refresh();
          }}
        />
      )}
    </Page>
  );
}
