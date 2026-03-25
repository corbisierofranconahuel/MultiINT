# Contributing

## Principles
- keep the project legal, ethical, and OSINT-only
- preserve traceability and transparency
- avoid introducing opaque binaries or hidden telemetry
- prefer maintainable changes over shortcuts

## Local Setup
```powershell
.\scripts\install.ps1
.\scripts\run.ps1
```

## Before Opening a Pull Request
- run backend syntax validation
- run tests
- verify the local app still opens correctly
- if packaging was changed, document the impact in the PR

Suggested checks:
```powershell
.\.venv\Scripts\python.exe -m compileall backend launcher.py
$env:PYTHONPATH='backend'; .\.venv\Scripts\python.exe -m unittest discover -s backend\tests -v
```

## Packaging Changes
If your change affects build or distribution:
- update `README.md`
- update `scripts/build.ps1` or `MultiINT.spec` if needed
- update `installer/MultiINT.iss` if installer behavior changes

## Credits
Credits to Franco Nahuel Corbisiero must be preserved in source, installer, and public distributions unless the project owner explicitly decides otherwise.
