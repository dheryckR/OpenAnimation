# OpenAnimation Studio Releases

This folder contains release documentation for OpenAnimation Studio. Windows installers (`.exe`/`.msi`) are built and published automatically by GitHub Actions when a version tag (for example `v0.1.0`) is pushed.

## Download

1. Open the repository Releases page: https://github.com/dheryckR/OpenAnimation/releases
2. Select the latest release (e.g., **OpenAnimation Studio v0.1.0**).
3. Under **Assets**, download:
   - `*.msi` — recommended Windows installer, or
   - `*.exe` — NSIS installer (if present for the release).

## Install (Windows)

1. Run the downloaded `.msi` or `.exe`.
2. If Windows SmartScreen warns about an unrecognized app, click **More info** → **Run anyway** (unsigned community build).
3. If prompted, install Microsoft Edge WebView2 Runtime.
4. Finish setup and launch **OpenAnimation Studio** from Start Menu.

## System Requirements

- Windows 10/11 (64-bit recommended)
- Microsoft Edge WebView2 Runtime
- 4 GB RAM minimum (8 GB recommended)
- ~300 MB free disk space
- Mouse/touch/stylus for drawing

## Build from Source (Developers)

```bash
npm install
npm run dev          # web
npm run tauri:dev    # desktop (requires Rust + Tauri prerequisites)
```

Windows release builds are produced by `.github/workflows/build-windows-exe.yml` via `tauri-apps/tauri-action`.
