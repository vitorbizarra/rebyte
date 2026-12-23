<p align="center">
  <img src="docs/art/header.svg" alt="Rebyte, with a raccoon drawn in text holding a green block of ones and zeros" width="900">
</p>

<p align="center">
  <a href="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml"><img src="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/vitorbizarra/rebyte/releases"><img src="https://img.shields.io/github/package-json/v/vitorbizarra/rebyte?label=version&color=72db99" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/vitorbizarra/rebyte?label=license&color=72db99" alt="License: MIT"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Windows-10%20%7C%2011-58575b" alt="Windows 10, 11"></a>
  <a href="https://tauri.app"><img src="https://img.shields.io/badge/Tauri-2-58575b?logo=tauri" alt="Tauri 2"></a>
  <a href="https://www.rust-lang.org"><img src="https://img.shields.io/badge/Rust-1.95%2B-58575b?logo=rust" alt="Rust 1.95+"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-58575b?logo=react" alt="React 19"></a>
</p>

<p align="center"><b>English</b> · <a href="README.pt-BR.md">Português (Brasil)</a></p>

<p align="center">
  <a href="#what-it-does">Features</a> ·
  <a href="#a-look-inside">Screenshots</a> ·
  <a href="#safe-by-design">Safety</a> ·
  <a href="#install">Install</a> ·
  <a href="#questions">Questions</a> ·
  <a href="#development">Development</a>
</p>

**See what your PC is doing, find what fills it, and clean it up without fear.** Rebyte is
a small, open source utility for Windows with a terminal-inspired interface. Everything
runs on your computer, with no account and no telemetry.

<p align="center">
  <img src="docs/screenshots/storage.png" alt="The Storage page: a ring of folders in C:\Windows, with their sizes listed beside it" width="900">
</p>

## What it does

| | Section | What you can do |
|---|---|---|
| <img src="docs/art/watching.svg" alt="" width="136"> | **Overview** | See live CPU, memory and drives, and what a scan can recover |
| <img src="docs/art/digging.svg" alt="" width="136"> | **Cleaner** | Find old temporary files, browser and graphics caches and crash reports, and choose what goes |
| <img src="docs/art/memory.svg" alt="" width="136"> | **Memory** | Follow memory use and see which processes take the most |
| <img src="docs/art/carrying.svg" alt="" width="136"> | **Storage** | Explore what fills a drive or folder as a ring, open a terminal there, or clean it |
| <img src="docs/art/searching.svg" alt="" width="136"> | **Processes** | Search, sort and see details. End a process, after you confirm |
| <img src="docs/art/waking.svg" alt="" width="136"> | **Startup** | See which applications open with Windows, and turn them on or off |
| <img src="docs/art/fixing.svg" alt="" width="136"> | **Settings** | Choose how often readings update, and look for new versions |

The raccoon lives in the app too. He works faster while Rebyte does, and stands still if
you turned animations off in Windows.

## A look inside

| **Overview** | **Cleaner** |
|---|---|
| <img src="docs/screenshots/overview.png" alt="CPU and memory charts, drives and system status"> | <img src="docs/screenshots/cleaner.png" alt="158 MB of caches found, by category, waiting for confirmation"> |
| **Processes** | **About** |
| <img src="docs/screenshots/processes.png" alt="Running processes with their icons, CPU and memory"> | <img src="docs/screenshots/about.png" alt="The raccoon drawn in text beside the Rebyte name"> |

## Safe by design

<img align="right" src="docs/art/asleep.svg" alt="" width="136">

- **You confirm first.** Nothing is cleaned and no process ends before that.
- **Files go to the Recycle Bin.** Rebyte never deletes them for good, so you can restore
  what you miss.
- **Risky places are refused.** In Storage, that means whole drives, Windows, installed
  programs and home folders as a whole.
- **Windows keeps what it needs.** Rebyte does not end the processes it depends on.
- **One system setting.** The only one Rebyte changes is whether an application opens
  with Windows.

## Install

1. Download `Rebyte_x.y.z_x64-setup.exe` from the [releases page](https://github.com/vitorbizarra/rebyte/releases).
2. Open it. The installer has no Windows certificate, so Windows may ask you to confirm.
3. To update later, open **Settings** and choose **Check for updates**. Updates are
   signed, and Rebyte refuses one that is not.

It runs on Windows 10 and 11, 64-bit. It needs the WebView2 runtime, which Windows 11
includes.

## Questions

<details>
<summary><b>Does it need administrator rights?</b></summary>
<br>

No. Without them, Rebyte leaves some folders out of a scan and tells you how many. It also cannot see the path of some Windows processes, or change applications that start for all users.

</details>

<details>
<summary><b>I cleaned, but the free space did not change. Why?</b></summary>
<br>

The files are in the Recycle Bin. Windows frees the space when you empty it, and the Cleaner has a button that opens it.

</details>

<details>
<summary><b>Why did the Cleaner skip my browser?</b></summary>
<br>

Because it is open. Close it and scan again to include its cache. Logins, history and passwords are never touched.

</details>

<details>
<summary><b>Does it use the internet?</b></summary>
<br>

Only to look for updates on GitHub, when you ask or if you turn on <b>Check when Rebyte opens</b> in Settings. That is off by default.

</details>

<details>
<summary><b>Will it slow my PC down?</b></summary>
<br>

It is built not to. Readings stop while the window is minimised, and the process list is read only while a page shows it.

</details>

## Keyboard

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Command palette |
| <kbd>Ctrl</kbd>+<kbd>1</kbd> to <kbd>Ctrl</kbd>+<kbd>8</kbd> | Open a section |
| <kbd>←</kbd> <kbd>→</kbd> on a focused chart | Inspect samples |
| Arrows, <kbd>Enter</kbd> and <kbd>Backspace</kbd> on the storage ring | Move around, open a folder, go back up |

## Development

```mermaid
flowchart LR
  ui["Interface<br>React, TypeScript"] <-->|typed calls| cmd["Commands<br>Rust, Tauri 2"]
  cmd --> svc["Services<br>Rust"]
  svc --> win["Windows"]
  cmd -.->|updates only| gh["GitHub Releases"]
```

You need Windows 10 or 11, Node.js 22.12, Rust 1.95 (`x86_64-pc-windows-msvc`) and the
Visual Studio Build Tools with "Desktop development with C++". Later versions work too.

```sh
git clone https://github.com/vitorbizarra/rebyte.git
cd rebyte
npm install
npm run tauri dev      # run the app with hot reload
npm run tauri build    # build the .exe and the installer
```

<details>
<summary><b>Checks to run before a commit</b></summary>
<br>

```sh
npm run typecheck
npm test
npm run build
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

</details>

| Document | About |
|---|---|
| [Architecture](docs/architecture.md) | Layers, commands, safety rules and why Rust |
| [Roadmap](docs/roadmap.md) | What is built and what was planned |
| [Releasing](docs/releasing.md) | Publishing a version, and the update signing key |

`npm run readme-art` draws the raccoons on this page again from the code of the app. It
needs Node.js 22.18.

## License

[MIT](LICENSE). JetBrains Mono is bundled under the
[SIL Open Font License](src/assets/fonts/OFL.txt).
