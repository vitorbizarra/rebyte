<p align="center">
  <img src="docs/art/header.svg" alt="Rebyte, with a raccoon drawn in text holding a green block of ones and zeros" width="900">
</p>

<p align="center">
  <a href="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml"><img src="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/vitorbizarra/rebyte/releases"><img src="https://img.shields.io/github/package-json/v/vitorbizarra/rebyte?label=version&color=72db99" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/vitorbizarra/rebyte?label=license&color=72db99" alt="License: MIT"></a>
  <a href="#requirements"><img src="https://img.shields.io/badge/Windows-10%20%7C%2011-58575b" alt="Windows 10, 11"></a>
  <a href="https://tauri.app"><img src="https://img.shields.io/badge/Tauri-2-58575b?logo=tauri" alt="Tauri 2"></a>
  <a href="https://www.rust-lang.org"><img src="https://img.shields.io/badge/Rust-1.95%2B-58575b?logo=rust" alt="Rust 1.95+"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-58575b?logo=react" alt="React 19"></a>
</p>

<p align="center"><b>English</b> · <a href="README.pt-BR.md">Português (Brasil)</a></p>

Rebyte shows what your PC is doing and helps you clean it up, in a terminal-inspired
interface. Everything runs on your computer, with no account and no telemetry. The only
network use is looking for updates on GitHub, when you ask for it or turn it on in
Settings.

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

## Safe by design

<img align="right" src="docs/art/asleep.svg" alt="" width="136">

- **You confirm first.** Nothing is cleaned and no process ends before that.
- **Files go to the Recycle Bin.** Rebyte never deletes them for good. The space is freed
  when you empty the bin.
- **Risky places are refused.** In Storage, that means whole drives, Windows, installed
  programs and home folders as a whole.
- **Windows keeps what it needs.** Rebyte does not end the processes it depends on.
- **One system setting.** The only one Rebyte changes is whether an application opens
  with Windows.

## Install

Published versions are on the [releases page](https://github.com/vitorbizarra/rebyte/releases). The installer
has no Windows certificate, so Windows may ask you to confirm before opening it.

## Keyboard

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Command palette |
| <kbd>Ctrl</kbd>+<kbd>1</kbd> to <kbd>Ctrl</kbd>+<kbd>8</kbd> | Open a section |
| <kbd>←</kbd> <kbd>→</kbd> on a focused chart | Inspect samples |
| Arrows, <kbd>Enter</kbd> and <kbd>Backspace</kbd> on the storage ring | Move around, open a folder, go back up |

## Development

### Requirements

- Windows 10 or 11 with the WebView2 runtime (included in Windows 11)
- Node.js 22.12 or later
- Rust 1.95 or later, `x86_64-pc-windows-msvc`
- Visual Studio Build Tools with "Desktop development with C++"

### Commands

```sh
npm install            # once
npm run tauri dev      # run the app with hot reload
npm run tauri build    # build the .exe and the installer
```

The build writes `src-tauri/target/release/rebyte.exe` and an installer in
`src-tauri/target/release/bundle/nsis/`.

Checks:

```sh
npm run typecheck
npm test
npm run build
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

`npm run readme-art` draws the pictures on this page again, from the code of the app. It
needs Node.js 22.18 or later.

See [docs/architecture.md](docs/architecture.md) for the design and the backend
decision, and [docs/roadmap.md](docs/roadmap.md) for the roadmap.

### Releasing

1. Set the new `version` in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and
   `package.json`, then run `npm install` and `cargo check` to update the lock files.
2. Write the notes in `.github/release-notes/vX.Y.Z.md`.
3. Merge into `main`, then tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.
4. The release workflow builds the installer and attaches it to a draft GitHub Release.
   Once the `check-updater` job passes, review the draft and publish it. Installed
   copies see the update only then.

The workflow stops if the tag does not match the app version, or if the notes or the
signing keys are missing.

### Update signing key

Updates are signed. The public key goes in `plugins.updater.pubkey` in
`src-tauri/tauri.conf.json`. The private key and its password go in the
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository
secrets. Create them once, in Git Bash:

```sh
npx tauri signer generate -w "$HOME/.tauri/rebyte.key"
gh secret set TAURI_SIGNING_PRIVATE_KEY < "$HOME/.tauri/rebyte.key"
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

Keep a backup of both. Without them, installed copies can never be updated again. A
build without a public key works normally but does not update itself.

## License

[MIT](LICENSE). JetBrains Mono is bundled under the
[SIL Open Font License](src/assets/fonts/OFL.txt).
