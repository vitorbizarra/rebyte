# Rebyte

Local-first system utilities for Windows, with a terminal-inspired interface.
Everything runs on your computer, with no account and no telemetry. The only network
use is looking for updates on GitHub, when you ask for it or turn it on in Settings.

## Status

v0.1.0 is the application foundation.

| Section | State |
|---|---|
| Overview | Live CPU, memory, drives and startup count |
| Cleaner | Finds old temporary files, browser and graphics caches and crash reports. You choose what goes |
| Memory | Live usage, history and the processes using the most |
| Storage | Drives, capacity, and a ring to explore what fills a drive or folder. Opens a terminal there or cleans it |
| Processes | Search, sorting and details. Ends a process after you confirm |
| Startup | Applications from the registry and Startup folders, with a switch to turn them on or off |
| Settings, About | Working |

Cleaning moves files to the Recycle Bin, after you confirm, and the space is freed when
you empty it. Rebyte never deletes files for good. In Storage it refuses drives, Windows,
installed programs and home folders as a whole. It does not end processes that Windows
needs. The only system setting it changes is whether an application opens with Windows.

## Requirements

- Windows 10 or 11 with the WebView2 runtime (included in Windows 11)
- Node.js 22.12 or later
- Rust 1.95 or later, `x86_64-pc-windows-msvc`
- Visual Studio Build Tools with "Desktop development with C++"

## Commands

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

## Keyboard

| Keys | Action |
|---|---|
| Ctrl+K | Command palette |
| Ctrl+1 to Ctrl+8 | Open a section |
| Left and Right on a focused chart | Inspect samples |
| Arrows, Enter and Backspace on the storage ring | Move around, open a folder, go back up |

See [docs/architecture.md](docs/architecture.md) for the design and the backend
decision, and [docs/roadmap.md](docs/roadmap.md) for what comes next.

## Releasing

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
secrets. Create them once:

```sh
npx tauri signer generate -w "$HOME/.tauri/rebyte.key"
gh secret set TAURI_SIGNING_PRIVATE_KEY < "$HOME/.tauri/rebyte.key"
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

Keep a backup of both. Without them, installed copies can never be updated again. A
build without a public key works normally but does not update itself.

## License

MIT. JetBrains Mono is bundled under the [SIL Open Font License](src/assets/fonts/OFL.txt).
