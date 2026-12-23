import { SquareTerminal, Trash2 } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { StatusTag } from "../../components/ui/StatusTag";
import { Window } from "../../components/ui/Window";
import type { Explorer } from "../../hooks/useExplorer";
import { useSystem } from "../../hooks/useSystem";
import { baseName, formatBytes, formatCount } from "../../lib/format";
import { CleanDialog } from "./CleanDialog";
import { ItemTable } from "./ItemTable";
import { IdleRing, StorageRing } from "./StorageRing";

const COLUMNS = "grid items-center gap-x-8 gap-y-6 @3xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]";

export function ExplorerWindow({ explorer }: { explorer: Explorer }) {
  const { scanning, folder, error } = explorer;
  // Asked for a new scan while a result is open.
  const [choosing, setChoosing] = useState(false);

  const scan = (path: string) => {
    setChoosing(false);
    explorer.scan(path);
  };

  return (
    <Window title={scanning ?? (choosing ? null : folder?.path) ?? "Folder explorer"}>
      {error && (
        <p role="alert" className="mb-4 flex flex-wrap items-center gap-3 select-text">
          <StatusTag status="error" /> {error.message}
        </p>
      )}
      {scanning !== null ? (
        <Scanning explorer={explorer} />
      ) : folder && !choosing ? (
        <Result
          folder={folder}
          explorer={explorer}
          onRescan={() => scan(folder.ancestors[0]?.name ?? folder.path)}
          onChoose={() => setChoosing(true)}
        />
      ) : (
        <Picker onScan={scan} onBack={folder ? () => setChoosing(false) : undefined} />
      )}
      {explorer.cleaning && (
        <CleanDialog
          cleaning={explorer.cleaning}
          onConfirm={explorer.confirmClean}
          onStop={explorer.cancel}
          onClose={explorer.closeClean}
        />
      )}
    </Window>
  );
}

function Picker({ onScan, onBack }: { onScan: (path: string) => void; onBack?: () => void }) {
  const drives = useSystem().drives.data ?? [];
  const [path, setPath] = useState("");
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (path.trim()) onScan(path);
  };
  return (
    <div className={COLUMNS}>
      <IdleRing>
        <span className="text-xs text-muted">Nothing open</span>
      </IdleRing>
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-bold">See what fills a drive</h2>
          <p className="mt-2 max-w-md text-muted">
            Each ring is one folder level, and a longer arc takes more space. Scanning only reads names
            and sizes.
          </p>
        </div>
        <ul className="space-y-2">
          {drives.map((drive) => (
            <li key={drive.mountPoint}>
              <Button className="w-full max-w-md" onClick={() => onScan(drive.mountPoint)}>
                <span className="font-medium">Scan {drive.mountPoint}</span>
                <span className="truncate text-muted">{drive.label}</span>
                <span className="ml-auto whitespace-nowrap text-muted">
                  {formatBytes(drive.usedBytes)} used
                </span>
              </Button>
            </li>
          ))}
        </ul>
        <form onSubmit={onSubmit} className="max-w-md">
          <label htmlFor="scan-path" className="text-xs text-muted">
            Or a single folder
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="scan-path"
              value={path}
              onChange={(event) => setPath(event.target.value)}
              placeholder="C:\Users"
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 border border-line-strong bg-bg px-3 py-1.5 caret-accent select-text placeholder:text-muted"
            />
            <Button type="submit" disabled={!path.trim()}>
              Scan
            </Button>
          </div>
        </form>
        {onBack && <Button onClick={onBack}>Back to the last scan</Button>}
      </div>
    </div>
  );
}

function Scanning({ explorer }: { explorer: Explorer }) {
  const { scanning, progress, cancel } = explorer;
  const drive = useSystem().drives.data?.find((d) => d.mountPoint === scanning);
  const facts = [
    ["Files", progress?.files.toLocaleString("en") ?? "--"],
    ["Folders", progress?.folders.toLocaleString("en") ?? "--"],
    ...(drive ? [["In use on this drive", formatBytes(drive.usedBytes)]] : []),
  ];
  return (
    <div className={COLUMNS}>
      <IdleRing spinning>
        <span className="text-xs text-muted">Found so far</span>
        <span className="text-lg font-bold">{formatBytes(progress?.bytes ?? 0)}</span>
      </IdleRing>
      <div className="space-y-6">
        <p role="status" className="text-lg font-bold break-words">
          Scanning {scanning}
        </p>
        <dl className="max-w-md space-y-1">
          {facts.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-4 border-b border-line pb-1">
              <dt className="text-muted">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="truncate text-xs text-muted">{progress?.path ?? "Finishing"}</p>
        <Button onClick={cancel}>Cancel</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  folder: NonNullable<Explorer["folder"]>;
  explorer: Explorer;
  onRescan: () => void;
  onChoose: () => void;
}

function Result({ folder, explorer, onRescan, onChoose }: ResultProps) {
  const { unreadableFolders, cleaned } = explorer;
  const [active, setActive] = useState<string | null>(null);
  const currentRef = useRef<HTMLSpanElement>(null);
  const parent = folder.ancestors.at(-2);

  const open = (id: number) => {
    setActive(null);
    explorer.open(id);
  };
  useEffect(() => {
    // The row or button that opened this folder is gone, and the focus with it.
    if (document.activeElement === document.body) currentRef.current?.focus({ preventScroll: true });
  }, [folder.id]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Backspace" || !parent) return;
    event.preventDefault();
    open(parent.id);
  };

  return (
    <div onKeyDown={onKeyDown} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <nav aria-label="Folder path" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-x-2">
            {folder.ancestors.map((crumb) => (
              <li key={crumb.id} title={crumb.name} className="flex max-w-60 min-w-0 items-center gap-2">
                {crumb.id === folder.id ? (
                  <span
                    ref={currentRef}
                    tabIndex={-1}
                    aria-current="location"
                    className="truncate bg-elevated px-1.5 font-medium outline-none"
                  >
                    {baseName(crumb.name)}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => open(crumb.id)}
                      className="truncate text-muted hover:text-ink"
                    >
                      {baseName(crumb.name)}
                    </button>
                    <span aria-hidden="true" className="text-muted">
                      &gt;
                    </span>
                  </>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex gap-2">
          <Button onClick={onRescan}>Scan again</Button>
          <Button onClick={onChoose}>New scan</Button>
        </div>
      </div>
      <div className={COLUMNS}>
        <StorageRing folder={folder} active={active} onActive={setActive} onOpen={open} />
        <div className="min-w-0 self-start">
          <p className="mb-4 text-muted">
            {formatCount(folder.files, "file")} in {formatCount(folder.folders, "folder")}
          </p>
          <div className="mb-5 flex flex-wrap gap-2">
            <Button onClick={() => explorer.openTerminal(folder.id)}>
              <SquareTerminal size={16} strokeWidth={1.5} aria-hidden="true" /> Open terminal here
            </Button>
            <Button onClick={explorer.askToClean}>
              <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" /> Clean folder
            </Button>
          </div>
          {cleaned && <CleanResult {...cleaned} />}
          <ItemTable folder={folder} active={active} onActive={setActive} onOpen={open} />
        </div>
      </div>
      {unreadableFolders > 0 && (
        <p className="flex flex-wrap items-center gap-3 text-muted">
          <StatusTag status="warn" />
          {formatCount(unreadableFolders, "folder")} could not be read without administrator rights, so
          the totals leave them out.
        </p>
      )}
    </div>
  );
}

function CleanResult({ moved, failed }: { moved: number; failed: number }) {
  return (
    <div role="status" className="mb-5 space-y-2">
      <p className="flex items-start gap-3">
        <StatusTag status="ok" /> {formatCount(moved, "item")} moved to the Recycle Bin.
      </p>
      {failed > 0 && (
        <p className="flex items-start gap-3">
          <StatusTag status="warn" /> {formatCount(failed, "item")} stayed: in use, protected, or too large for the
          bin.
        </p>
      )}
    </div>
  );
}
