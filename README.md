# Forebuy

Procurement planning and spend demo for Amber Enterprises. It runs in the browser only: no server, no database, no internet.

**All names, prices and quantities are invented. Do not add real supplier data: this repository is public.**

## Open it

Double-click `Forebuy.html`, or drag it into Chrome. Everything you add, change or delete stays in that browser's local storage. To start again, open Data, Activity and choose Reset demo data.

New here? Sign in with any login listed on the sign-in page. A short guided tour starts for that role. **Guide, Guided tours** has the tours of all five roles.

## Branches

| Branch | Design | File |
| --- | --- | --- |
| `main` | Lilac | `Forebuy.html` |
| `paper` | Paper | `Forebuy-Paper.html` |

Both use the same data and the same calculations. The guided tours are in `main` only. Each keeps its own records, so both can be open at the same time.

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
| `test/`, `check/` | Tests of the calculations, the records and every page |

## The data

Everything in `src/db.seed.json` is made up for the demo: suppliers, materials, plants, prices, quantities, market prices and budgets. The compressor example with suppliers A, B and C is an illustration.
