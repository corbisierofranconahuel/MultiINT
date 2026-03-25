# MultiINT v0.1.0

## Summary
Initial public release candidate for local OSINT intelligence workflows on Windows.

## Included
- IMINT
- GEOINT
- CYBINT
- SOCMINT
- Threat Intel Monitoring
- local launcher that opens the browser automatically
- PyInstaller build flow
- Inno Setup installer script

## Important Notes
- the application runs locally on `127.0.0.1`
- browser opens automatically after launcher startup
- OCR may remain partially optional depending on local Tesseract availability

## Security / Transparency
- source published in GitHub
- packaging files published in repository
- binaries should be attached in GitHub Releases
- release checksums should be published with each release

## Known Limitations
- final installer must still be compiled with Inno Setup on a machine that has `ISCC.exe`
- license selected: MIT
