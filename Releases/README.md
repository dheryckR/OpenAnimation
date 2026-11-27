# Releases

Windows EXE/MSI installers are built by GitHub Actions (`.github/workflows/build-windows-exe.yml`).

## How to generate
1. Push this repository to GitHub.
2. Push tag `v0.1.0` (or run the workflow manually).
3. Download the generated `.exe`/`.msi` from the GitHub Release or workflow artifacts.
4. Place the installer in this `Releases/` folder if you want it versioned in-repo.
