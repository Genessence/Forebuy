// Forebuy calculation engine. Pure functions, no DOM. Every number on screen comes from here.
import { loadDb, monthOfDate, setHelp } from './db.js';

export const T0 = 0, HIST_END = 19, NOW = 20, END = 31, MAY = 13, FY0 = 12, FY1 = 23;
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const mLabel = t => `${MN[(t + 3) % 12]}-${25 + Math.floor((t + 3) / 12)}`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const PERIODS = [
  { id: 'FY', n: 'FY 2026-27', ts: range(12, 23) },
  { id: 'Q1', n: 'Q1 (Apr-Jun 26)', ts: range(12, 14) }, { id: 'Q2', n: 'Q2 (Jul-Sep 26)', ts: range(15, 17) },
  { id: 'Q3', n: 'Q3 (Oct-Dec 26)', ts: range(18, 20) }, { id: 'Q4', n: 'Q4 (Jan-Mar 27)', ts: range(21, 23) },
  { id: 'R12', n: 'Rolling 12 months', ts: range(20, 31) },
  ...range(12, 31).map(t => ({ id: 'M' + t, n: mLabel(t), ts: [t] })),
];
export const periodOf = id => PERIODS.find(p => p.id === id) || PERIODS[0];
const sum = (a, f = x => x) => { let n = 0; for (const x of a) n += f(x); return n; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const FAMILIES = { Metals: '#2457E6', Components: '#F2A100', Polymers: '#0B9E86', Packaging: '#7A55D6', Indirect: '#D9632A', CAPEX: '#12A5C9' };

/* ---------- records ----------
   Nothing below is typed in. init() rebuilds every list from the stored records, and runs again after each change. */
export let DB, COMMODITIES = {}, PLANTS = [], plantById = {}, SUPPLIERS = [], supById = {}, INDICES = [], idxById = {}, CONTROL = {}, CONTROL_NOW = {}, EXAMPLE = '', MATERIALS = [], matById = {}, PROGRAMMES = [], ENTITIES = [], IND = [], INDIRECT_CATS = [], PROJECTS = [], ROD0 = {}, LANES = [], AGREEMENTS = [], PAIRS = [], SET = {}, TODAY = new Date(), seedOutlook = {}, OUTLOOK_IDS = [], LINE_COUNT = 0, FIRST_OPEN = {};
let ACTUALS = [], NONDIRECT = { facts: [], bud: [] }, DIRECT_BUDGET = [], ORDERS = new Map(), RECV = new Map(), COMING = new Map(), DEM = new Map(), NET = new Map(), USE = new Map(), BYMAT = new Map(), BOMS = new Map(), FGN = {}, firstKnown = {};
const subs = []; export const onInit = f => { subs.push(f); f(); };
export const famOf = c => COMMODITIES[c]?.f || (c === 'CAPEX' ? 'CAPEX' : 'Indirect');
export const programmeOf = p => plantById[p]?.pg || null;
export const entityOf = p => plantById[p]?.ent || '';
export const dayText = (d, y) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}), timeZone: 'UTC' });
export const addDays = (d, n) => new Date(+new Date(d) + n * 864e5);
const by = (L, k) => { const o = new Map(); for (const x of L) { const a = o.get(x[k]); if (a) a.push(x); else o.set(x[k], [x]); } return o; };
const tidy = x => x.replace(/\s*,\s*(?=[A-Za-z])/g, ', ').replace(/\s+/g, ' ').replace(/[\s,:;(\-]+$/, '').trim();
export const matName = m => m.nm || (m.nm = m.sp && !m.d.includes(m.sp) && m.sp !== 'None' ? tidy(`${m.d}, ${m.sp}`) : tidy(m.d));

export function init(db) {
  DB = db; SET = Object.fromEntries(db.settings.map(x => [x.id, x.v])); TODAY = new Date(SET.today); FIRM = [SET.firm0 / 100, SET.firm1 / 100, SET.firm2 / 100];
  ROD0 = db.formulas[0]; LANES = db.lanes; AGREEMENTS = db.agreements; PAIRS = db.pairs; PROGRAMMES = db.programmes; ENTITIES = db.entities; PLANTS = db.plants; plantById = Object.fromEntries(PLANTS.map(p => [p.id, p]));
  SUPPLIERS = db.suppliers.map(x => ({ ...x })); supById = Object.fromEntries(SUPPLIERS.map(x => [x.id, x]));
  { const c = {}; for (const x of SUPPLIERS) { const k = x.n.toLowerCase(); (c[k] || (c[k] = [])).push(x); } for (const g of Object.values(c)) if (g.length > 1) { const u = new Set(g.map(x => (x.city || '').toLowerCase())).size === g.length; for (const x of g) x.n += ` (${u && x.city ? x.city : x.id})`; } }
  COMMODITIES = Object.fromEntries(db.categories.map(c => [c.id, { f: c.f, idx: c.idx || null, w: (c.w || 0) / 100, fx: (c.fx || 0) / 100, rod: !!c.rod }]));
  const RD = by(db.readings, 'i'); INDICES = db.indices.map(i => { const L = (RD.get(i.id) || []).slice().sort((a, b) => a.d < b.d ? -1 : 1), g = {}; for (const x of L) { const t = monthOfDate(x.d); if (t >= 0 && t <= HIST_END) (g[t] || (g[t] = [])).push(x.v); } const d = L.filter(x => !x.avg); return { ...i, d: (d.length ? d : L).map(x => [x.d, x.v]), m: range(0, HIST_END).map(t => g[t] ? sum(g[t]) / g[t].length : null) }; });
  idxById = Object.fromEntries(INDICES.map(i => [i.id, i])); firstKnown = Object.fromEntries(INDICES.map(i => [i.id, i.m.find(x => x != null) ?? i.d[0]?.[1] ?? null]));
  seedOutlook = Object.fromEntries(INDICES.filter(i => i.m3 != null && i.m6 != null).map(i => [i.id, { m3: i.m3, m6: i.m6, lo: i.lo ?? Math.min(i.m3, i.m6), hi: i.hi ?? Math.max(i.m3, i.m6), note: i.note || '' }])); OUTLOOK_IDS = Object.keys(seedOutlook);
  const RC = by(db.receipts, 'm'), LK = by(db.links, 'm'), DM = by(db.demand, 'm'), BM = by(db.boms, 'm'); FGN = Object.fromEntries(db.products.map(x => [x.id, x.n])); BOMS = BM; BYMAT = RC;
  USE = new Map(db.usage.map(x => [x.m + '|' + x.t, x.q])); DEM = new Map(db.demand.map(x => [x.id, x])); NET = new Map(); RECV = new Map(); FIRST_OPEN = {}; ORDERS = new Map(db.orders.filter(o => o.q > 0).map(o => [o.id, { q: o.q, pr: o.r }]));
  const cells = new Map(); LINE_COUNT = 0;
  for (const x of db.receipts) { const t = monthOfDate(x.d), k = x.m + '|' + x.p + '|' + x.s + '|' + t; let c = cells.get(k); if (!c) cells.set(k, c = { m: x.m, p: x.p, s: x.s, t, q: 0, po: 0, pv: 0, a: 0, inv: 0, ret: 0, retV: 0, n: 0, mrn: 0 }); const nq = x.q - (x.ret || 0), a = nq * x.r; c.q += nq; c.po += x.poq; c.pv += x.poq * x.r; c.a += a; c.inv += a * (x.iv ?? 100) / 100; c.ret += x.ret || 0; c.retV += (x.ret || 0) * x.r; c.n++; if (x.src !== 'Simulated') c.mrn++; if (x.src === 'MRN') LINE_COUNT++; }
  MATERIALS = db.materials.map((x, i) => { const m = { ...x, i, gross: !!x.gross, f: famOf(x.c), pack: x.pack || 1, moq: x.moq || 0, pl: {}, sp0: {}, tot: 0, amt: 0, p0: {}, ps: {} };
    const L = RC.get(x.id) || [], lk = LK.get(x.id) || []; m.links = lk; m.elig = lk.map(l => l.s); m.tg = lk.map(l => l.share);
    for (const y of L) { if (monthOfDate(y.d) !== MAY) continue; const q = y.q - (y.ret || 0), a = q * y.r; m.tot += q; m.amt += a; m.pl[y.p] = (m.pl[y.p] || 0) + q; const s = m.sp0[y.s] || (m.sp0[y.s] = { q: 0, a: 0 }); s.q += q; s.a += a; }
    for (const s in m.sp0) { const v = m.sp0[s]; if (v.q > 0 && v.a > 0) m.p0[s] = v.a / v.q; } m.out = Object.keys(m.p0).filter(s => !m.elig.includes(s));
    for (const s of new Set(L.map(y => y.s))) if (m.p0[s] == null) { let q = 0, a = 0; for (const y of L) if (y.s === s && y.q > 0 && y.r > 0) { q += y.q; a += y.q * y.r / (m.fixed ? 1 : factor(m.c, monthOfDate(y.d))); } if (q > 0) m.p0[s] = a / q; }
    for (const l of lk) if (l.price != null) m.p0[l.s] = l.price; const w = lk.filter(l => m.p0[l.s] != null), ws = sum(w, l => l.share), all = Object.values(m.p0); m.pAvg = m.tot > 0 && m.amt > 0 ? m.amt / m.tot : ws > 0 ? sum(w, l => m.p0[l.s] * l.share) / ws : all.length ? sum(all) / all.length : 0; m.priced = m.pAvg > 0;
    const D = DM.get(x.id) || []; for (const p of new Set(D.map(y => y.p))) { if (m.gross) { const N = netRows(x.id, p); NET.set(x.id + '|' + p, N); m.ps[p] = sum(N, y => y.net); } else m.ps[p] = sum(D, y => y.p === p ? y.q || 0 : 0); }
    m.lvQ = sum(Object.values(m.ps)); for (const p in m.ps) m.ps[p] = m.lvQ > 0 ? m.ps[p] / m.lvQ : 1 / Object.keys(m.ps).length; m.level = m.lvQ * m.pAvg; return m; });
  matById = Object.fromEntries(MATERIALS.map(m => [m.id, m])); EXAMPLE = (MATERIALS.find(m => m.demo) || MATERIALS[0])?.id || '';
  ACTUALS = []; for (const c of cells.values()) { const m = matById[c.m]; if (!m) continue; ACTUALS.push({ st: 'Direct', c: m.c, m: c.m, p: c.p, s: c.s, t: c.t, q: c.q, poQ: c.po, pr: c.po ? c.pv / c.po : 0, grn: c.a, inv: c.inv, src: c.mrn ? 'mrn' : 'sim', n: c.n, ...(c.ret ? { ret: c.ret, retV: c.retV } : {}) }); if (c.t === NOW) RECV.set(c.m + '|' + c.s, (RECV.get(c.m + '|' + c.s) || 0) + c.q); }
  COMING = new Map(); { const add = (k, s) => { const x = COMING.get(k); if (x) x.add(s); else COMING.set(k, new Set([s])); }; for (const k of ORDERS.keys()) { const [m, s, t] = k.split('|'); add(m + '|' + t, s); } for (const k of RECV.keys()) { const [m, s] = k.split('|'); add(m + '|' + NOW, s); } }
  DIRECT_BUDGET = db.budgets.filter(b => matById[b.m]).map(b => ({ st: 'Direct', c: matById[b.m].c, m: b.m, p: b.p, t: b.t, q: b.q, pb: b.r, val: b.q * b.r }));
  const CS = by(db.costs, 'i'), facts = [], bud = []; const cost = (x, st, c, label) => { for (const k of CS.get(x.id) || []) { const b = { st, c, m: x.id, p: x.p, s: x.s, t: k.t, q: null, label }; if (k.a) facts.push({ ...b, grn: k.a, inv: k.a * (k.iv ?? 100) / 100, src: 'sim' }); if (k.open || k.unc) facts.push({ ...b, plan: (k.open || 0) + (k.unc || 0), open: k.open || 0, unc: k.unc || 0, src: 'plan' }); if (st === 'Indirect' && k.bud) bud.push({ st, c, m: x.id, p: x.p, t: k.t, val: k.bud }); } };
  IND = db.indirect.map(x => { cost(x, 'Indirect', x.cat, x.it); const L = CS.get(x.id) || []; return { ...x, a: L.find(k => k.t === MAY)?.a || 0, n: L.filter(k => k.a).length, recurring: !!x.rec }; }); INDIRECT_CATS = [...new Set(IND.map(x => x.cat))];
  const MS = by(db.milestones, 'w'); PROJECTS = db.projects.map(w => { cost(w, 'CAPEX', 'CAPEX', w.n); const M = {}; for (let t = FY0; t <= FY1; t++) M[t] = { act: 0, open: 0, unc: 0 }; for (const k of CS.get(w.id) || []) if (M[k.t]) M[k.t] = { act: k.a || 0, open: k.open || 0, unc: k.unc || 0 }; const V = Object.values(M), po = sum(V, x => x.act + x.open), extra = sum(V, x => x.unc), all = po + extra, span = w.end - w.start + 1;
    for (let t = FY0; t <= FY1; t++) { const x = M[t], v = all ? w.budget * (x.act + x.open + x.unc) / all : t >= w.start && t <= w.end ? w.budget / span : 0; if (v) bud.push({ st: 'CAPEX', c: 'CAPEX', m: w.id, p: w.p, t, val: v }); }
    return { ...w, po, extra, M, may: M[MAY].act, n14: V.filter(x => x.act).length, ms: (MS.get(w.id) || []).slice().sort((a, b) => a.i - b.i).map(x => ({ n: x.n, t: x.t, plan: x.plan || 0, done: !!x.done, id: x.id })) }; }); NONDIRECT = { facts, bud };
  { const L = db.receipts.filter(x => x.src === 'MRN'), v = sum(L, x => x.q * x.r); CONTROL = db.ctl; CONTROL_NOW = { now: [L.length, v], edited: L.filter(x => x.ed).length, removed: db.ctl.loaded[0] - L.length, diff: v - db.ctl.loaded[1], added: db.receipts.filter(x => x.src === 'Added here').length }; }
  for (const f of subs) f();
}
// The market prices that some category follows. Scenarios offer exactly these.
export const drivers = () => INDICES.filter(i => i.id !== 'fx' && Object.values(COMMODITIES).some(c => c.idx === i.id));
setHelp({ base: (db, m, s) => db === DB ? matById[m]?.p0[s] : null, net: (db, m, p, t) => db === DB ? NET.get(m + '|' + p)?.[t - NOW]?.net : null });
// Receipts behind a figure. t is optional, without it the reference month is used.
const line = x => ({ ...x, day: +x.d.slice(8), mrn: x.no, pr: x.fr ?? x.r, rate: x.r, a: x.q * x.r, cur: x.fr != null ? x.cur : 'INR' });
export const receiptsFor = (id, p, s, t) => (BYMAT.get(id) || []).filter(x => (!p || x.p === p) && (!s || x.s === s) && (t == null || monthOfDate(x.d) === t)).map(line);
export const linesFor = (mi, p, s, t = MAY) => receiptsFor(typeof mi === 'number' ? MATERIALS[mi]?.id : mi, p, s, t);

/* ---------- market ---------- */
export const latest = id => { const d = idxById[id]?.d; return d?.length ? d[d.length - 1][1] : null; };
export function idxAt(id, t, outlook = seedOutlook, shock) {
  const ix = idxById[id]; if (!ix) return null; let v; if (t <= HIST_END) { v = ix.m[t]; for (let k = t - 1; v == null && k >= 0; k--) v = ix.m[k]; return v ?? firstKnown[id]; }
  const o = outlook?.[id] || seedOutlook[id], now = o?.now ?? latest(id);
  if (!o) v = now; else if (t <= 23) v = now + (o.m3 - now) * (t - 20) / 3; else if (t <= 26) v = o.m3 + (o.m6 - o.m3) * (t - 23) / 3; else v = o.m6;
  return v * (1 + (shock?.[id] || 0) / 100);
}
const ratio = (a, b) => a > 0 && b > 0 ? a / b : 1; // no reading, no movement
// One month contract lag. Reference month is Apr-26, which priced the May-26 receipts.
export function factor(c, t, outlook, shock, noFx) {
  const k = COMMODITIES[c]; if (!k) return 1; const L = t - 1 < 0 ? 0 : t - 1;
  const fx = noFx ? 1 : ratio(idxAt('fx', L, outlook, shock), idxAt('fx', 12));
  const ix = k.idx ? ratio(idxAt(k.idx, L, outlook, shock), idxAt(k.idx, 12)) : 1;
  return k.idx ? 1 + k.w * (ix * (k.fx && k.w ? 1 + (fx - 1) * (k.fx / k.w > 1 ? 1 : k.fx / k.w) : 1) - 1) : 1 + k.fx * (fx - 1);
}
export function priceOf(m, s, t, ctx = {}) {
  const base = m.p0[s] ?? m.pAvg; const f = m.fixed ? 1 : factor(m.c, t, ctx.outlook, ctx.shock);
  const o = ctx.prices?.[m.id + '|' + s]; if (o && t >= NOW) return o * (1 + (ctx.pricePct || 0) / 100);
  return base * f * (m.fixed ? 1 : rodEffect(m.c, t, ctx)) * (t >= NOW ? (1 + (ctx.pricePct || 0) / 100) * (1 + (supById[s]?.imp ? (ctx.freightPct || 0) : 0) / 100) : 1);
}
// An approved change of premium, factor, charges or interest moves the metal part of the price. LME and the dollar are already in the market outlook, so they are not counted twice.
export function rodEffect(c, t, ctx) { const k = COMMODITIES[c], n = ctx.formula?.rod; if (!k?.rod || !n || t < NOW || t < (n.from ?? NOW)) return 1; const a = rodPrice(ROD0).total, b = rodPrice({ ...n, lme: ROD0.lme, fx: ROD0.fx }).total; return a > 0 && b > 0 ? 1 + k.w * (b / a - 1) : 1; }
// Which trade agreement covers a country. null = none, standard duty.
export const agreementFor = cty => { const z = String(cty || '').trim().toLowerCase(); return z ? AGREEMENTS.find(a => a.who.toLowerCase().split(',').some(w => w.trim() === z)) || null : null; };
// Copper rod formula from the supplied workbook
export function rodPrice({ lme, prem, fac, fx, chg, rate, days }) { const net = ((lme + prem) * fac * fx + chg) / 1000; const int = net * rate / 100 * days / 365; return { net, int, total: net + int }; }

/* ---------- history and demand ---------- */
export function histQty(m, t) { // closed months: last year from the usage table, this year from receipts. null = no record
  if (t < FY0) return USE.get(m.id + '|' + t) ?? null; const L = BYMAT.get(m.id); if (!L) return null; let q = null; for (const x of L) if (monthOfDate(x.d) === t) q = (q || 0) + x.q - (x.ret || 0); return q == null ? null : Math.max(0, q);
}
function netRows(id, p) { // gross to net, month by month, nothing counted twice
  const rows = []; let stock = null; for (let t = NOW; t <= END; t++) { const d = DEM.get(id + '|' + p + '|' + t) || {}, gross = d.gross || 0, ss = d.ss || 0, avail = d.stock ?? stock ?? 0, rec = d.rec || 0, int = d.int || 0, net = Math.max(0, gross + ss - avail - rec - int); stock = Math.max(0, avail + rec + int + net - gross); rows.push({ t, gross, ss, avail, rec, int, net, close: stock }); } return rows;
}
export const netting = (m, p) => NET.get(m.id + '|' + p) || netRows(m.id, p);
export function baseDemand(m, p, t) { // approved SAP/PPC baseline before any portal revision
  if (t < NOW || t > END) return 0; if (m.gross) return NET.get(m.id + '|' + p)?.[t - NOW]?.net || 0; return DEM.get(m.id + '|' + p + '|' + t)?.q || 0;
}
export function demandOf(m, p, t, ctx = {}) {
  const o = ctx.demand?.[m.id + '|' + p + '|' + t]; const b = o ?? baseDemand(m, p, t);
  const a = (ctx.adj?.dem?.[m.c] || 0) + (ctx.adj?.dem?.all || 0); return a ? Math.round(b * (1 + a / 100)) : b;
}
export const plantsFor = (m, ctx) => { const o = new Set(Object.keys(m.ps)); if (ctx?.demand) for (const k in ctx.demand) if (k.startsWith(m.id + '|')) { const p = k.split('|')[1]; if (plantById[p]) o.add(p); } return [...o]; };
export const demandTotal = (m, t, ctx, plant) => plant && plant !== 'all' ? demandOf(m, plant, t, ctx) : sum(plantsFor(m, ctx), p => demandOf(m, p, t, ctx));
let FIRM = [1, 0, 0]; export const firmShare = t => FIRM[t - NOW] || 0;

export function forecast(m, method = 'seasonal', win = 3) {
  const h = range(0, HIST_END).map(t => histQty(m, t)); const known = h.filter(x => x != null).length;
  const g = () => { const a = [], b = []; for (let t = 14; t <= HIST_END; t++) if (h[t] != null && h[t - 12] != null) { a.push(h[t]); b.push(h[t - 12]); } return b.length ? clamp(sum(a) / sum(b), .6, 1.6) : 1; };
  const at = (t, arr, gr) => method === 'seasonal' ? (arr[t - 12] == null ? null : arr[t - 12] * gr) : (() => { const w = arr.slice(Math.max(0, t - win), t).filter(x => x != null); return w.length ? sum(w) / w.length : null; })();
  const early = h[0] && h[1] && h[12] != null && h[13] != null ? clamp((h[12] + h[13]) / (h[0] + h[1]), .5, 2) : 1; const errs = []; const sq = []; for (let t = 14; t <= HIST_END; t++) { const f = at(t, h, early); if (f != null && h[t]) { errs.push(Math.abs(f - h[t]) / h[t]); sq.push((f - h[t]) ** 2); } }
  const gr = g(), ext = [...h]; const out = []; for (let t = NOW; t <= END; t++) { const f = at(t, ext, gr); ext[t] = f; out.push(f == null ? null : Math.round(f)); }
  return { hist: h, out, mape: errs.length ? sum(errs) / errs.length : null, rmse: sq.length ? Math.sqrt(sum(sq) / sq.length) : null, growth: gr, n: known };
}

/* ---------- policy, capacity, allocation ---------- */
export function seedPolicy(m) { return { type: m.rule || 'fixed', basis: m.basis || 'qty', from: 12, to: 31, prio: 1, rows: m.links.map(l => ({ s: l.s, target: l.share, min: l.min ?? 0, max: l.max ?? 100 })) }; }
export const noOwnRule = m => !!m.catRule; // these follow the category rule until they get their own
export const RULE_LEVELS = [['mp', 'Material and plant'], ['mg', 'Material and customer programme'], ['m', 'Material'], ['c', 'Category']];
export function suppliersOfCategory(c) { const o = new Set(); for (const m of MATERIALS) if (m.c === c && !m.demo) m.elig.forEach(s => o.add(s)); return [...o]; }
export function clashes(ctx = {}) { const P = ctx.policies || {}, o = []; for (const k of Object.keys(P)) { if (!k.startsWith('mp:')) continue; const [mid, p] = k.slice(3).split('|'), g = 'mg:' + mid + '|' + programmeOf(p), a = P[k], b = P[g]; if (a && b && (a.prio || 1) === (b.prio || 1) && a.from <= b.to && b.from <= a.to) o.push({ m: mid, p, keys: [k, g] }); } return o; }
export function policyFor(m, p, t, ctx = {}) { // most specific active rule wins, never blended
  const P = ctx.policies || {}, on = r => r && t >= r.from && t <= r.to;
  const g = p && p !== 'all' ? programmeOf(p) : null, ka = 'mp:' + m.id + '|' + p, kg = 'mg:' + m.id + '|' + g; const a = P[ka], c = g ? P[kg] : null;
  // a plant rule and a programme rule are equally specific: the priority number decides, a tie is flagged for review
  if (on(a) && on(c)) { const pa = a.prio || 1, pc = c.prio || 1, w = pc < pa ? c : a; return { ...w, scope: w === a ? 'Material and plant' : 'Material and customer programme', key: w === a ? ka : kg, ambiguous: pa === pc }; }
  if (on(a)) return { ...a, scope: 'Material and plant', key: ka }; if (on(c)) return { ...c, scope: 'Material and customer programme', key: kg };
  const b = P['m:' + m.id]; if (on(b)) return { ...b, scope: 'Material', key: 'm:' + m.id };
  if (noOwnRule(m)) { const k = 'c:' + m.c, z = P[k]; if (on(z)) return { ...z, rows: z.rows.filter(x => m.elig.includes(x.s)), left: z.rows.filter(x => !m.elig.includes(x.s)).map(x => x.s), scope: 'Category', key: k + '|' + m.id }; return { ...seedPolicy(m), scope: 'Category', key: 'm:' + m.id }; }
  return { ...seedPolicy(m), scope: 'Material', key: 'm:' + m.id };
}
export function checkPolicy(r) {
  const e = []; if (!r.rows.length) e.push('Add at least one supplier.'); if (new Set(r.rows.map(x => x.s)).size !== r.rows.length) e.push('The same supplier appears twice.');
  if (r.from > r.to) e.push('The start month is after the end month.');
  if (r.rows.some(x => [x.target, x.min, x.max].some(v => v < 0 || v > 100 || !Number.isFinite(v)))) e.push('Shares must be between 0 and 100.');
  if (r.type === 'fixed') { const s = sum(r.rows, x => x.target); if (Math.abs(s - 100) > .001) e.push(`Fixed targets add up to ${+s.toFixed(2)}%. They must total 100%.`); }
  else { const a = sum(r.rows, x => x.min), b = sum(r.rows, x => x.max); if (a > 100) e.push(`Minimum shares add up to ${a}%, above 100%.`); if (b < 100) e.push(`Maximum shares add up to ${b}%, below 100%.`); if (r.rows.some(x => x.min > x.max)) e.push('A minimum is above its maximum.'); }
  for (const k of ['minQ', 'minOT']) if (r[k] != null && r[k] !== '' && !(r[k] >= 0 && r[k] <= 100)) e.push('Quality and on time limits must be between 0 and 100.');
  if (r.prio != null && !(Number.isInteger(+r.prio) && +r.prio >= 1)) e.push('Priority must be a whole number from 1.');
  return e;
}
export function capacityOf(m, s, t, ctx = {}) {
  const o = ctx.capacity?.[m.id + '|' + s + '|' + t] ?? ctx.capacity?.[m.id + '|' + s]; const l = m.links.find(x => x.s === s); let c = o != null ? o : l ? l.cap || 0 : 0; if (supById[s]?.blk) return 0;
  const cut = ctx.capPct; if (cut && (!cut.s || cut.s === s)) c = c * (1 + cut.pct / 100); return Math.max(0, Math.round(c));
}
// Deterministic and explainable. Returns unmet demand rather than pretending it is covered.
export function allocate({ D, rows, type, basis, pack = 1, moq = 0, mode, redistribute, manual, minQ, minOT }) {
  const R = rows.map(r => { const z = { ...r, tq: 0, q: 0, why: '', block: '' }; if (minQ && r.quality != null && r.quality < +minQ) z.block = `Quality ${r.quality}% is below the ${minQ}% limit`; else if (minOT && r.onTime != null && r.onTime < +minOT) z.block = `On time ${r.onTime}% is below the ${minOT}% limit`; if (z.block) { z.verified = r.cap; z.cap = 0; } return z; }); const pk = x => Math.floor(x / pack + 1e-9) * pack; const n = R.length; const fixed = (mode || type) === 'fixed';
  if (D <= 0 || !n) return { rows: R.map(r => ({ ...r, share: 0, dev: 0, vs: 0, vt: 0 })), unmet: Math.max(0, D), D, excess: 0, spend: 0, targetSpend: 0, roundRes: 0 };
  const shares = basis === 'value' ? (() => { const w = R.map(r => r.target / (r.price || 1)); const t = sum(w) || 1; return w.map(x => x / t); })() : R.map(r => r.target / 100);
  R.forEach((r, i) => { r.tq = Math.floor(D * shares[i] / pack + 1e-9) * pack; }); { const b = R.reduce((a, x) => x.tq > a.tq ? x : a, R[0]); b.tq += pk(D - sum(R, x => x.tq)); if (sum(rows, x => x.target) < 99.999 && fixed && basis !== 'value') b.tq = pk(D * b.target / 100); }
  if (manual) { R.forEach(r => { r.q = Math.max(0, +manual[r.s] || 0); r.why = 'Entered by hand'; }); }
  else if (fixed) {
    R.forEach(r => { r.q = Math.min(r.tq, r.cap); if (r.q < r.tq) r.why = 'Held at verified capacity'; });
    if (redistribute) { let gap = D - sum(R, x => x.q); for (const r of [...R].sort((a, b) => a.price - b.price)) { if (gap <= 0) break; const add = pk(Math.min(gap, r.cap - r.q)); if (add > 0) { r.q += add; gap -= add; r.why = 'Took extra volume within capacity'; } } }
  } else {
    R.forEach(r => { r.q = Math.min(Math.floor(D * r.min / 100 / pack) * pack, r.cap); r.why = 'Minimum share'; }); let gap = D - sum(R, x => x.q);
    for (const r of [...R].sort((a, b) => a.price - b.price)) { if (gap <= 0) break; const lim = Math.min(r.cap, Math.floor(D * r.max / 100)); const add = pk(Math.min(gap, Math.max(0, lim - r.q))); if (add > 0) { r.q += add; gap -= add; r.why = r.q >= r.cap ? 'Filled to capacity on cost' : 'Filled on lowest cost'; } }
  }
  if (!manual) for (const r of R) if (r.q > 0 && r.q < moq) { // below the minimum order: place it elsewhere when the rule allows it, otherwise leave it open
    let g = r.q; r.q = 0; r.why = `Below the minimum order of ${moq}`; if (!fixed || redistribute) for (const o of [...R].filter(x => x !== r && x.q >= moq).sort((a, b) => a.price - b.price)) { const lim = fixed ? o.cap : Math.min(o.cap, pk(D * o.max / 100)); const add = pk(Math.min(g, Math.max(0, lim - o.q))); if (add > 0) { o.q += add; g -= add; } } }
  R.forEach(r => { if (r.block) r.why = r.block; });
  const tot = sum(R, x => x.q), val = sum(R, x => x.q * x.price), tval = sum(R, x => x.tq * x.price); R.forEach(r => { r.over = r.q > r.cap; r.moqBreak = r.q > 0 && r.q < moq; r.packBreak = Math.abs(r.q - pk(r.q)) > 1e-6; r.belowOpen = (r.open || 0) > r.q; r.vs = val ? r.q * r.price / val * 100 : 0; r.vt = tval ? r.tq * r.price / tval * 100 : 0; r.share = D ? r.q / D * 100 : 0; r.dev = r.share - (D ? r.tq / D * 100 : 0); });
  return { rows: R, D, roundRes: D - pk(D), unmet: Math.max(0, D - tot), excess: Math.max(0, tot - D), spend: sum(R, r => r.q * r.price), targetSpend: sum(R, r => r.tq * r.price) };
}
// hand-entered totals are shared between plants with different rules by their demand
function splitManual(man, m, t, ctx, groups, g) { const L = Object.values(groups); if (L.length === 1) return man; const d = x => sum(x.ps, p => demandOf(m, p, t, ctx)), o = {}; for (const s in man) { const has = L.filter(x => x.pol.rows.some(r => r.s === s)), T = sum(has, d) || 1; if (!has.includes(g)) continue; const i = has.indexOf(g); o[s] = i === has.length - 1 ? man[s] - sum(has.slice(0, -1), x => Math.round(man[s] * d(x) / T)) : Math.round(man[s] * d(g) / T); } return o; }
// Orders and receipts above a supplier's share, or with a supplier outside the rule, cover what nobody else can deliver.
export function allocMonth(m, t, ctx = {}, override) { const a = allocShares(m, t, ctx, override); let spare = 0; if (t >= NOW) { const n = {}; for (const r of a.rows) n[r.s] = (n[r.s] || 0) + r.q; for (const s of COMING.get(m.id + '|' + t) || []) spare += Math.max(0, comingQ(m.id, s, t) - (n[s] || 0)); } const by = Math.min(a.unmet || 0, spare); return { ...a, unmet: (a.unmet || 0) - by, byOrder: by, spare: spare - by }; }
const comingQ = (m, s, t) => Math.max(ORDERS.get(m + '|' + s + '|' + t)?.q || 0, t === NOW ? RECV.get(m + '|' + s) || 0 : 0);
function allocShares(m, t, ctx = {}, override) {
  const plants = plantsFor(m, ctx); const groups = {}; for (const p of plants) { const pol = policyFor(m, p, t, ctx); (groups[pol.key] || (groups[pol.key] = { pol, ps: [] })).ps.push(p); }
  const used = {}; const res = []; const dec = override || ctx.decisions?.[m.id + '|' + t] || {};
  for (const g of Object.values(groups).sort((a, b) => (b.pol.key[1] === 'p') - (a.pol.key[1] === 'p'))) {
    const D = sum(g.ps, p => demandOf(m, p, t, ctx));
    const a = allocate({ D, type: g.pol.type, basis: g.pol.basis, pack: m.pack, moq: m.moq, mode: dec.mode || ctx.adj?.mode, redistribute: dec.redistribute ?? ctx.adj?.redistribute, minQ: g.pol.minQ, minOT: g.pol.minOT, manual: dec.manual ? splitManual(dec.manual, m, t, ctx, groups, g) : null, rows: g.pol.rows.map(r => ({ ...r, quality: ratingOf(r.s).q, onTime: ratingOf(r.s).ot, open: Math.round((ORDERS.get(m.id + '|' + r.s + '|' + t)?.q || 0) * D / (sum(plants, p => demandOf(m, p, t, ctx)) || 1)), price: priceOf(m, r.s, t, ctx), cap: Math.max(0, capacityOf(m, r.s, t, ctx) - (used[r.s] || 0)) })) });
    a.rows.forEach(r => used[r.s] = (used[r.s] || 0) + r.q); res.push({ ...a, pol: g.pol, ps: g.ps });
  }
  if (!res.length) { const pol = policyFor(m, null, t, ctx); return { rows: pol.rows.map(r => ({ ...r, price: priceOf(m, r.s, t, ctx), cap: capacityOf(m, r.s, t, ctx), quality: ratingOf(r.s).q, onTime: ratingOf(r.s).ot, open: ORDERS.get(m.id + '|' + r.s + '|' + t)?.q || 0, tq: 0, q: 0, why: '', block: '', share: 0, dev: 0, vs: 0, vt: 0 })), D: 0, unmet: 0, excess: 0, spend: 0, targetSpend: 0, roundRes: 0, pol, groups: [] }; }
  if (res.length === 1) return { ...res[0], groups: res };
  const by = {}; for (const g of res) for (const r of g.rows) { const x = by[r.s] || (by[r.s] = { ...r, q: 0, tq: 0, cap: capacityOf(m, r.s, t, ctx) }); if (x.n) x.open += r.open; x.n = 1; x.q += r.q; x.tq += r.tq; }
  const D = sum(res, r => r.D), rows = Object.values(by).map(r => ({ ...r, share: D ? r.q / D * 100 : 0, target: D ? r.tq / D * 100 : 0, dev: D ? (r.q - r.tq) / D * 100 : 0, over: r.q > r.cap, belowOpen: (r.open || 0) > r.q, vs: r.q * r.price / (sum(Object.values(by), x => x.q * x.price) || 1) * 100 }));
  return { rows, D, unmet: sum(res, r => r.unmet), excess: sum(res, r => r.excess || 0), roundRes: sum(res, r => r.roundRes || 0), ambiguous: res.some(r => r.pol.ambiguous), spend: sum(res, r => r.spend || 0), targetSpend: sum(res, r => r.targetSpend || 0), pol: res[0].pol, groups: res };
}

/* ---------- facts ---------- */
const quarterOf = t => 'Q' + (Math.floor((t - 12) / 3) + 1);

export function compute(ctx = {}) {
  const facts = [...ACTUALS, ...NONDIRECT.facts], short = []; const alloc = {};
  const used = new Set(); for (const m of MATERIALS) for (let t = NOW; t <= END; t++) {
    const a = allocMonth(m, t, ctx), od = [...(COMING.get(m.id + '|' + t) || [])].filter(s => ORDERS.has(m.id + '|' + s + '|' + t)); if (!a.D && !a.rows.some(r => r.q) && !od.length) continue; if (a.D || a.rows.some(r => r.q)) alloc[m.id + '|' + t] = a;
    if (a.unmet > a.D * .001 && (a.unmet >= m.pack || a.unmet > a.D * .02)) short.push({ m: m.id, c: m.c, t, unmet: a.unmet, D: a.D, val: a.unmet * m.pAvg, plants: a.groups.flatMap(g => g.ps) });
    const act = a.groups.filter(g => g.D), need = {}; for (const g of act) for (const r of g.rows) need[r.s] = (need[r.s] || 0) + r.q;
    // what is ordered or received above a supplier's share covers the need planned with the others, so nothing is bought twice
    const still = sum(Object.keys(need), s => Math.max(0, need[s] - comingQ(m.id, s, t))), cut = still > 0 ? Math.max(0, still - a.spare) / still : 1;
    for (const g of act) {
      for (const r of g.rows) { const k = m.id + '|' + r.s + '|' + t, op = ORDERS.get(k); if (!r.q && !op) continue; used.add(k); const gq = need[r.s] || 0, part = gq ? r.q / gq : 1 / act.filter(x => x.rows.some(y => y.s === r.s)).length, got = t === NOW ? Math.max(0, RECV.get(m.id + '|' + r.s) || 0) * part : 0;
        const oq = Math.max(0, (op?.q || 0) * part - got), left = Math.max(0, r.q - got - oq) * cut; if (!oq && !left) continue; // an order counts in full, only need above it is still to be ordered
        for (const p of g.ps) { const sh = demandOf(m, p, t, ctx) / g.D; if (!sh) continue; const o = oq * sh, u = left * sh, ov = o * (op?.pr || 0), uv = u * r.price; facts.push({ st: 'Direct', c: m.c, m: m.id, p, s: r.s, t, q: o + u, open: ov, unc: uv, plan: ov + uv, oq: o, src: 'plan' }); } } }
  }
  for (const [k, op] of ORDERS) { if (used.has(k)) continue; const [mid, s, ts] = k.split('|'), t = +ts, m = matById[mid]; if (!m || t < NOW) continue; const got = t === NOW ? Math.max(0, RECV.get(mid + '|' + s) || 0) : 0, q = Math.max(0, op.q - got), ps = Object.keys(m.ps); if (!q) continue; const L = ps.length ? ps : PLANTS.length ? [PLANTS[0].id] : []; for (const p of L) { const sh = ps.length ? m.ps[p] : 1; if (sh) facts.push({ st: 'Direct', c: m.c, m: mid, p, s, t, q: q * sh, open: q * sh * op.pr, unc: 0, plan: q * sh * op.pr, oq: q * sh, src: 'plan' }); } }
  const adj = ctx.budget || {}; const bud = [...DIRECT_BUDGET, ...NONDIRECT.bud].map(b => { const q = quarterOf(b.t), k = [`${b.c}|M${b.t}|${b.p}`, `${b.c}|${q}|${b.p}`, `${b.c}|FY|${b.p}`, `${b.c}|M${b.t}`, `${b.c}|${q}`, `${b.c}|FY`].map(z => adj[z]).find(z => z != null); return k == null ? b : { ...b, val: b.val * k, rev: b.val * (k - 1) }; });
  return { facts, bud, short, alloc };
}

/* ---------- queries ---------- */
export const inFilter = (r, f, ts) => ts.has(r.t) && (f.stream === 'all' || r.st === f.stream) && (f.plant === 'all' || r.p === f.plant) && (f.commodity === 'all' || r.c === f.commodity);
export function select(R, f) { const P = periodOf(f.period), ts = new Set(P.ts); return { facts: R.facts.filter(r => inFilter(r, f, ts)), bud: R.bud.filter(r => inFilter(r, f, ts)), P }; }
export const facOf = r => (r.grn || 0) + (r.open || 0) + (r.unc || 0);
export function totals(sel) {
  let act = 0, grn = 0, open = 0, unc = 0, plan = 0; for (const r of sel.facts) { act += r.inv || 0; grn += r.grn || 0; open += r.open || 0; unc += r.unc || 0; plan += r.plan || 0; }
  const grni = grn - act; const noBud = sel.P.ts.every(t => t > FY1), part = sel.P.ts.some(t => t > FY1); const budget = noBud || part ? null : sum(sel.bud, b => b.val); const fac = grn + open + unc;
  return { act, grn, grni, open, commit: open + grni, unc, plan, fac, budget, variance: budget == null ? null : fac - budget };
}
export function groupBy(sel, key) { const o = {}; const g = k => o[k] || (o[k] = { k, fac: 0, budget: 0, act: 0, commit: 0, unc: 0 }); for (const r of sel.facts) { const x = g(key(r)); x.fac += facOf(r); x.act += r.inv || 0; x.commit += (r.open || 0) + (r.grn || 0) - (r.inv || 0); x.unc += r.unc || 0; } for (const b of sel.bud) g(key(b)).budget += b.val; return Object.values(o).map(x => ({ ...x, variance: x.fac - x.budget })).sort((a, b) => b.fac - a.fac); }
export function bridge(sel, ctx = {}) {
  const F = {}, B = {}; let bT = 0, fT = 0, other = 0, rev = 0;
  for (const b of sel.bud) { bT += b.val; rev += b.rev || 0; if (b.st !== 'Direct') { other -= b.val; continue; } const k = b.m + '|' + b.t, x = B[k] || (B[k] = { q: 0, v: 0, pb: b.pb }); x.pv = (x.pv || 0) + b.q * b.pb; x.q += b.q; x.v += b.val - (b.rev || 0); if (x.q > 0) x.pb = x.pv / x.q; }
  for (const r of sel.facts) { const v = facOf(r); fT += v; if (r.st !== 'Direct') { other += v; continue; } const k = r.m + '|' + r.t, x = F[k] || (F[k] = { q: 0, v: 0, mix: 0 }); x.q += r.q; x.v += v; x.mix += r.q * (matById[r.m].p0[r.s] ?? matById[r.m].pAvg); }
  let qty = 0, mix = 0, com = 0, fx = 0, res = 0;
  for (const k of new Set([...Object.keys(F), ...Object.keys(B)])) { const [mid, ts] = k.split('|'), t = +ts, m = matById[mid]; const f = F[k] || { q: 0, v: 0, mix: 0 }, b = B[k] || { q: 0, v: 0, pb: m.pAvg };
    qty += (f.q - b.q) * b.pb; mix += f.mix - f.q * b.pb; const a = m.fixed ? 1 : factor(m.c, t, ctx.outlook, ctx.shock, true), z = m.fixed ? 1 : factor(m.c, t, ctx.outlook, ctx.shock); com += f.mix * (a - 1); fx += f.mix * (z - a); res += f.v - f.mix * z; }
  return { budget: bT, forecast: fT, steps: [{ k: 'Quantity', v: qty }, { k: 'Commodity index', v: com }, { k: 'Exchange rate', v: fx }, { k: 'Supplier mix', v: mix }, { k: 'Indirect and CAPEX', v: other }, { k: 'Budget revision', v: -rev }, { k: 'Price and other', v: res + (sum(sel.bud, b => b.st !== 'Direct' ? (b.rev || 0) : 0)) }] };
}
// The rule of each month counts for the buying of that month, also when a rule changes in the middle of the period.
function policyOver(m, p, W, ctx) { const L = Object.entries(W).filter(([, w]) => w > 0).map(([t, w]) => [policyFor(m, p, +t, ctx), w]); if (!L.length) return policyFor(m, p, HIST_END, ctx); const k = z => JSON.stringify([z.type, z.rows]); if (L.every(([z]) => k(z) === k(L[0][0]))) return L[0][0]; const T = sum(L, z => z[1]), o = {}; for (const [z, w] of L) for (const r of z.rows) { const y = o[r.s] || (o[r.s] = { s: r.s, target: 0, min: 0, max: 0 }); y.target += r.target * w / T; y.min += (z.type === 'flex' ? r.min : r.target) * w / T; y.max += (z.type === 'flex' ? r.max : r.target) * w / T; } return { ...L[L.length - 1][0], type: L.some(([z]) => z.type === 'flex') ? 'flex' : 'fixed', rows: Object.values(o) }; }
export function adherence(R, f, { basis = 'qty', src = 'receipt' } = {}, ctx = {}) {
  const ts = new Set(periodOf(f.period).ts.filter(t => t <= HIST_END)); const M = {};
  for (const r of R.facts) { if (r.st !== 'Direct' || !inFilter(r, { ...f, stream: 'all' }, ts)) continue; const x = M[r.m] || (M[r.m] = { m: r.m, q: 0, v: 0, s: {}, t: {} }); const q = src === 'po' ? r.poQ : r.q, v = src === 'po' ? r.grn * r.poQ / (r.q || 1) : r.grn; x.q += q; x.v += v; x.t[r.t] = (x.t[r.t] || 0) + Math.max(0, basis === 'qty' ? q : v); const s = x.s[r.s] || (x.s[r.s] = { q: 0, v: 0 }); s.q += q; s.v += v; }
  const rows = []; let dev = 0, tv = 0;
  for (const x of Object.values(M)) { const m = matById[x.m], pol = policyOver(m, f.plant, x.t, ctx); const den = basis === 'qty' ? x.q : x.v; if (den <= 0) continue; let ad = 0; const sup = [...new Set([...pol.rows.map(r => r.s), ...Object.keys(x.s)])].map(s => { const p = pol.rows.find(r => r.s === s), a = x.s[s] || { q: 0, v: 0 }; const act = (basis === 'qty' ? a.q : a.v) / den * 100, tg = p ? p.target : 0; const band = p ? (pol.type === 'flex' ? [p.min, p.max] : [tg, tg]) : [0, 0]; const d = act < band[0] ? act - band[0] : act > band[1] ? act - band[1] : 0; ad += Math.abs(d); return { s, act, tg, d: act - tg, out: d, q: a.q, v: a.v, inPolicy: !!p }; }); rows.push({ m: x.m, c: m.c, q: x.q, v: x.v, sup, score: 100 - Math.min(100, ad / 2), type: pol.type, max: Math.max(...sup.map(s => Math.abs(s.out))) }); dev += Math.min(100, ad / 2) * x.v; tv += x.v; }
  return { rows: rows.sort((a, b) => b.max * Math.log(b.v) - a.max * Math.log(a.v)), score: tv ? 100 - dev / tv : null };
}
export function concentration(facts) { const s = {}; let t = 0; for (const r of facts) if (r.st === 'Direct' && r.t >= NOW) { const v = r.plan || 0; s[r.s] = (s[r.s] || 0) + v; t += v; } const e = Object.values(s).sort((a, b) => b - a); return t ? { top5: sum(e.slice(0, 5)) / t * 100, hhi: sum(e, x => (x / t * 100) ** 2) } : { top5: 0, hhi: 0 }; }
export function scenarioCtx(base, p) { return { ...base, shock: { ...p.px, fx: p.fx }, pricePct: p.price, freightPct: p.freight, capPct: p.cap ? { pct: p.cap, s: p.capS || null } : null, adj: { ...(base.adj || {}), dem: { ...(base.adj?.dem || {}), [p.demC || 'all']: (base.adj?.dem?.[p.demC || 'all'] || 0) + (p.dem || 0) }, mode: p.mode === 'policy' ? base.adj?.mode : p.mode, redistribute: p.redis || base.adj?.redistribute } }; }
export function planStats(R, ctx) { const f = R.facts.filter(r => r.t >= NOW); const spend = sum(f, r => r.plan || 0); let over = 0, dv = 0, dt = 0, unmet = 0; for (const [k, a] of Object.entries(R.alloc)) { const pr = matById[k.split('|')[0]].pAvg; unmet += a.unmet * pr; for (const r of a.rows) { if (r.over) over++; dv += Math.abs(r.q - r.tq) * pr / 2; } dt += a.D * pr; } return { spend, unmet, short: R.short.length, over, sobDev: dt ? dv / dt * 100 : 0, ...concentration(f), fyFac: sum(R.facts.filter(r => r.t >= 12 && r.t <= 23), facOf) }; }
export { sum, clamp, range, quarterOf };

export function ratingOf(s) { const x = supById[s]; return { q: x?.q ?? null, ot: x?.ot ?? null }; }
export const openPO = (m, s, t) => ORDERS.get(m + '|' + s + '|' + t) || null;
export const indexKnown = c => !!COMMODITIES[c]?.idx;

/* ---------- cost parts, product structure, exposure, matching ---------- */
// Should cost parts. Without an index link or a should cost the answer is "not known", nothing is made up.
export function costParts(m) {
  const k = COMMODITIES[m.c], pr = m.elig.length ? priceOf(m, m.elig[0], NOW) : 0; if (!m.sc || !pr || (m.rawp == null && !k?.idx) || m.frp == null || m.mgp == null) return null; const should = pr * m.sc / 100, raw = should * (m.rawp != null ? m.rawp / 100 : k.w), rest = should - raw, fr = rest * m.frp / 100, mg = rest * m.mgp / 100;
  return { price: pr, should, src: m.demo ? 'Worked example' : 'Simulated AICM model', idx: k?.idx || null, parts: [[m.rawp != null ? 'Raw materials' : idxById[k.idx]?.n || 'Raw materials', raw], ['Conversion', rest - fr - mg], ['Freight and packing', fr], ['Margin', mg]] };
}
export const bomOf = m => (BOMS.get(m.id) || []).map(b => ({ id: b.fg, n: FGN[b.fg] || b.fg, per: b.per, u: m.u, ver: b.ver, from: 12 }));
// Spend still to come that follows each index. Placed orders have a fixed price, so they count as covered.
export function exposure(R, f = {}) {
  const o = {}, miss = {}; for (const r of R.facts) { if (r.src !== 'plan' || r.st !== 'Direct' || (f.plant && f.plant !== 'all' && r.p !== f.plant) || (f.commodity && f.commodity !== 'all' && r.c !== f.commodity) || matById[r.m].demo) continue; const k = COMMODITIES[r.c];
    if (!k.idx) { const z = miss[r.c] || (miss[r.c] = { c: r.c, spend: 0, mats: new Set() }); z.spend += r.plan; z.mats.add(r.m); continue; }
    const x = o[r.c] || (o[r.c] = { c: r.c, idx: k.idx, w: k.w, fx: k.fx, lag: 1, spend: 0, covered: 0, open: 0, mats: new Set() }); x.spend += r.plan; x.covered += r.open; x.open += r.unc; x.mats.add(r.m); }
  const rows = Object.values(o).map(x => ({ ...x, mats: [...x.mats], coverage: x.spend ? x.covered / x.spend * 100 : 0, exposed: x.open * x.w, per10: x.open * x.w * .1, fxPer1: x.open * x.fx * .01 })).sort((a, b) => b.exposed - a.exposed);
  return { rows, missing: Object.values(miss).map(x => ({ ...x, mats: [...x.mats] })).sort((a, b) => b.spend - a.spend), exposed: sum(rows, x => x.exposed) };
}
// Order, receipt and invoice side by side for closed months. Only real differences are returned.
export function threeWay(R, f = { stream: 'all', plant: 'all', commodity: 'all', period: 'FY' }) {
  const ts = new Set(periodOf(f.period).ts.filter(t => t <= HIST_END)), rows = []; for (const r of R.facts) { if (r.st !== 'Direct' || r.src === 'plan' || !inFilter(r, { ...f, stream: 'all' }, ts)) continue; const rq = r.q + (r.ret || 0), short = r.poQ - rq, noInv = r.grn - r.inv;
    if (r.poQ && short / r.poQ > SET.short / 100) rows.push({ k: 'Received less than ordered', m: r.m, p: r.p, s: r.s, t: r.t, ordered: r.poQ, received: rq, diff: short, val: short * (r.q > 0 ? r.grn / r.q : r.pr), u: matById[r.m].u, src: r.src });
    if (noInv > SET.grni) rows.push({ k: 'Received, not invoiced', m: r.m, p: r.p, s: r.s, t: r.t, ordered: r.grn, received: r.inv, diff: noInv, val: noInv, u: 'INR', src: r.src }); if (r.ret) rows.push({ k: 'Returned to supplier', m: r.m, p: r.p, s: r.s, t: r.t, ordered: rq, received: r.q, diff: r.ret, val: r.retV, u: matById[r.m].u, src: r.src }); }
  return rows.sort((a, b) => b.val - a.val);
}
export const RISK = s => { const r = ratingOf(s); return r.q == null || r.ot == null ? 'Not known' : r.q < SET.qHigh || r.ot < SET.otHigh ? 'High' : r.q < SET.qMed || r.ot < SET.otMed ? 'Medium' : 'Low'; };
const V = 'Version 1, 22 Dec 2026';
export const DEFS = {
  forecast: { n: 'Forecast for the period', what: 'What the period will cost in all.', how: 'Actual + committed + not ordered yet', src: 'MRN and invoice records, open orders, allocated demand at the price of its month', ver: V },
  budget: { n: 'Approved budget', what: 'The amount Finance has approved.', how: 'Approved budget lines, with the latest approved change', src: 'Budget register', ver: V },
  variance: { n: 'Against budget', what: 'How far the forecast is from the budget.', how: 'Forecast - approved budget', src: 'Same records as both figures', ver: V },
  actual: { n: 'Invoiced', what: 'Posted invoices, after returns and credits, without recoverable tax.', how: 'Invoice value - returns and credits', src: 'Invoice records and the MRN file', ver: V },
  receipts: { n: 'Received', what: 'Value of goods received. Shown apart, never added to invoices.', how: 'Net received quantity x order price', src: 'MRN records', ver: V },
  commit: { n: 'Committed', what: 'Open orders not yet received, and goods received but not invoiced.', how: 'Open order value + received not invoiced', src: 'Open orders and MRN records', ver: V },
  uncovered: { n: 'Not ordered yet', what: 'Planned need with no order behind it.', how: '(Allocated quantity - open order quantity) x price of the month', src: 'Demand plan, allocation and price forecast', ver: V },
  adherence: { n: 'Agreed share followed', what: 'How closely buying followed the share rules.', how: '100 - half of all share gaps, weighted by value. A range rule counts only what falls outside it', src: 'Orders or receipts of closed months, approved share rules', ver: V },
  unmet: { n: 'Units with no supplier', what: 'Need that no allowed supplier can make.', how: 'Demand - allocated quantity - quantity covered by other orders', src: 'Demand plan, verified capacity, share rules', ver: V },
  capacity: { n: 'Capacity problems', what: 'Months where an agreed share is above what a supplier can make.', how: 'Agreed quantity > verified capacity', src: 'Verified capacity', ver: V },
  demand: { n: 'Quantity to buy', what: 'Net purchase need.', how: 'Need + safety stock - stock - open receipts - internal supply, never below zero. A figure that is already net is used as it is', src: 'SAP and PPC demand (simulated)', ver: V },
  saving: { n: 'Savings', what: 'Three separate figures. Do not add them.', how: 'Possible: price - should cost. Projected: price - agreed price. Realized: checked receipts x agreed difference', src: 'AICM and COIN records (simulated)', ver: V },
  rod: { n: 'Copper rod price', what: 'Price per kg for 8 mm rod.', how: '((LME + premium) x factor x exchange rate + charges) / 1,000, plus interest for the days of credit', src: 'Commodity Tracker, 8mm Rod Price, J4:J11', ver: V },
};

init(loadDb());
