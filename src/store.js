// State lives in localStorage only. Approved plan and working draft are kept apart; approval is the only way across.
import * as E from './engine.js'; import * as D from './db.js';
const KEY = 'forebuy.paper.v1'; export const DKEY = D.KEY_DB;
/* the records: one set of tables in the browser, the engine is rebuilt from it after every change */
let DB = D.loadDb(); E.init(DB); export const db = () => DB; const setDb = d => { E.init(d); DB = d; }; export const reload = () => setDb(D.loadDb());
export const ROLES = {
  cm: { n: 'Commodity Manager', i: 'CM', d: 'Prepares plans and sends them for approval' },
  head: { n: 'Sourcing Head', i: 'SH', d: 'Approves or returns sourcing plans' },
  fin: { n: 'Finance', i: 'FN', d: 'Approves or returns budgets' },
  data: { n: 'Data owner', i: 'DO', d: 'Looks after sources, links and corrections' },
  sup: { n: 'Supplier', i: 'SU', d: 'Sends its own capacity only (simulated)' },
};
export const KINDS = {
  demand: { n: 'Demand plan', by: 'head', page: 'demand' }, decisions: { n: 'Allocation', by: 'head', page: 'alloc' },
  policies: { n: 'Share rule', by: 'head', page: 'share' }, capacity: { n: 'Supplier capacity', by: 'head', page: 'capacity' },
  prices: { n: 'Supplier price', by: 'head', page: 'alloc' }, outlook: { n: 'Market outlook', by: 'head', page: 'market' },
  adj: { n: 'Scenario plan', by: 'head', page: 'scenario' }, formula: { n: 'Copper rod price', by: 'head', page: 'price' },
  budget: { n: 'Budget', by: 'fin', page: 'budget' }, requests: { n: 'Indirect or CAPEX need', by: 'head', page: 'demand' },
};
export const canEdit = r => r === 'cm';
export const canData = r => r === 'data';
export const stamp = () => new Date().toISOString();
export const empty = () => ({ demand: {}, decisions: {}, policies: {}, capacity: {}, prices: {}, outlook: {}, budget: {}, adj: {}, formula: {}, requests: {} });
export const FILTERS0 = { stream: 'all', plant: 'all', ent: 'all', commodity: 'all', period: 'FY', view: 'approved' };
export const P0 = { dem: 0, demC: 'all', px: {}, fx: 0, price: 0, freight: 0, cap: 0, capS: '', mode: 'policy', redis: false, mvM: '', mvS: '', mv: 0 };
const RK = ['lme', 'prem', 'fac', 'fx', 'chg', 'rate', 'days']; export let ROD0 = {}; E.onInit(() => { ROD0 = Object.fromEntries(RK.map(k => [k, E.ROD0?.[k] ?? 0])); }); // the first copper rod formula, from its record
/* numbers for savings, scenarios and versions go up only, a deleted one is never given again */
export const take = (s, k, used) => { const n = Math.max(s.seq?.[k] || 0, 0, ...used.map(x => parseInt(String(x).replace(/^\D+/, ''), 10) || 0)) + 1; return [n, { ...s, seq: { ...s.seq, [k]: n } }]; }; export const pad = n => String(n).padStart(3, '0');
export const LAND0 = () => ({ q: { fob: 13.6, fx: null, dom: 1380, wt: 20000, prem: 0 }, o: [{ n: 'Origin A', fr: 1.6, ins: .3, duty: 0, sws: 0, ot: 9, cond: 'Free trade certificate and origin proof', ok: 1 }, { n: 'Origin B', fr: 1.4, ins: .3, duty: 5, sws: 10, ot: 9, cond: 'Standard duty', ok: 1 }, { n: 'Origin C', fr: 1.2, ins: .3, duty: null, sws: 10, ot: 9, cond: 'Tariff code not confirmed', ok: 0 }] });

export function seedState() {
  const multi = E.MATERIALS.filter(m => m.elig.length > 1 && !m.demo), a = multi.find(m => m.c === 'Copper tube') || multi[0], at = '2026-12-21T10:40:00.000Z', d20 = '2026-12-20T07:40:00.000Z';
  const p = a && E.seedPolicy(a), rows = p && p.rows.map((r, i) => ({ ...r, target: r.target + (i === 0 ? -5 : i === 1 ? 5 : 0) }));
  // a waiting demand change on three real materials, January 2027
  const dm = E.MATERIALS.filter(m => !m.demo && !m.gross && ['Motors', 'Aluminium foil', 'Plastic granules'].includes(m.c)).filter((m, i, l) => l.findIndex(x => x.c === m.c) === i).slice(0, 3);
  const dem = {}; dm.forEach((m, i) => { const q = Object.keys(m.ps).sort((x, y) => m.ps[y] - m.ps[x])[0], pk = m.pack || 1; dem[`${m.id}|${q}|21`] = Math.round(E.baseDemand(m, q, 21) * (1.04 + i * .02) / pk) * pk; });
  const doc = (id, kind, title, when, payload, note, log) => ({ id, kind, title, status: 'Submitted', at: when, by: 'cm', rev: log ? log.filter(l => /ubmitted/.test(l.a)).length : 1, payload, note, log: log || [{ at: when, by: 'cm', a: 'Submitted', c: note }] });
  return purge({
    v: 1, rev: 0, loaded: at, seq: {}, touched: { receipts: at, materials: at, suppliers: at, readings: '2026-12-02T05:00:00.000Z' }, role: 'cm', filters: { ...FILTERS0 }, approved: empty(), draft: empty(), n: 4,
    docs: [
      doc('REQ-0003', 'budget', 'Copper tube budget, Q4', at, { 'Copper tube|Q4': 1.05 }, 'Copper stayed above the budget price up to October, and the rupee weakened. Asking for 5% more in Q4.', [
        { at: '2026-12-18T05:15:00.000Z', by: 'cm', a: 'Submitted', c: 'Asking for 5% more in Q4' }, { at: '2026-12-20T09:05:00.000Z', by: 'fin', a: 'Returned', c: 'Add the price evidence' }, { at, by: 'cm', a: 'Resubmitted', c: 'Copper price history added' }]),
      doc('REQ-0002', 'policies', 'Share change, copper tube 5 mm', d20, { [a ? 'm:' + a.id : '']: { ...p, type: 'fixed', rows } }, 'Move 5 points to the second source, so we depend less on one mill.'),
      doc('REQ-0001', 'demand', 'January demand, 3 materials', '2026-12-20T05:10:00.000Z', dem, 'Production raised the January build plan for these three.'),
    ],
    scenarios: [
      { id: 'S1', n: 'Copper up 10%, rupee weaker', p: { ...P0, px: E.idxById.cu ? { cu: 10 } : {}, fx: 3 } },
      { id: 'S2', n: 'Lowest cost within the rules', p: { ...P0, mode: 'flex', redis: true } },
      { id: 'S3', n: 'Move 10% to Supplier B', p: { ...P0, mvM: E.EXAMPLE, mvS: 'EX-B', mv: 10 } },
    ],
    opps: [{ id: 'OPP-001', n: 'Compressor should cost', mat: '', mt: 'Compressor 1 ton', owner: 'Commodity Manager', vol: 500000, cur: 520, should: 485, nego: 495, elig: 200000, base: 25, why: 'Worked example from the scope document, section 9.', status: 'Running in COIN', coin: 'COIN-0091', sample: true, parts: [['Raw materials', 298], ['Conversion', 112], ['Freight and packing', 31], ['Margin', 44]] }],
    actions: [
      { id: 'ACT-1', t: 'Review copper tube buying after the November price fall', c: 'Copper tube', pr: 'High', owner: 'Commodity Manager', due: '2026-12-26', st: 'Open', src: 'LME Copper, one month change' },
      { id: 'ACT-2', t: 'Ask HIPS suppliers to pass on the November resin fall', c: 'Plastic granules', pr: 'Medium', owner: 'Commodity Manager', due: '2027-01-08', st: 'Open', src: 'HIPS resin, one month change' },
      { id: 'ACT-3', t: 'Agree dollar cover for February imports', c: 'Copper tube', pr: 'Medium', owner: 'Finance', due: '2026-12-30', st: 'Open', src: 'INR per USD' },
      { id: 'ACT-4', t: 'Check the diesel price, last reading is from 5 November', c: 'Steel', pr: 'Low', owner: 'Data owner', due: '2026-12-20', st: 'Open', src: 'Diesel, Dehradun' }],
    corrections: [], imports: [], imp: null, mapped: {}, notes: {}, access: { cats: null, plants: null }, landed: LAND0(), landVers: [],
    capProps: [
      { id: 'CAP-3', m: E.EXAMPLE, s: 'EX-A', t: 22, q: 90000, st: 'Proposed', at, note: 'Third shift from February' },
      { id: 'CAP-1', m: E.EXAMPLE, s: 'EX-A', t: 21, q: 80000, st: 'Verified', at: d20, note: 'Site visit, 20 December' }],
    audit: [{ at, by: 'data', a: 'Loaded MRN May-26 extract', d: `${E.LINE_COUNT.toLocaleString('en-IN')} lines matched to the materials in this demo` }], recent: [],
  }).s;
}
/* scenarios saved by an older version kept one figure per metal, now it is one per market price */
const fixScen = x => { const { cu, al, hrc, poly, ...p } = x.p || {}, px = { ...p.px }; for (const [v, ids] of [[cu, ['cu']], [al, ['al']], [hrc, ['hrc']], [poly, ['hips', 'pp', 'sm']]]) if (v) for (const i of ids) px[i] ??= v; return { ...x, p: { ...P0, ...p, px } }; };
/* what is wrong with the shape of a saved plan, '' when it is fine */
const obj = x => x != null && typeof x === 'object' && !Array.isArray(x), fin = x => typeof x === 'number' && Number.isFinite(x);
const OKV = { demand: v => fin(v) && v >= 0, capacity: v => fin(v) && v >= 0, prices: v => fin(v) && v > 0, budget: v => fin(v) && v >= 0, decisions: v => obj(v) && (v.manual == null || (obj(v.manual) && Object.values(v.manual).every(fin))), policies: v => obj(v) && Array.isArray(v.rows) && v.rows.every(r => obj(r) && typeof r.s === 'string' && fin(r.target)), outlook: v => obj(v) && ['m3', 'm6', 'lo', 'hi'].every(k => fin(v[k])), formula: v => obj(v) && RK.every(k => fin(v[k])), requests: v => obj(v) && fin(v.v) && fin(v.t), adj: () => true };
const badSet = (kind, o) => !obj(o) ? `${KINDS[kind].n} is not a list` : (k => k && `${KINDS[kind].n}, ${k[0]} has a wrong value`)(Object.entries(o).find(([k, v]) => v != null && !OKV[kind](v))) || '';
export function shapeFault(s) {
  if (!obj(s) || s.v !== 1) return 'This is not a Forebuy file'; for (const k of ['draft', 'approved']) { if (k in s && !obj(s[k])) return `The ${k} plan is missing`; for (const j in s[k]) if (KINDS[j]) { const e = badSet(j, s[k][j]); if (e) return `${k === 'draft' ? 'Draft' : 'Approved plan'}: ${e}`; } }
  for (const k of ['docs', 'actions', 'opps', 'scenarios', 'capProps', 'imports', 'corrections', 'audit', 'landVers', 'recent']) if (k in s && (!Array.isArray(s[k]) || !s[k].every(obj))) return `The list of ${k} is damaged`; for (const d of s.docs || []) { const e = !KINDS[d.kind] || !Array.isArray(d.log) || !d.log.length ? 'the request is not complete' : badSet(d.kind, d.payload); if (e) return `Request ${d.id}: ${e}`; }
  for (const k of ['filters', 'notes', 'mapped', 'touched', 'landed', 'access', 'seq']) if (k in s && !obj(s[k])) return `The part “${k}” is damaged`; if (s.scenarios?.some(x => !obj(x.p))) return 'A scenario is damaged'; if (s.opps?.some(o => !['vol', 'cur', 'should', 'nego'].every(k => fin(o[k])))) return 'A saving has a value that is not a number'; if (s.role && !ROLES[s.role]) return 'The role is not known'; return '';
}
export let problem = '';
export function load() { problem = ''; let raw = null; try { raw = localStorage.getItem(KEY); const s = JSON.parse(raw); if (s && s.docs && !shapeFault(s)) { const b = seedState(); return purge({ ...b, ...s, filters: { ...b.filters, ...s.filters }, approved: { ...b.approved, ...s.approved }, draft: { ...b.draft, ...s.draft }, scenarios: (s.scenarios || b.scenarios).map(fixScen) }).s; } } catch { } if (raw) { problem = 'The saved work could not be read, so the first demo plan was loaded. The unreadable copy is kept in this browser.'; try { localStorage.setItem(KEY + '.unreadable', raw); } catch { } } return seedState(); }
/* does a planned change still point to records that exist */
const catOk = c => !c || !!E.COMMODITIES[c] || c === 'CAPEX' || c === 'all' || E.INDIRECT_CATS.includes(c);
function alive(kind, k, v) {
  if (v == null) return true; const p = k.split('|'), M = E.matById, U = E.supById, L = E.plantById;
  if (kind === 'demand') return !!M[p[0]] && !!L[p[1]]; if (kind === 'decisions') return !!M[p[0]] && Object.keys(v.manual || {}).every(x => M[p[0]].elig.includes(x)); if (kind === 'capacity' || kind === 'prices') return !!M[p[0]]?.elig.includes(p[1]);
  if (kind === 'policies') { const o = polOf(k); return (o.lv === 'c' ? !!E.COMMODITIES[o.c] : !!o.m) && (!o.p || !!L[o.p]) && (!o.g || E.PROGRAMMES.some(x => x.id === o.g)) && v.rows.some(r => poolOf(o).includes(r.s)); }
  if (kind === 'budget') return catOk(p[0]) && (!p[2] || !!L[p[2]]); if (kind === 'outlook') return !!E.idxById[k]; if (kind === 'requests') return !!L[v.p] && (!v.s || !!U[v.s]) && catOk(v.c); return true;
}
const poolOf = o => o.lv === 'c' ? E.suppliersOfCategory(o.c) : o.m?.elig || [];
/* a rule may only name approved suppliers. The others take over the share of one that is gone, in proportion, so the total stays 100 */
const trimRule = (k, v) => { if (!v) return v; const P = poolOf(polOf(k)), rows = v.rows.filter(r => P.includes(r.s)); if (rows.length === v.rows.length) return v; const T = E.sum(rows, r => r.target); let left = 100; return { ...v, rows: rows.map((r, i) => { const t = i === rows.length - 1 ? +left.toFixed(2) : +(T > 0 ? r.target / T * 100 : 100 / rows.length).toFixed(1); left -= t; return { ...r, target: t, ...(r.min != null ? { min: Math.min(r.min, t) } : {}), ...(r.max != null ? { max: Math.max(r.max, t) } : {}) }; }) }; };
const cutKind = (kind, o) => { const e = Object.entries(o), k = e.filter(([a, b]) => alive(kind, a, b)).map(([a, b]) => kind === 'policies' ? [a, trimRule(a, b)] : [a, b]); return k.length === e.length && k.every((x, i) => x[1] === e[i][1]) ? o : Object.fromEntries(k); };
const moved = (a, b) => { let n = 0; for (const k in a) for (const j in a[k]) if (k !== 'adj' && a[k][j] !== b[k][j]) n++; return n; };
const cutSet = o => { let same0 = true; const z = {}; for (const k in o) { z[k] = k === 'adj' ? o[k] : cutKind(k, o[k]); if (z[k] !== o[k]) same0 = false; } if (o.adj?.dem && Object.keys(o.adj.dem).some(c => !catOk(c))) { z.adj = { ...o.adj, dem: Object.fromEntries(Object.entries(o.adj.dem).filter(([c]) => catOk(c))) }; same0 = false; } return same0 ? o : z; };
/* takes out plan changes, requests and lists that point to a deleted record. gone = how many, back = the old values for undo */
export function purge(s) {
  const n = { ...s }, back = {}; let gone = 0; const put = (k, v, c = 0) => { if (v === s[k]) return; back[k] = [s[k], v]; n[k] = v; gone += c; }; const lst = (k, f) => { const z = s[k].filter(f); if (z.length !== s[k].length) put(k, z, s[k].length - z.length); };
  for (const k of ['draft', 'approved']) { const z = cutSet(s[k]); put(k, z, moved(s[k], z) || (z === s[k] ? 0 : 1)); }
  let ch = 0; const docs = s.docs.map(d => { if (d.status !== 'Submitted' && d.status !== 'Returned') return d; const p = cutKind(d.kind, d.payload); if (p === d.payload && Object.keys(p).length) return d; ch++; return Object.keys(p).length ? { ...d, payload: p } : null; }).filter(Boolean); if (ch) put('docs', docs, ch);
  lst('capProps', c => E.matById[c.m] && E.supById[c.s]); lst('opps', o => !o.mat || E.matById[o.mat]); lst('corrections', c => E.idxById[c.id]);
  if (s.scenarios.some(x => (x.p.mvM && !E.matById[x.p.mvM]) || (x.p.mvS && !E.supById[x.p.mvS]) || (x.p.capS && !E.supById[x.p.capS]) || !catOk(x.p.demC) || Object.keys(x.p.px || {}).some(i => !E.idxById[i]))) put('scenarios', s.scenarios.map(x => { const p = { ...x.p }; if ((p.mvM && !E.matById[p.mvM]) || (p.mvS && !E.supById[p.mvS])) Object.assign(p, { mvM: '', mvS: '', mv: 0 }); if (p.capS && !E.supById[p.capS]) p.capS = ''; if (!catOk(p.demC)) p.demC = 'all'; p.px = Object.fromEntries(Object.entries(p.px || {}).filter(([i]) => E.idxById[i])); return { ...x, p }; }), 1);
  const f = { ...s.filters }; if (f.plant !== 'all' && !E.plantById[f.plant]) f.plant = 'all'; if (f.commodity !== 'all' && !catOk(f.commodity)) f.commodity = 'all'; if (f.plant !== s.filters.plant || f.commodity !== s.filters.commodity) put('filters', f);
  const has = { material: x => E.matById[x], supplier: x => E.supById[x], commodity: x => E.COMMODITIES[x] }; if (s.recent.some(r => has[r.k] && !has[r.k](r.id))) put('recent', s.recent.filter(r => !has[r.k] || has[r.k](r.id)));
  const A = s.access; if ((A.cats || []).some(c => !E.COMMODITIES[c]) || (A.plants || []).some(p => !E.plantById[p])) { const z = { cats: A.cats?.filter(c => E.COMMODITIES[c]) || null, plants: A.plants?.filter(p => E.plantById[p]) || null }; if (z.cats && !z.cats.length) z.cats = null; if (z.plants && !z.plants.length) z.plants = null; put('access', z); }
  return { s: n, gone, back };
}
/* a record got a new code: every plan change, request and list that names it follows */
export function renameIds(s, [t, a, b]) {
  const is = x => t === x, r = (on, x) => on && x === a ? b : x, M = is('materials'), U = is('suppliers'), L = is('plants'), C = is('categories'), I = is('indices'), G = is('programmes'), N = is('entities'), map = (o, f) => Object.fromEntries(Object.entries(o).map(f)), all = k => k.split('|').map(x => x === a ? b : x).join('|');
  const key = (kind, k) => { const p = k.split('|'); if (kind === 'outlook') return r(I, k); if (kind === 'budget') return [r(C, p[0]), p[1], ...(p[2] ? [r(L, p[2])] : [])].join('|'); if (kind === 'demand') return [r(M, p[0]), r(L, p[1]), p[2]].join('|'); if (kind === 'decisions') return [r(M, p[0]), p[1]].join('|'); if (kind === 'capacity' || kind === 'prices') return [r(M, p[0]), r(U, p[1]), ...p.slice(2)].join('|'); if (kind === 'policies') { const i = k.indexOf(':'), lv = k.slice(0, i), q = k.slice(i + 1).split('|'); return lv + ':' + [r(lv === 'c' ? C : M, q[0]), ...(q[1] != null ? [r(lv === 'mp' ? L : G, q[1])] : [])].join('|'); } return k; };
  const val = (kind, k, v) => v == null || typeof v !== 'object' ? v : kind === 'policies' ? { ...v, rows: v.rows.map(x => ({ ...x, s: r(U, x.s) })) } : kind === 'decisions' && v.manual ? { ...v, manual: map(v.manual, ([x, q]) => [r(U, x), q]) } : kind === 'requests' ? { ...v, p: r(L, v.p), s: r(U, v.s), c: r(C, v.c) } : kind === 'adj' && k === 'dem' ? map(v, ([x, q]) => [r(C, x), q]) : v;
  const one = (kind, o) => o && map(o, ([k, v]) => [key(kind, k), val(kind, k, v)]), set = o => map(o, ([k, v]) => [k, one(k, v)]), pg = { material: M, supplier: U, commodity: C, market: I };
  return { ...s, draft: set(s.draft), approved: set(s.approved), docs: s.docs.map(d => ({ ...d, payload: one(d.kind, d.payload), ...(d.before ? { before: one(d.kind, d.before) } : {}) })), capProps: s.capProps.map(c => ({ ...c, m: r(M, c.m), s: r(U, c.s) })), opps: s.opps.map(o => ({ ...o, mat: r(M, o.mat) })), corrections: s.corrections.map(c => ({ ...c, id: r(I, c.id) })), scenarios: s.scenarios.map(x => ({ ...x, p: { ...x.p, mvM: r(M, x.p.mvM), mvS: r(U, x.p.mvS), capS: r(U, x.p.capS), demC: r(C, x.p.demC), px: map(x.p.px || {}, ([i, v]) => [r(I, i), v]) } })),
    filters: { ...s.filters, plant: r(L, s.filters.plant), ent: r(N, s.filters.ent), commodity: r(C, s.filters.commodity) }, recent: s.recent.map(x => ({ ...x, id: r(pg[x.k], x.id) })), access: { cats: s.access.cats && s.access.cats.map(x => r(C, x)), plants: s.access.plants && s.access.plants.map(x => r(L, x)) }, notes: M || U ? map(s.notes, ([k, v]) => [all(k), v]) : s.notes, mapped: M || U || L ? map(s.mapped, ([k, v]) => [all(k), v]) : C ? map(s.mapped, ([k, v]) => [r(C, k), v]) : s.mapped, actions: s.actions.map(x => { const [p, ...q] = (x.link || '').split('/'); return { ...x, c: r(C, x.c), ...(pg[p] && q.join('/') === a ? { link: p + '/' + b } : {}) }; }) };
}
/* the one way to add, edit or delete a record. detail: { d, o, n, table } */
export function changeData(s, next, action, detail = {}) {
  const x = typeof detail === 'string' ? { d: detail } : detail; setDb(next); const saved = D.saveDb(next) !== false; if (x.ren) s = renameIds(s, x.ren); const r = purge(s); const { table, d, ren, ...ev } = x;
  return { s: log({ ...r.s, rev: (s.rev || 0) + 1, touched: table ? { ...s.touched, [table]: stamp() } : s.touched }, action, d + (r.gone ? `. ${r.gone} plan change${r.gone > 1 ? 's' : ''} that used it ${r.gone > 1 ? 'were' : 'was'} changed or removed` : ''), ev), gone: r.gone, back: r.back, saved };
}
export function undoData(s, old, back, d, ren) { // later work, such as an approval, is kept
  setDb(old); D.saveDb(old); if (ren) s = renameIds(s, [ren[0], ren[2], ren[1]]); const n = { ...s, rev: (s.rev || 0) + 1 };
  for (const [k, [a, b]] of Object.entries(back)) { const c = s[k]; if (c === b) n[k] = a; else if (Array.isArray(a)) n[k] = [...c, ...a.filter(x => x.id && !c.some(y => y.id === x.id) && !b.some(y => y.id === x.id))]; else if (k === 'draft' || k === 'approved') { n[k] = { ...c }; for (const j in a) if (j !== 'adj') n[k][j] = { ...Object.fromEntries(Object.entries(a[j]).filter(([x]) => !(x in (b[j] || {})))), ...c[j] }; } }
  return log(n, 'Undid a record change', d);
}
export const backup = s => JSON.stringify({ ...s, data: JSON.parse(D.toText(DB)) });
/* why a file cannot be loaded, '' when it is fine. The rescue screen asks this too. */
export function backupFault(d) { const a = shapeFault(d); if (a) return a; if (!d.data) return ''; const x = D.fromText(JSON.stringify(d.data)); if (!x) return 'The records cannot be read'; if (!x.plants.length || !x.settings.length || !x.categories.length) return 'The file holds no records'; return D.faults(x)[0] || ''; }
if (typeof window !== 'undefined') window.backupFault = backupFault;
export function restore(s, d) { // throws when the file is not a Forebuy backup
  const old = DB, bad = backupFault(d); if (bad) throw Error(bad); try { if (d.data) { setDb(D.fromText(JSON.stringify(d.data))); } const b = seedState(), { data, ...q } = d, n = purge({ ...b, ...q, draft: { ...b.draft, ...q.draft }, approved: { ...b.approved, ...q.approved }, filters: { ...b.filters, ...q.filters }, scenarios: (q.scenarios || b.scenarios).map(fixScen) }).s; calc(ctxOf(n, 'draft')); D.saveDb(DB); return { ...n, rev: (s.rev || 0) + 1 }; } catch (e) { setDb(old); throw e; }
}
export function reset(s) { const d = D.seedDb(); setDb(d); D.saveDb(d); return { ...seedState(), rev: (s?.rev || 0) + 1 }; }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export { KEY };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const waitingDoc = (s, kind, key) => s.docs.find(d => d.status === 'Submitted' && d.kind === kind && key in d.payload);
export const isSent = (s, kind, key) => s.docs.some(d => d.status === 'Submitted' && d.kind === kind && key in d.payload && same(d.payload[key], s.draft[kind][key]));
export const unsent = (s, kind) => Object.keys(s.draft[kind]).filter(k => !isSent(s, kind, k));
export const draftCount = s => Object.values(s.draft).reduce((n, o) => n + Object.keys(o).length, 0);
export const unsentCount = s => Object.keys(s.draft).reduce((n, k) => n + unsent(s, k).length, 0);
const mergeAdj = (a, b) => ({ ...a, ...b, dem: { ...(a?.dem || {}), ...(b?.dem || {}) } });
export function ctxOf(s, view) { if (view === 'approved') return s.approved; const o = {}; for (const k in s.approved) o[k] = k === 'adj' ? mergeAdj(s.approved.adj, s.draft.adj) : { ...s.approved[k], ...s.draft[k] }; return o; }
export const log = (s, a, d, x) => ({ ...s, audit: [{ at: stamp(), by: s.role, a, d, ...x }, ...s.audit].slice(0, 600) });
export const setDraft = (s, kind, patch) => { const o = { ...s.draft[kind], ...patch }; for (const k in patch) if (patch[k] === undefined) delete o[k]; return { ...s, draft: { ...s.draft, [kind]: o }, filters: { ...s.filters, view: 'draft' } }; };
export function submit(s, kind, title, note, keys) {
  const all = s.draft[kind], payload = keys ? Object.fromEntries(keys.map(k => [k, all[k]])) : all;
  const old = s.docs.find(d => d.kind === kind && d.status === 'Returned' && Object.keys(d.payload).some(k => k in payload)), id = old?.id || 'REQ-' + String(s.n).padStart(4, '0');
  const ev = { at: stamp(), by: s.role, a: old ? 'Resubmitted' : 'Submitted', c: note }, doc = { id, kind, title, status: 'Submitted', at: ev.at, by: s.role, rev: (old?.rev || 0) + 1, payload, note, log: [...(old?.log || []), ev] };
  return { s: log({ ...s, n: old ? s.n : s.n + 1, docs: [doc, ...s.docs.filter(d => d.id !== id)] }, 'Sent ' + id, title), id };
}
export function decide(s, id, ok, c, ch = []) {
  const d = s.docs.find(x => x.id === id); if (!d || d.status !== 'Submitted' || KINDS[d.kind].by !== s.role) return s;
  const before = Object.fromEntries(Object.keys(d.payload).map(k => [k, s.approved[d.kind][k] ?? null]));
  const n = { ...s, docs: s.docs.map(x => x.id === id ? { ...x, status: ok ? 'Approved' : 'Returned', before: ok ? before : x.before, log: [...x.log, { at: stamp(), by: s.role, a: ok ? 'Approved' : 'Returned', c }] } : x) };
  if (ok) {
    const dr = { ...s.draft[d.kind] }; for (const k in d.payload) if (same(dr[k], d.payload[k])) delete dr[k];
    n.approved = { ...s.approved, [d.kind]: d.kind === 'adj' ? mergeAdj(s.approved.adj, d.payload) : { ...s.approved[d.kind], ...d.payload } }; n.draft = { ...s.draft, [d.kind]: dr };
  }
  let z = log(n, (ok ? 'Approved ' : 'Returned ') + id, d.title, { w: c }); if (ok) for (const x of ch.slice(0, 20)) z = log(z, 'Plan value changed, ' + id, x.d, { o: x.o, n: x.n, w: d.note }); return z;
}
export const publish = (s, id) => log({ ...s, docs: s.docs.map(x => x.id === id ? { ...x, status: 'Published', log: [...x.log, { at: stamp(), by: s.role, a: 'Exported', c: '' }] } : x) }, 'Exported ' + id, 'Approved plan saved as CSV');
export const planNo = s => (E.SET.plan0 || 1) + s.docs.filter(d => d.status === 'Approved' || d.status === 'Published').length;
// one key per share rule: mp material and plant, mg material and programme, m material, c category
export const polOf = k => { const i = k.indexOf(':'), lv = k.slice(0, i), [a, b] = k.slice(i + 1).split('|'); return lv === 'c' ? { lv, m: null, c: a, p: null, g: null } : { lv, m: E.matById[a], c: E.matById[a]?.c, p: lv === 'mp' ? b : null, g: lv === 'mg' ? b : null }; };
export const polWhere = k => { const o = polOf(k); return o.p ? E.plantById[o.p]?.n || o.p : o.g ? E.PROGRAMMES.find(x => x.id === o.g)?.n : 'All plants'; };
export const catOf = (kind, k, v) => kind === 'policies' ? polOf(k).c : kind === 'budget' ? k.split('|')[0] : kind === 'requests' ? v?.c : ['demand', 'decisions', 'capacity', 'prices'].includes(kind) ? E.matById[k.split('|')[0]]?.c : null;
const clashText = c => `${E.matName(E.matById[c.m])} at ${E.plantById[c.p].n}: a plant rule and a programme rule have the same priority. Give one of them a higher priority.`;
export const breaks = (m, t, ctx, v) => { const o = []; for (const r of E.allocMonth(m, t, ctx, v).rows) { const n = E.supById[r.s].n; if (r.moqBreak) o.push(`${n} is below the minimum order of ${m.moq}`); if (r.packBreak) o.push(`${n} is not a multiple of the pack size ${m.pack}`); if (r.belowOpen) o.push(`${n} gets less than is already on order`); } return o; };
// what stops an approval or an export
export function blockers(s, d) {
  const e = [], cx = { ...s.approved, [d.kind]: { ...s.approved[d.kind], ...d.payload } };
  if (d.kind === 'policies') for (const p of Object.values(d.payload)) e.push(...E.checkPolicy(p));
  if (d.kind === 'policies' || d.kind === 'decisions') e.push(...E.clashes(cx).map(clashText));
  if (d.kind === 'decisions') for (const [k, v] of Object.entries(d.payload)) { const [id, t] = k.split('|'), m = E.matById[id], a = E.allocMonth(m, +t, s.approved, v), n = E.matName(m); if (a.rows.some(r => r.over)) e.push(`${n}: a supplier is above what it can make.`); if (a.excess > 0) e.push(`${n}: more is allocated than needed.`); if (v?.manual && !String(d.note || s.notes[k] || '').trim()) { const b = breaks(m, +t, s.approved, v); if (b.length) e.push(`${n}: ${b[0]}. Write the reason first.`); } }
  if (d.kind === 'formula') { const r = d.payload.rod; if (![r.lme, r.fac, r.fx].every(x => x > 0) || [r.prem, r.chg, r.rate, r.days].some(x => !(x >= 0))) e.push('LME, factor and exchange rate must be above zero, the rest cannot be negative.'); }
  return e;
}
export function planBlocks(s) { // an approved plan with an open blocking problem cannot be exported
  const e = E.clashes(s.approved).map(clashText); for (const [k, v] of Object.entries(s.approved.decisions)) { if (!v) continue; const [id, t] = k.split('|'), a = E.allocMonth(E.matById[id], +t, s.approved); if (a.rows.some(r => r.over)) e.push(`${E.matName(E.matById[id])}, ${E.mLabel(+t)}: a supplier is above what it can make now.`); if (a.excess > 0) e.push(`${E.matName(E.matById[id])}, ${E.mLabel(+t)}: more is allocated than needed.`); } return e;
}
/* plan = engine result plus approved one-off needs for indirect and CAPEX */
export const NEEDS = {}; E.onInit(() => { for (const k in NEEDS) delete NEEDS[k]; });
export function calc(ctx = {}) { const R = E.compute(ctx), L = Object.entries(ctx.requests || {}).filter(([, v]) => v); if (!L.length) return R; for (const [id, v] of L) { NEEDS[id] = v; R.facts.push({ st: v.st, c: v.st === 'CAPEX' ? 'CAPEX' : v.c, m: id, p: v.p, s: v.s, t: v.t, q: null, label: v.n, open: 0, unc: v.v, plan: v.v, src: 'plan' }); } return R; }
/* copper rod formula: every approved version is kept with its start month */
export const rodVers = s => [{ v: 1, from: E.ROD0?.from ?? E.FY0, r: ROD0, by: 'data', at: (E.ROD0?.at || E.TODAY.toISOString().slice(0, 10)) + 'T06:00:00.000Z', why: E.ROD0?.why || '' }, ...s.docs.filter(d => d.kind === 'formula' && /Approved|Published/.test(d.status)).map(d => ({ id: d.id, from: d.payload.rod.from ?? 21, r: d.payload.rod, by: 'head', at: d.log.find(l => l.a === 'Approved').at, why: d.note })).sort((a, b) => a.at.localeCompare(b.at)).map((x, i) => ({ ...x, v: i + 2 }))];
export const rodFor = (s, t) => rodVers(s).filter(x => x.from <= t).pop() || rodVers(s)[0];
export const verOf = (s, kind, key) => 1 + s.docs.filter(d => d.kind === kind && /Approved|Published/.test(d.status) && key in d.payload).length;

// scenario = approved plan + levers, never saved into the plan
export function scenCtx(base, p) {
  const c = E.scenarioCtx(base, p); if (!p.mv || !p.mvM || !p.mvS) return c;
  const pol = movedPolicy(base, p); return pol ? { ...c, policies: { ...base.policies, ['m:' + p.mvM]: pol } } : c;
}
export function movedPolicy(base, p) {
  const m = E.matById[p.mvM], cur = m && E.policyFor(m, null, 21, base); if (!cur || !cur.rows.some(r => r.s === p.mvS)) return null; const { scope, key, ambiguous, left, ...pol } = cur;
  const from = [...pol.rows].filter(r => r.s !== p.mvS).sort((a, b) => b.target - a.target)[0]; if (!from) return null; const pts = Math.min(p.mv, from.target);
  return { ...pol, rows: pol.rows.map(r => r.s === p.mvS ? { ...r, target: r.target + pts, max: Math.max(r.max, r.target + pts) } : r.s === from.s ? { ...r, target: r.target - pts, min: Math.min(r.min, r.target - pts) } : r) };
}
