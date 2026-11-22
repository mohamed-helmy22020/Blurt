# Releasing Blurt

This document describes the release process for Blurt desktop artifacts and the
manual update path (Linux).

## CI (pull requests)

`.github/workflows/ci.yml` runs on pull requests and on pushes to `master` /
`development`:

- **js**: `pnpm lint`, `pnpm typecheck`, `pnpm test`
- **rust**: `cargo fmt --check --all`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`
- **server-image**: `docker build -t blurt-server ./server`

## Cutting a release

1. Bump the version in `apps/desktop/src-tauri/tauri.conf.json` (and any other
   product version surfaces, e.g. `apps/desktop/package.json`) to the release
   version.
2. Create and push a git tag matching the release version, e.g. `v0.1.0`:

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

3. The **Release** workflow (`.github/workflows/release.yml`) triggers on tag
   pushes (`v*.*.*`), builds the Linux desktop app via Tauri
   (`tauri build --bundles appimage,deb`) on Ubuntu with the required Linux
   (webkit2gtk) dependencies, and attaches the produced artifacts
   (`*.AppImage`, `*.deb`) to the GitHub Release for that tag.

## Artifacts

- `Blurt-<version>.AppImage` — self-contained Linux AppImage.
- `blurt_<version>_amd64.deb` — Debian package.

The release workflow builds both artifacts via Tauri (`tauri build --bundles
appimage,deb`) and attaches the AppImage and `.deb` to the GitHub Release for
the pushed tag via `tauri-apps/tauri-action`.

## Linux signing and updates (v1)

- Linux code signing is **out of scope** for v1; no signing keys or signing step
  are configured.
- There is **no auto-updater** in v1; updates are manual.

## Manual update path (Linux, v1)

- **AppImage**: `chmod +x Blurt-<version>.AppImage && ./Blurt-<version>.AppImage`
- **deb**: `sudo dpkg -i blurt_<version>_amd64.deb` (or `sudo apt install ./blurt_<version>_amd64.deb`)

## Manual smoke test after a release build (AC: built app launches and completes core capture flow)

Automated GUI smoke tests are not part of CI. After downloading/installing a
released artifact, verify the core capture flow on the target Linux host:

1. Launch Blurt.
2. Trigger the capture window: `Super+Shift+Space`.
3. Type a thought, save with `Ctrl+Enter` (or the Save button).
4. Verify the thought appears in the stream.

See `docs/agents/quick-capture-smoke.md` for the full manual smoke checklist and
Wayland/X11 notes.

## Server image

The server container image is built from `server/Dockerfile` (referenced by the
CI `server-image` job). Publishing a server image to a registry is manual in v1.
