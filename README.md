# Forebuy, Paper design

Procurement planning and spend demo for Amber Enterprises. It runs in the browser only: no server, no database, no internet.

**This repository holds real supplier names and prices. Keep it private.**

## Open it

Double-click `Forebuy-Paper.html`, or drag it into Chrome. Everything you add, change or delete stays in that browser's local storage. To start again, open Data, Activity and choose Reset demo data.

New here? Open **Guide, How it works** in the app.

## Branches

| Branch | Design | File |
| --- | --- | --- |
| `main` | Lilac | `Forebuy.html` |
| `paper` | Paper | `Forebuy-Paper.html` |

Both use the same data and the same calculations. Each keeps its own records, so both can be open at the same time.

## Change it

Needs Node 22 or later. Tests also need Google Chrome in its usual Windows folder.

```
npm ci
npm run build
npm test
npm run test:ui
npm run test:browser
```

| Folder | What is inside |
| --- | --- |
| `src/db.js`, `src/db.seed.json` | The stored records and the first set of mock data |
| `src/engine.js`, `src/calc.js` | Every calculation. Nothing on a page is typed in by hand |
| `src/store.js` | Drafts, approvals, roles, activity |
| `src/*.jsx` | The pages |
| `tools/` | Makes the first set of data |
| `test/`, `check/` | Tests of the calculations, the records and every page |

## What is real

Receipt lines of May 2026, material and supplier names, and market prices are real. Other months, future need, capacity and budgets are made up for the demo. Data, Data health in the app shows this in detail.
