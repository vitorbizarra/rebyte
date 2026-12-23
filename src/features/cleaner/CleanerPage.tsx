import { ScanLine } from "lucide-react";
import { useEffect, useState } from "react";
import { Page } from "../../components/layout/Page";
import { Mascot } from "../../components/mascot/Mascot";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { ErrorState, Loading } from "../../components/ui/States";
import { StatusTag } from "../../components/ui/StatusTag";
import { Window } from "../../components/ui/Window";
import type { Junk } from "../../hooks/useJunk";
import { formatBytes, formatCount } from "../../lib/format";
import { chosenTotal, type JunkChoice, NOTHING_LEFT_OUT, recoverable } from "../../lib/junk";
import type { JunkReport } from "../../types/system";
import { CATEGORIES } from "./categories";
import { CategoryList } from "./CategoryList";
import { CleanJunkDialog } from "./CleanJunkDialog";

export function CleanerPage({ junk }: { junk: Junk }) {
  const { report, scanning, readBin } = junk;
  useEffect(readBin, [readBin]);
  return (
    <Page
      title="Cleaner"
      mascot={
        <Mascot
          scene={report && !scanning && recoverable(report) === 0 ? "asleep" : "digging"}
          busy={scanning || junk.cleaning !== null}
        />
      }
    >
      <Window title="Files programs leave behind">
        {junk.error && <ErrorState error={junk.error} onRetry={junk.scan} />}
        {scanning ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Loading label="Looking through temporary files and caches" />
            <Button onClick={junk.stop}>Cancel</Button>
          </div>
        ) : report ? (
          <Result junk={junk} report={report} />
        ) : (
          <Start onScan={junk.scan} />
        )}
      </Window>
      <Panel title="Recycle Bin" aside={junk.bin && formatBytes(junk.bin.sizeBytes)}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="min-w-0 flex-1 basis-80 text-muted">
            {junk.bin && `${formatCount(junk.bin.items, "item")}. `}
            What you clean goes here first, so you can restore it. The space is freed when you empty it.
          </p>
          <Button onClick={junk.openBin}>Open Recycle Bin</Button>
        </div>
      </Panel>
    </Page>
  );
}

function Start({ onScan }: { onScan: () => void }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold">Find what you can do without</h2>
        <p className="mt-2 max-w-xl text-muted">
          Scanning only reads names, sizes and dates. You choose what goes, and nothing moves before you confirm.
        </p>
      </div>
      <dl className="max-w-2xl">
        {Object.values(CATEGORIES).map(({ name, about }) => (
          <div key={name} className="grid gap-x-4 border-t border-line py-2 @lg:grid-cols-[11rem_1fr]">
            <dt className="font-medium">{name}</dt>
            <dd className="text-muted">{about}</dd>
          </div>
        ))}
      </dl>
      <Button variant="primary" onClick={onScan}>
        <ScanLine size={16} strokeWidth={1.5} aria-hidden="true" /> Scan
      </Button>
    </div>
  );
}

function Result({ junk, report }: { junk: Junk; report: JunkReport }) {
  const [leftOut, setLeftOut] = useState<JunkChoice>(NOTHING_LEFT_OUT);
  const [asking, setAsking] = useState(false);
  const chosen = chosenTotal(report, leftOut);
  const { cleaned } = junk;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p>
          <span className="block text-xl font-bold">{formatBytes(recoverable(report))}</span>
          <span className="text-muted">found</span>
        </p>
        <Button onClick={junk.scan}>Scan again</Button>
      </div>
      {cleaned && (
        <div role="status" className="space-y-2">
          <p className="flex items-start gap-3">
            <StatusTag status="ok" /> {formatBytes(cleaned.movedBytes)} moved to the Recycle Bin.
          </p>
          {cleaned.failed > 0 && (
            <p className="flex items-start gap-3">
              <StatusTag status="warn" /> {formatCount(cleaned.failed, "item")} stayed: in use, protected, or too
              large for the bin.
            </p>
          )}
        </div>
      )}
      {report.openPrograms.length > 0 && (
        <p className="flex items-start gap-3">
          <StatusTag status="warn" label="SKIPPED" />
          <span>
            {new Intl.ListFormat("en").format(report.openPrograms)}{" "}
            {report.openPrograms.length === 1 ? "is" : "are"} open. Close{" "}
            {report.openPrograms.length === 1 ? "it" : "them"} and scan again to include the cache.
          </span>
        </p>
      )}
      <CategoryList report={report} leftOut={leftOut} onChange={setLeftOut} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p>
          <strong>{formatBytes(chosen.sizeBytes)}</strong>{" "}
          <span className="text-muted">chosen, {formatCount(chosen.files, "file")}</span>
        </p>
        <Button variant="danger" disabled={chosen.files === 0} onClick={() => setAsking(true)}>
          Move to Recycle Bin
        </Button>
      </div>
      {asking && (
        <CleanJunkDialog
          junk={junk}
          report={report}
          leftOut={leftOut}
          onConfirm={() => void junk.clean(leftOut).then(() => setAsking(false))}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
