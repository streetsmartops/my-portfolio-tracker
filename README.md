# Portfolio tracker

A personal India and US investment tracker: Google Sheets is the database, Apps Script does the work.
New here? Read [documentation/README.md](documentation/README.md), or [download the 3-minute demo video](documentation/demo-video.mp4?raw=true) and open it on your computer.

This repo holds code, tests, docs and fake sample data only. Never commit real trades, balances, account numbers or credentials.

| Folder | What is in it |
|---|---|
| `src/` | The Apps Script files that run inside the Sheet |
| `test/` | Tests that run the same files in Node: `npm test` (Node 20 or later, no packages to install) |
| `sample/` | Generator for the fake sample rows |
| `tools/` | Loads `.gs` files into Node and builds the workbook (`build_workbook.py` needs `openpyxl`) |
| `documentation/` | **[Start here](documentation/README.md)**: setup guide, settings, demo video |

Status: phase 1 of 5 (data model, import, FIFO holdings). Prices, XIRR and the dashboard come next.

This is for record-keeping and analysis. It is not investment or tax advice.
