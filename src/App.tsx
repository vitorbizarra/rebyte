import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type Command, CommandPalette } from "./components/layout/CommandPalette";
import { Sidebar } from "./components/layout/Sidebar";
import { AboutPage } from "./features/about/AboutPage";
import { CleanerPage } from "./features/cleaner/CleanerPage";
import { OverviewPage } from "./features/dashboard/OverviewPage";
import { MemoryPage } from "./features/memory/MemoryPage";
import { ProcessesPage } from "./features/processes/ProcessesPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { StartupPage } from "./features/startup/StartupPage";
import { StoragePage } from "./features/storage/StoragePage";
import { useExplorer } from "./hooks/useExplorer";
import { useJunk } from "./hooks/useJunk";
import { useSettings } from "./hooks/useSettings";
import { SystemProvider, useSystem } from "./hooks/useSystem";
import { useUpdater } from "./hooks/useUpdater";
import { SECTIONS, type SectionId } from "./lib/sections";

export function App() {
  const { settings, update } = useSettings();
  const updater = useUpdater(settings.checkUpdatesOnStart);
  return (
    <SystemProvider refreshMs={settings.refreshMs}>
      <Shell
        newVersion={updater.update?.version ?? null}
        renderSettings={() => (
          <SettingsPage settings={settings} updater={updater} onChange={update} />
        )}
      />
    </SystemProvider>
  );
}

interface ShellProps {
  newVersion: string | null;
  renderSettings: () => ReactNode;
}

function Shell({ newVersion, renderSettings }: ShellProps) {
  const [section, setSection] = useState<SectionId>("overview");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { refreshAll } = useSystem();
  const explorer = useExplorer();
  const junk = useJunk();
  const [processQuery, setProcessQuery] = useState("");
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [section]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      const target = SECTIONS[Number(event.key) - 1];
      if (target) {
        event.preventDefault();
        setPaletteOpen(false);
        setSection(target.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const commands = useMemo<Command[]>(
    () => [
      ...SECTIONS.map(({ id, label }, index) => ({
        id,
        label: `Go to ${label}`,
        hint: `Ctrl+${index + 1}`,
        run: () => setSection(id),
      })),
      { id: "refresh", label: "Refresh all readings", run: refreshAll },
    ],
    [refreshAll],
  );

  const pages: Record<SectionId, () => ReactNode> = {
    overview: () => <OverviewPage junk={junk} onNavigate={setSection} />,
    cleaner: () => <CleanerPage junk={junk} />,
    memory: () => (
      <MemoryPage
        onOpenProcess={(process) => {
          setProcessQuery(String(process.pid));
          setSection("processes");
        }}
      />
    ),
    storage: () => <StoragePage explorer={explorer} />,
    processes: () => <ProcessesPage query={processQuery} onQueryChange={setProcessQuery} />,
    startup: () => <StartupPage />,
    settings: renderSettings,
    about: () => <AboutPage />,
  };

  return (
    <div className="flex h-full">
      <Sidebar
        current={section}
        newVersion={newVersion}
        onNavigate={setSection}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto">
        {pages[section]()}
      </main>
      {paletteOpen && <CommandPalette commands={commands} onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
