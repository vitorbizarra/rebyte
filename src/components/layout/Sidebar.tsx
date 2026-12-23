import { version } from "../../../package.json";
import { useSystem } from "../../hooks/useSystem";
import { formatPercent, memoryLevel, percentOf } from "../../lib/format";
import { SECTIONS, type SectionId } from "../../lib/sections";
import { Meter } from "../charts/Meter";
import { Mark } from "../ui/Mark";

interface SidebarProps {
  current: SectionId;
  /** Set when a newer version was found. */
  newVersion: string | null;
  onNavigate: (id: SectionId) => void;
  onOpenPalette: () => void;
}

export function Sidebar({ current, newVersion, onNavigate, onOpenPalette }: SidebarProps) {
  return (
    <aside className="flex w-56 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface">
      <div className="flex items-center gap-3 px-4 pt-5 pb-4">
        <Mark size={24} />
        <span className="text-base font-bold">rebyte</span>
        <span className="ml-auto text-xs text-muted">v{version}</span>
      </div>

      <nav aria-label="Main" className="flex-1 px-2">
        {(["Workspace", "Application"] as const).map((group) => (
          <div key={group} className="border-t border-line py-3">
            <h2 className="px-2 pb-1.5 text-xs text-muted">{group}</h2>
            <ul>
              {SECTIONS.map(
                ({ id, label, icon: Icon, group: owner }, index) =>
                  owner === group && (
                    <li key={id}>
                      <button
                        type="button"
                        aria-current={id === current ? "page" : undefined}
                        aria-keyshortcuts={`Control+${index + 1}`}
                        title={`${label} (Ctrl+${index + 1})`}
                        onClick={() => onNavigate(id)}
                        className="group flex w-full items-center gap-3 rounded-sm px-2 py-1.5 text-muted transition-colors duration-100 hover:text-ink focus-visible:-outline-offset-1 aria-[current]:bg-elevated aria-[current]:text-ink"
                      >
                        <Icon
                          size={16}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="group-aria-[current]:text-accent"
                        />
                        {label}
                      </button>
                    </li>
                  ),
              )}
            </ul>
          </div>
        ))}
      </nav>

      {newVersion && (
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="border-t border-line px-4 py-3 text-left text-accent transition-colors duration-100 hover:bg-elevated focus-visible:-outline-offset-1"
        >
          v{newVersion} available
        </button>
      )}
      <LiveReadout />
      <button
        type="button"
        onClick={onOpenPalette}
        className="flex items-center justify-between border-t border-line px-4 py-3 text-muted transition-colors duration-100 hover:text-ink focus-visible:-outline-offset-1"
      >
        Commands <kbd className="text-xs">Ctrl+K</kbd>
      </button>
    </aside>
  );
}

function LiveReadout() {
  const { data } = useSystem().resources;
  const memory = data && percentOf(data.memory.usedBytes, data.memory.totalBytes);
  const rows = [
    { label: "CPU", value: data?.cpu.usagePercent ?? null, level: "normal" as const },
    { label: "MEM", value: memory, level: memoryLevel(memory ?? 0) },
  ];
  return (
    <dl className="space-y-0.5 border-t border-line px-4 py-3 text-xs">
      {rows.map(({ label, value, level }) => (
        <div key={label} className="flex items-center justify-between">
          <dt className="text-muted">{label}</dt>
          <dd className="flex gap-2">
            <Meter label={label} percent={value ?? 0} level={level} />
            <span className="w-8 text-right">{value === null ? "--" : formatPercent(value)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
