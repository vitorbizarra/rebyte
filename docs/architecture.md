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
| `scan_folder` | The scanned folder, with progress through a channel | When the user starts a scan |
| `cancel_scan` | Nothing | On Cancel |
| `get_folder` | One folder of the last scan, three levels deep | On opening a folder |
| `open_terminal` | Nothing | On the button in Storage |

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
| `serde`, `thiserror` | Serialisation, error types |
| `react`, `vite`, `tailwindcss`, `lucide-react` | UI, build, styling, icons |
| `vitest` | Unit tests |

Navigation, state and charts are small enough not to need libraries.

## Safety

- `unsafe` code is denied by lint.
- The window may call Rebyte's commands and listen for events. No other Tauri core or
  plugin permission is granted.
- The content security policy blocks remote content.
- The app runs without administrator rights.
