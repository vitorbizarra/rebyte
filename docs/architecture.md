# Architecture

## Layers

```text
React feature  ->  src/lib/ipc.ts  ->  commands/  ->  services/  ->  Windows
     UI              typed invoke       thin glue      OS logic
```

- `services/` knows nothing about Tauri and is tested directly.
- `commands/` moves blocking work to a worker thread and delegates.
- `models/` is mirrored by hand in `src/types/system.ts`. Change both together.
- `errors/` serialises every failure as `{ kind, message }`.

## Communication

Monitoring is request and response. The UI asks for a snapshot, waits for the
answer, then schedules the next request. While the window is hidden or minimised
no requests are made, so there is no idle background work. WebView2 does not
report minimising to the page, so the backend sends a `window-minimized` event.

| Command | Returns | Called |
|---|---|---|
| `get_system_info` | Host, OS, CPU model | Once |
| `get_resource_snapshot` | CPU, memory, uptime | Every 1, 2, 5 or 10 s |
| `list_drives` | Drives and capacity | Every 30 s |
| `list_startup_entries` | Entries and warnings | Once, and on refresh |
| `set_startup_enabled` | Nothing | On the button in Startup |
| `scan_folder` | The scanned folder, with progress through a channel | When the user starts a scan |
| `cancel_scan` | Nothing | On Cancel, or Stop while cleaning |
| `get_folder` | One folder of the last scan, three levels deep | On opening a folder |
| `open_terminal` | Nothing | On the button in Storage |
| `check_clean` | What cleaning would move, read again from disk | Before asking to confirm |
| `clean_folder` | How many items moved or stayed, with progress through a channel | On confirming |
| `scan_junk` | Unnecessary files by category | When the user starts a scan |
| `clean_junk` | How much moved or stayed, and what is left | On confirming |
| `stop_junk` | Nothing | On Cancel or Stop |
| `get_recycle_bin` | Items and size | On opening the Cleaner, and after cleaning |
| `open_recycle_bin` | Nothing | On the button in the Cleaner |
| `list_processes` | Running processes with CPU and memory | Every 1, 2, 5 or 10 s, only while Processes or Memory is open |
| `get_process_icon` | Raw pixels of the icon of its program | Once per program, when Processes first shows it |
| `end_process` | Nothing | On confirming |

CPU load is the difference between two samples, so the first response has a null
`usagePercent`, as does the first one after a pause of more than 15 seconds.

Long operations report progress through a `tauri::ipc::Channel` passed to the command.

## Storage scan

`services/analyzer.rs` lists folders on up to eight threads and keeps the tree of the
last finished scan in memory. Files are stored by name only when they are at least 1 MB
or among the ten largest in their folder; the rest are counted. The scan only reads
names and sizes. It does not follow junctions or symbolic links, and counts files that
exist only in the cloud as zero.

Sizes are file lengths. A file with several hard links, common in `C:\Windows\WinSxS`,
counts once per link, and a compressed file counts at full size.

`src/lib/ring.ts` turns a folder into arcs and is tested without a browser.

## Updates

`updater.rs` wraps Tauri's updater plugin and is the only code that uses the network.
Checking, downloading and installing are separate commands, each started by the user.
The check at launch is off by default. Packages must be signed with the project's key,
and the signature covers the version, so an altered `latest.json` cannot roll an
installation back.

## Backend decision: Rust

| Criterion | Assessment |
|---|---|
| Performance, memory | Native code without a garbage collector. Suits large file scans and a monitor that should barely register itself |
| Windows integration | `sysinfo`, `winreg` and Microsoft's `windows` crate cover the planned features |
| Tauri 2 | Tauri's own core is Rust, so commands are plain functions |
| Libraries | The crates used here are mature and maintained |
| Complexity | Slower builds and a steeper learning curve than C# or Go |
| Reliability | Typed errors and memory safety matter for code that will delete files and end processes |

C# has more convenient access to WMI and COM. Under Tauri it would have to run as
a separate sidecar process with its own protocol and packaging, which costs more
than that convenience saves. The same applies to Go.

Tauri 3 is in alpha, so the project stays on 2.x.

## Dependencies

| Dependency | Purpose |
|---|---|
| `tauri` | Window, IPC, packaging |
| `tauri-plugin-updater` | Signed updates from GitHub Releases |
| `sysinfo` | CPU, memory and drives. Only the `system` and `disk` features are enabled |
| `winreg` | Startup entries |
| `windows`, `windows-core` | Recycle Bin and program icons. The same versions Tauri uses |
| `serde`, `thiserror` | Serialisation, error types |
| `react`, `vite`, `tailwindcss`, `lucide-react` | UI, build, styling, icons |
| `vitest` | Unit tests |

Navigation, state and charts are small enough not to need libraries.

## Safety

- `unsafe` code is denied by lint, except in `services/recycle.rs`, `icons.rs` and
  `com.rs`, which call the Windows shell.
- Files are only ever moved to the Recycle Bin. Windows deletes for good what the bin
  cannot take, so `recycle.rs` stops those deletions and the item stays.
- `services/cleaner.rs` refuses whole drives, Windows, installed programs, user folders as
  a whole and network folders. It checks real paths, so links and short names do not get
  around it. It leaves links in the folder alone.
- `services/junk.rs` looks only in a fixed list of folders in the user's profile. Temporary
  files count once nothing in them was created or changed for a week, browser caches only
  while the browser is closed. Both are checked again right before moving.
- The window names folders and files by their id in the last scan, never by path, when it asks to
  clean or to open a terminal.
- `services/processes.rs` refuses to end processes that Windows needs, and Rebyte itself. A
  process is named by its number and start time, so a new one that got the same number is
  never ended by mistake.
- `services/startup.rs` turns applications off with the record Task Manager uses. It never
  removes or edits the entry itself, and refuses names that are not in the list.
- The window may call Rebyte's commands and listen for events. No other Tauri core or
  plugin permission is granted.
- The content security policy blocks remote content.
- The app runs without administrator rights.
