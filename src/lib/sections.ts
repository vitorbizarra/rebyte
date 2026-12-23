import {
  Activity,
  Brush,
  Gauge,
  HardDrive,
  Info,
  type LucideIcon,
  MemoryStick,
  Power,
  Settings,
} from "lucide-react";

export type SectionId =
  | "overview"
  | "cleaner"
  | "memory"
  | "storage"
  | "processes"
  | "startup"
  | "settings"
  | "about";

export interface Section {
  id: SectionId;
  label: string;
  group: "Workspace" | "Application";
  icon: LucideIcon;
}

/** Order defines the Ctrl+1…8 shortcuts. */
export const SECTIONS: Section[] = [
  { id: "overview", label: "Overview", group: "Workspace", icon: Gauge },
  { id: "cleaner", label: "Cleaner", group: "Workspace", icon: Brush },
  { id: "memory", label: "Memory", group: "Workspace", icon: MemoryStick },
  { id: "storage", label: "Storage", group: "Workspace", icon: HardDrive },
  { id: "processes", label: "Processes", group: "Workspace", icon: Activity },
  { id: "startup", label: "Startup", group: "Workspace", icon: Power },
  { id: "settings", label: "Settings", group: "Application", icon: Settings },
  { id: "about", label: "About", group: "Application", icon: Info },
];
