# GitHub Release Workflow

## Goal
Publish the project in a way that reduces trust friction:
- source code visible
- build process visible
- installer script visible
- binaries attached in Releases, not committed into the repository

## Recommended Repository Contents
- source code
- `README.md`
- `SECURITY.md`
- `CONTRIBUTING.md`
- `scripts/build.ps1`
- `MultiINT.spec`
- `installer/MultiINT.iss`

## Recommended GitHub Release Contents
- `MultiINT-Setup.exe`
- optional portable bundle from `dist/MultiINT`
- SHA256 checksums
- release notes

## Build Steps
1. Run:
   ```powershell
   .\scripts\build.ps1
   ```
2. Compile:
   - `installer\MultiINT.iss`
3. Generate SHA256:
   ```powershell
   Get-FileHash .\dist-installer\MultiINT-Setup.exe -Algorithm SHA256
   ```

## Suggested Release Notes Template
- version
- summary of major changes
- known limitations
- packaging notes
- checksum section

## Important
- do not commit `dist/`, `build/`, or local runtime config
- publish binaries in GitHub Releases
- keep the repository focused on source and reproducible packaging
