# Releasing

1. Set the new `version` in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and
   `package.json`, then run `npm install` and `cargo check` to update the lock files.
2. Write the notes in `.github/release-notes/vX.Y.Z.md`.
3. Merge into `main`, then tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.
4. The release workflow builds the installer and attaches it to a draft GitHub Release.
   Once the `check-updater` job passes, review the draft and publish it. Installed
   copies see the update only then.

The workflow stops if the tag does not match the app version, or if the notes or the
signing keys are missing.

## Update signing key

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
