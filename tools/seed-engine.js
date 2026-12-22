// Forebuy calculation engine. Pure functions, no DOM. Every number on screen comes from here.
import seed from './seed.json';
import market from './market.json';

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
const SEASON = [.115, .11, .085, .055, .045, .045, .055, .07, .085, .105, .115, .115]; // Apr..Mar share of a year
const seas = t => SEASON[t % 12];
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const wob = (k, a) => 1 + (hash(k) - .5) * 2 * a;
const sum = (a, f = x => x) => { let n = 0; for (const x of a) n += f(x); return n; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const FAMILIES = { Metals: '#2457E6', Components: '#F2A100', Polymers: '#0B9E86', Packaging: '#7A55D6', Indirect: '#D9632A', CAPEX: '#12A5C9' };
// w = share of price that follows the index, fx = share that follows USD/INR. Simulated AICM cost weights.
export const COMMODITIES = {
  'Copper tube': { f: 'Metals', idx: 'cu', w: .88, fx: .88 }, 'Aluminium foil': { f: 'Metals', idx: 'al', w: .7, fx: .7 },
  'Steel': { f: 'Metals', idx: 'hrc', w: .75, fx: 0 }, 'Copper parts': { f: 'Metals', idx: 'cu', w: .72, fx: .72 },
  'Valves & brass': { f: 'Metals', idx: 'cu', w: .5, fx: .6 },
  'Compressors': { f: 'Components', idx: 'cu', w: .16, fx: .3 }, 'Motors': { f: 'Components', idx: 'cu', w: .32, fx: .32 },
  'Controllers & PCB': { f: 'Components', idx: null, w: 0, fx: .45 }, 'Wire & cords': { f: 'Components', idx: 'cu', w: .58, fx: .58 },
  'Plastic granules': { f: 'Polymers', idx: 'hips', w: .8, fx: 0 }, 'Moulded plastics': { f: 'Polymers', idx: 'pp', w: .5, fx: 0 },
  'Refrigerant gas': { f: 'Polymers', idx: null, w: 0, fx: 0 }, 'Powder coating': { f: 'Polymers', idx: null, w: 0, fx: 0 },
  'EPS & packaging': { f: 'Packaging', idx: 'sm', w: .5, fx: .5 },
};
export const famOf = c => COMMODITIES[c]?.f || (c === 'CAPEX' ? 'CAPEX' : 'Indirect');

/* ---------- masters ---------- */
export const PLANTS = [...seed.plants, { id: 'DEMO', sap: '', n: 'Example plant', demo: 1 }];
export const plantById = Object.fromEntries(PLANTS.map(p => [p.id, p]));
export const SUPPLIERS = [...seed.sup, ...['A', 'B', 'C'].map(x => ({ id: 'EX-' + x, sap: '', n: 'Supplier ' + x, city: '', st: '', cty: '', msme: '', pt: '', imp: 0, blk: 0, demo: 1 }))];
export const supById = Object.fromEntries(SUPPLIERS.map(s => [s.id, s]));
export const INDICES = market;
export const idxById = Object.fromEntries(market.map(i => [i.id, i]));
export const CONTROL = seed.ctl;
export const EXAMPLE = 'SCOPE-155K';
// Simulated for the demo: which customer programme and group company each plant works for.
export const PROGRAMMES = [{ id: 'PG-N', n: 'Room AC programme, north' }, { id: 'PG-W', n: 'Room AC programme, west' }, { id: 'PG-S', n: 'Room AC programme, south' }];
export const programmeOf = p => /Chennai|Sri ?city|Ponneri/i.test(plantById[p]?.n || '') ? 'PG-S' : /Pune|Supa|^SP$/i.test(plantById[p]?.n || '') ? 'PG-W' : p === 'DEMO' ? null : 'PG-N';
export const ENTITIES = [{ id: 'G1', n: 'Group company 1' }, { id: 'G2', n: 'Group company 2, PLI plants' }];
export const entityOf = p => /^A4/.test(p) ? 'G2' : 'G1';

export const MATERIALS = seed.mats.map((m, i) => ({ ...m, i, pl: {}, sp0: {}, tot: 0, amt: 0 }));
const LINES = seed.lines.map((l, i) => ({ i, m: l[0], p: l[1], s: l[2], day: l[3], mrn: l[4], po: l[5], q: l[6], pr: l[7], a: l[8], cur: l[9] }));
export const linesFor = (mi, p, s) => LINES.filter(l => l.m === mi && (!p || l.p === p) && (!s || l.s === s));
const cell = {}; // May actual by m|p|s
for (const l of LINES) {
  const m = MATERIALS[l.m]; m.tot += l.q; m.amt += l.a;
  m.pl[l.p] = (m.pl[l.p] || 0) + l.q;
  const s = m.sp0[l.s] || (m.sp0[l.s] = { q: 0, a: 0 }); s.q += l.q; s.a += l.a;
  const k = l.m + '|' + l.p + '|' + l.s, c = cell[k] || (cell[k] = { m: l.m, p: l.p, s: l.s, q: 0, a: 0, n: 0 }); c.q += l.q; c.a += l.a; c.n++;
}
const niceStep = q => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(q, 1))) - 2)); return p; };
for (const m of MATERIALS) {
  const cfg = COMMODITIES[m.c]; m.f = cfg.f;
  const ent = Object.entries(m.sp0).filter(([, v]) => v.q > 0 && v.a > 0);
  const tq = sum(ent, ([, v]) => v.q) || 1;
  m.p0 = Object.fromEntries(ent.map(([s, v]) => [s, v.a / v.q]));
  let el = ent.filter(([, v]) => v.q / tq >= .04).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
  if (!el.length) el = ent.slice(0, 1);
  m.elig = el.map(([s]) => s); m.out = ent.map(([s]) => s).filter(s => !m.elig.includes(s));
  const eq = sum(el, ([, v]) => v.q);
  let tg = el.map(([, v]) => Math.max(5, Math.round(v.q / eq * 20) * 5)); tg[0] += 100 - sum(tg);
  m.tg = tg;
  const pe = Object.entries(m.pl).filter(([, q]) => q > 0); const pt = sum(pe, ([, q]) => q);
  m.ps = Object.fromEntries(pe.filter(([, q]) => q / pt > .005).map(([p, q]) => [p, q / pt]));
  const pn = sum(Object.values(m.ps)); for (const p in m.ps) m.ps[p] /= pn;
  m.pAvg = m.amt / m.tot;
  const hasY1 = m.y1 > m.amt * 1.3;
  m.level = hasY1 ? clamp(m.y1 / .41, m.amt / .11 * .35, m.amt / .11 * 1.8) : m.amt / .11; // annual value at May price
  m.anch = hasY1; m.lvQ = m.level / m.pAvg;
  m.pack = m.u === 'NOS' ? niceStep(m.lvQ * .08 * .05) : 1;
  m.gross = m.i % 9 === 4; // these arrive as gross requirements and are netted here
  m.moq = m.pack * 10;
}
MATERIALS.push({ id: EXAMPLE, sap: '', d: 'Compressor 1.5 ton', sp: '', u: 'NOS', c: 'Compressors', f: 'Components', mg: 'Illustrative', pc: 'Illustrative', hsn: '', y0: 0, y1: 0, i: seed.mats.length, pl: {}, ps: { DEMO: 1 }, p0: { 'EX-A': 500, 'EX-B': 520, 'EX-C': 540 }, elig: ['EX-A', 'EX-B', 'EX-C'], out: [], tg: [60, 25, 15], tot: 0, amt: 0, pAvg: 511, level: 0, lvQ: 0, pack: 1, moq: 1, demo: 1 });
export const matById = Object.fromEntries(MATERIALS.map(m => [m.id, m]));
const tidy = x => x.replace(/\s*,\s*(?=[A-Za-z])/g, ', ').replace(/\s+/g, ' ').replace(/[\s,:;(\-]+$/, '').trim();
export const matName = m => m.nm || (m.nm = m.sp && !m.d.includes(m.sp) && m.sp !== 'None' ? tidy(`${m.d}, ${m.sp}`) : tidy(m.d));
{ const c = {}; for (const s of SUPPLIERS) { const k = s.n.toLowerCase(); (c[k] || (c[k] = [])).push(s); } for (const g of Object.values(c)) if (g.length > 1) { const u = new Set(g.map(s => s.city.toLowerCase())).size === g.length; for (const s of g) s.n += ` (${u && s.city ? s.city : s.id})`; } }

/* ---------- market ---------- */
export const latest = id => { const d = idxById[id].d; return d[d.length - 1][1]; };
export const seedOutlook = {
  cu: { m3: 12650, m6: 13100, lo: 11200, hi: 14300, note: 'Partial recovery after the November fall. Simulated view.' }, al: { m3: 2980, m6: 3060, lo: 2750, hi: 3400, note: 'Flat to slightly firm. Simulated view.' },
  hrc: { m3: 45200, m6: 46300, lo: 42500, hi: 49500, note: 'Seasonal restocking in Q4. Simulated view.' }, fx: { m3: 92.8, m6: 93.6, lo: 90.5, hi: 96.5, note: 'Mild rupee weakness. Simulated view.' },
  hips: { m3: 148, m6: 152, lo: 138, hi: 168, note: 'Follows styrene. Simulated view.' }, pp: { m3: 128, m6: 131, lo: 118, hi: 140, note: 'Range bound. Simulated view.' }, sm: { m3: 1290, m6: 1340, lo: 1180, hi: 1500, note: 'Supply returning from shutdowns. Simulated view.' },
};
export const OUTLOOK_IDS = Object.keys(seedOutlook);
const firstKnown = Object.fromEntries(market.map(i => [i.id, i.m.find(x => x != null)]));
export function idxAt(id, t, outlook = seedOutlook, shock) {
  let v; const ix = idxById[id];
  if (t <= HIST_END) return ix.m[t] ?? firstKnown[id];
  const o = outlook[id] || seedOutlook[id], now = latest(id);
  if (!o) v = now; else if (t <= 23) v = now + (o.m3 - now) * (t - 20) / 3; else if (t <= 26) v = o.m3 + (o.m6 - o.m3) * (t - 23) / 3; else v = o.m6;
  return v * (1 + (shock?.[id] || 0) / 100);
}
// One month contract lag. Reference month is Apr-26, which priced the May-26 receipts.
export function factor(c, t, outlook, shock, noFx) {
  const k = COMMODITIES[c]; if (!k) return 1; const L = t - 1 < 0 ? 0 : t - 1;
  const fx = noFx ? 1 : idxAt('fx', L, outlook, shock) / idxAt('fx', 12);
  const ix = k.idx ? idxAt(k.idx, L, outlook, shock) / idxAt(k.idx, 12) : 1;
  return k.idx ? 1 + k.w * (ix * (k.fx ? 1 + (fx - 1) * (k.fx / k.w > 1 ? 1 : k.fx / k.w) : 1) - 1) : 1 + k.fx * (fx - 1);
}
export function priceOf(m, s, t, ctx = {}) {
  const base = m.p0[s] ?? m.pAvg; let f = m.demo ? 1 : factor(m.c, t, ctx.outlook, ctx.shock);
  const o = ctx.prices?.[m.id + '|' + s]; if (o && t >= NOW) return o * (1 + (ctx.pricePct || 0) / 100);
  return base * f * (t >= NOW ? (1 + (ctx.pricePct || 0) / 100) * (1 + (supById[s]?.imp ? (ctx.freightPct || 0) : 0) / 100) : 1);
}
// Copper rod formula from the supplied workbook
export function rodPrice({ lme, prem, fac, fx, chg, rate, days }) { const net = ((lme + prem) * fac * fx + chg) / 1000; const int = net * rate / 100 * days / 365; return { net, int, total: net + int }; }

/* ---------- history and demand ---------- */
const REST = { 12: .38, 14: .3, 15: .18, 16: .14 };
const histCache = new Map();
export function histQty(m, t) { // total material quantity, closed months. null = no record
  if (m.demo) return null; const k = m.i * 40 + t; if (histCache.has(k)) return histCache.get(k);
  let q; const f = factor(m.c, t);
  if (t === MAY) q = m.tot;
  else if (t < FY0) q = m.y0 > 0 ? clamp(m.y0 * seas(t) * wob(m.id + t, .09) / m.pAvg / f, 0, m.lvQ * seas(t) * 2.2) : null;
  else if (m.anch && REST[t]) q = clamp((m.y1 - m.amt) * REST[t] / m.pAvg / f, m.lvQ * seas(t) * .3, m.lvQ * seas(t) * 2);
  else q = m.lvQ * seas(t) * wob(m.id + t, .1);
  if (q != null) q = Math.round(q); histCache.set(k, q); return q;
}
const growth = m => 1.03 + hash('g' + m.id) * .08;
export function netting(m, p) { // gross to net, month by month, nothing counted twice
  const rows = []; let stock = null; const ps = m.ps[p] || 0, mean = m.lvQ * .083 * ps;
  for (let t = NOW; t <= END; t++) {
    const gross = Math.round(m.lvQ * seas(t) * growth(m) * ps * wob(m.id + p + t, .05)); const ss = Math.round(mean * .15);
    const avail = stock == null ? Math.round(mean * .45) : stock; const rec = t === NOW ? Math.round(mean * .2) : 0, int = t <= NOW + 1 ? Math.round(mean * .05) : 0;
    const net = Math.max(0, gross + ss - avail - rec - int); stock = Math.max(0, avail + rec + int + net - gross); rows.push({ t, gross, ss, avail, rec, int, net, close: stock });
  } return rows;
}
const baseCache = new Map();
export function baseDemand(m, p, t) { // approved SAP/PPC baseline before any portal revision
  if (m.demo) return t === 21 && p === 'DEMO' ? 155000 : 0; if (!m.ps[p]) return 0;
  const k = m.id + '|' + p; if (!baseCache.has(k)) baseCache.set(k, m.gross ? netting(m, p).map(r => r.net) : range(NOW, END).map(t => Math.round(m.lvQ * seas(t) * growth(m) * m.ps[p] * wob(m.id + p + t, .05) / (m.pack || 1)) * (m.pack || 1)));
  return baseCache.get(k)[t - NOW];
}
export function demandOf(m, p, t, ctx = {}) {
  const o = ctx.demand?.[m.id + '|' + p + '|' + t]; const b = o ?? baseDemand(m, p, t);
  const a = (ctx.adj?.dem?.[m.c] || 0) + (ctx.adj?.dem?.all || 0); return a ? Math.round(b * (1 + a / 100)) : b;
}
export const demandTotal = (m, t, ctx, plant) => plant && plant !== 'all' ? demandOf(m, plant, t, ctx) : sum(Object.keys(m.ps), p => demandOf(m, p, t, ctx));
export const firmShare = t => t === 20 ? 1 : t === 21 ? .7 : t === 22 ? .4 : 0;

export function forecast(m, method = 'seasonal', win = 3) {
  const h = range(0, HIST_END).map(t => histQty(m, t)); const known = h.filter(x => x != null).length;
  const g = () => { const a = [], b = []; for (let t = 14; t <= HIST_END; t++) if (h[t] != null && h[t - 12] != null) { a.push(h[t]); b.push(h[t - 12]); } return b.length ? clamp(sum(a) / sum(b), .6, 1.6) : 1; };
  const at = (t, arr, gr) => method === 'seasonal' ? (arr[t - 12] == null ? null : arr[t - 12] * gr) : (() => { const w = arr.slice(Math.max(0, t - win), t).filter(x => x != null); return w.length ? sum(w) / w.length : null; })();
  const early = h[0] && h[1] && h[12] != null && h[13] != null ? clamp((h[12] + h[13]) / (h[0] + h[1]), .5, 2) : 1; const errs = []; const sq = []; for (let t = 14; t <= HIST_END; t++) { const f = at(t, h, early); if (f != null && h[t]) { errs.push(Math.abs(f - h[t]) / h[t]); sq.push((f - h[t]) ** 2); } }
  const gr = g(), ext = [...h]; const out = []; for (let t = NOW; t <= END; t++) { const f = at(t, ext, gr); ext[t] = f; out.push(f == null ? null : Math.round(f)); }
  return { hist: h, out, mape: errs.length ? sum(errs) / errs.length : null, rmse: sq.length ? Math.sqrt(sum(sq) / sq.length) : null, growth: gr, n: known };
}

/* ---------- policy, capacity, allocation ---------- */
export function seedPolicy(m) { return { type: m.elig.length > 1 && m.i % 4 === 2 ? 'flex' : 'fixed', basis: m.i % 11 === 6 ? 'value' : 'qty', from: 12, to: 31, prio: 1, rows: m.elig.map((s, j) => ({ s, target: m.tg[j], min: Math.max(0, m.tg[j] - 15), max: Math.min(100, m.tg[j] + (m.elig.length > 1 ? 20 : 0)) })) }; }
export const noOwnRule = m => !m.demo && m.elig.length > 1 && m.i % 13 === 5; // these follow the category rule until they get their own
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
  const o = ctx.capacity?.[m.id + '|' + s + '|' + t] ?? ctx.capacity?.[m.id + '|' + s]; let c;
  if (o != null) c = o; else if (m.demo) c = { 'EX-A': 80000, 'EX-B': 46750, 'EX-C': 28250 }[s] || 0;
  else { const j = m.elig.indexOf(s); if (j < 0) return 0; const tq = m.lvQ * .118 * 1.09 * m.tg[j] / 100, h = hash('cap' + m.id + s); const tight = m.elig.length > 1 ? h < .09 : h < .03; c = Math.round(tq * (tight ? .84 + h : 1.12 + h * .5) / m.pack) * m.pack; }
  const cut = ctx.capPct; if (cut && (!cut.s || cut.s === s)) c = c * (1 + cut.pct / 100); return Math.max(0, Math.round(c));
}
// Deterministic and explainable. Returns unmet demand rather than pretending it is covered.
export function allocate({ D, rows, type, basis, pack = 1, moq = 0, mode, redistribute, manual, minQ, minOT }) {
  const R = rows.map(r => { const z = { ...r, tq: 0, q: 0, why: '', block: '' }; if (minQ && r.quality != null && r.quality < +minQ) z.block = `Quality ${r.quality}% is below the ${minQ}% limit`; else if (minOT && r.onTime != null && r.onTime < +minOT) z.block = `On time ${r.onTime}% is below the ${minOT}% limit`; if (z.block) { z.verified = r.cap; z.cap = 0; } return z; }); const pk = x => Math.floor(x / pack + 1e-9) * pack; const n = R.length; const fixed = (mode || type) === 'fixed';
  if (D <= 0 || !n) return { rows: R, unmet: Math.max(0, D), D };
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
export function allocMonth(m, t, ctx = {}, override) {
  const plants = Object.keys(m.ps); const groups = {}; for (const p of plants) { const pol = policyFor(m, p, t, ctx); (groups[pol.key] || (groups[pol.key] = { pol, ps: [] })).ps.push(p); }
  const used = {}; const res = []; const dec = override || ctx.decisions?.[m.id + '|' + t] || {};
  for (const g of Object.values(groups).sort((a, b) => (b.pol.key[1] === 'p') - (a.pol.key[1] === 'p'))) {
    const D = sum(g.ps, p => demandOf(m, p, t, ctx));
    const a = allocate({ D, type: g.pol.type, basis: g.pol.basis, pack: m.pack, moq: m.moq, mode: dec.mode || ctx.adj?.mode, redistribute: dec.redistribute ?? ctx.adj?.redistribute, minQ: g.pol.minQ, minOT: g.pol.minOT, manual: dec.manual ? splitManual(dec.manual, m, t, ctx, groups, g) : null, rows: g.pol.rows.map(r => ({ ...r, quality: ratingOf(r.s).q, onTime: ratingOf(r.s).ot, open: Math.round((SEEDOPEN.get(m.id + '|' + r.s + '|' + t)?.q || 0) * D / (sum(plants, p => demandOf(m, p, t, ctx)) || 1)), price: priceOf(m, r.s, t, ctx), cap: Math.max(0, capacityOf(m, r.s, t, ctx) - (used[r.s] || 0)) })) });
    a.rows.forEach(r => used[r.s] = (used[r.s] || 0) + r.q); res.push({ ...a, pol: g.pol, ps: g.ps });
  }
  if (res.length === 1) return { ...res[0], groups: res };
  const by = {}; for (const g of res) for (const r of g.rows) { const x = by[r.s] || (by[r.s] = { ...r, q: 0, tq: 0, cap: capacityOf(m, r.s, t, ctx) }); if (x.n) x.open += r.open; x.n = 1; x.q += r.q; x.tq += r.tq; }
  const D = sum(res, r => r.D), rows = Object.values(by).map(r => ({ ...r, share: D ? r.q / D * 100 : 0, target: D ? r.tq / D * 100 : 0, dev: D ? (r.q - r.tq) / D * 100 : 0, over: r.q > r.cap, belowOpen: (r.open || 0) > r.q, vs: r.q * r.price / (sum(Object.values(by), x => x.q * x.price) || 1) * 100 }));
  return { rows, D, unmet: sum(res, r => r.unmet), excess: sum(res, r => r.excess || 0), roundRes: sum(res, r => r.roundRes || 0), ambiguous: res.some(r => r.pol.ambiguous), spend: sum(res, r => r.spend || 0), targetSpend: sum(res, r => r.targetSpend || 0), pol: res[0].pol, groups: res };
}

/* ---------- facts ---------- */
const PO_FRAC = { 20: .75, 21: .4, 22: .15 };
// Closed months. May-26 is the real MRN extract, other months are phased from real yearly totals.
const ACTUALS = (() => {
  const out = [];
  for (const m of MATERIALS) { if (m.demo) continue;
    for (let t = FY0; t <= HIST_END; t++) {
      if (t === MAY) continue; const Q = histQty(m, t); if (!Q) continue;
      const dv = m.elig.map((s, j) => Math.max(1, m.tg[j] + (m.elig.length > 1 ? (hash(m.id + s) - .5) * 26 + (hash(m.id + s + t) - .5) * 14 : 0))); const ds = sum(dv);
      for (const p in m.ps) m.elig.forEach((s, j) => { const q = Math.round(Q * m.ps[p] * dv[j] / ds); if (!q) return; const rt = hash('rt' + m.id + s + p + t) < .05 ? Math.min(q, Math.max(1, Math.round(q * .02))) : 0; if (rt) { const pr = priceOf(m, s, t), nq = q - rt, nv = nq * pr; out.push({ st: 'Direct', c: m.c, m: m.id, p, s, t, q: nq, poQ: Math.round(q * (1 + hash('d' + s + t) * .06)), grn: nv, inv: t === HIST_END ? nv * .86 : nv, ret: rt, retV: rt * pr, src: 'sim' }); return; } const v = q * priceOf(m, s, t); const short = 1 + hash('d' + s + t) * .06; out.push({ st: 'Direct', c: m.c, m: m.id, p, s, t, q, poQ: Math.round(q * short), grn: v, inv: t === HIST_END ? v * .86 : v, src: 'sim' }); });
    } }
  for (const c of Object.values(cell)) { const m = MATERIALS[c.m]; out.push({ st: 'Direct', c: m.c, m: m.id, p: c.p, s: c.s, t: MAY, q: c.q, poQ: c.q, grn: c.a, inv: c.a, src: 'mrn', n: c.n }); }
  return out;
})();
const DEPT = [[/consum|gas/i, 'Production'], [/mainten|spare|repair|mro/i, 'Maintenance'], [/tool|die/i, 'Tool room'], [/power|fuel|electric|utilit/i, 'Utilities'], [/freight|transport|logist/i, 'Logistics'], [/pack/i, 'Dispatch'], [/it |software|comput/i, 'IT'], [/lab|test|quality/i, 'Quality']];
export const deptOf = c => (DEPT.find(([r]) => r.test(c)) || [0, 'Plant administration'])[1];
const IND = seed.ind.map((r, i) => ({ ...r, id: 'IND-' + String(i + 1).padStart(3, '0'), dept: deptOf(r.cat), cc: 'CC-' + r.p.slice(1) + '-' + (10 + [...new Set(DEPT.map(d => d[1]).concat('Plant administration'))].indexOf(deptOf(r.cat))), recurring: r.n > 2 }));
export const INDIRECT_CATS = [...new Set(IND.map(r => r.cat))];
const GN = { CWIPPLANT: 'Plant and machinery', CWIPELECT: 'Electrical installation', CWIPBUILD: 'Building works', CWIPMATER: 'Material handling', FAPLANTMAC: 'Plant and machinery', FALABEQUIP: 'Lab equipment', CWIPFURFIX: 'Furniture and fixtures', CWIPTOOLS: 'Tools and dies', CWIPOE: 'Office equipment', FABUILDING: 'Building works' };
export const PROJECTS = seed.cap.map((r, i) => {
  const h = hash('cx' + i), po = Math.round(r.a * (1.7 + h * 1.5)); const budget = Math.round(po * (.94 + hash('cb' + i) * .3) / 1e5) * 1e5; const start = 12 + Math.floor(h * 3), len = 8 + Math.floor(hash('cl' + i) * 4); const phase = {};
  for (let t = start; t < start + len; t++) phase[t] = 1; phase[MAY] = 0; const n = Object.values(phase).filter(Boolean).length; const extra = Math.round(po * (.03 + h * .1)); const M = {};
  for (let t = FY0; t <= FY1; t++) { let v = t === MAY ? r.a : phase[t] ? (po - r.a) / n : 0; M[t] = { act: t <= HIST_END ? v : 0, open: t > HIST_END ? v : 0, unc: t === FY1 ? extra : 0 }; }
  const late = start + len - 1 > FY1 ? 0 : 0;
  return { id: 'WBS-' + (2601 + i), n: `${GN[r.g] || r.g}, ${plantById[r.p].n}`, p: r.p, s: r.s, g: GN[r.g] || r.g, budget, po, extra, M, cc: 'CC-' + r.p.slice(1) + '-90', req: 'PR-' + (71001 + i * 7), ms: (() => { const L = Object.keys(M).map(Number).filter(t => M[t].act || M[t].open || M[t].unc), a = L[0] ?? start, z = L[L.length - 1] ?? FY1, mid = Math.round((a + z) / 2); return [['Request approved', Math.max(0, a - 1), 0], ['Advance paid', a, .3], ['Delivered', mid, .5], ['Installed and accepted', z, .2]].map(([n, t, w]) => ({ n, t, plan: Math.round(po * w), done: t <= HIST_END })); })(), start, end: Math.min(FY1, start + len - 1) + late, n14: r.n, may: r.a };
});
const NONDIRECT = (() => {
  const facts = [], bud = [];
  for (const r of IND) for (let t = FY0; t <= END; t++) { const v = t === MAY ? r.a : r.a * wob(r.id + t, .18) * (.75 + seas(t) * 3); const b = { st: 'Indirect', c: r.cat, m: r.id, p: r.p, s: r.s, t, q: null, label: r.it };
    if (t <= HIST_END) facts.push({ ...b, grn: v, inv: t === HIST_END ? v * .9 : v, src: t === MAY ? 'mrn' : 'sim', n: r.n }); else facts.push({ ...b, plan: v, open: v * (t < 22 ? .3 : 0), unc: v * (t < 22 ? .7 : 1), src: 'plan' });
    if (t <= FY1) bud.push({ st: 'Indirect', c: r.cat, m: r.id, p: r.p, t, val: r.a * (1.0 + hash('b' + r.id) * .1) * (.75 + seas(t) * 3) }); }
  for (const w of PROJECTS) for (let t = FY0; t <= FY1; t++) { const x = w.M[t], b = { st: 'CAPEX', c: 'CAPEX', m: w.id, p: w.p, s: w.s, t, q: null, label: w.n };
    if (x.act) facts.push({ ...b, grn: x.act, inv: x.act, src: t === MAY ? 'mrn' : 'sim', n: w.n14 }); if (x.open || x.unc) facts.push({ ...b, plan: x.open + x.unc, open: x.open, unc: x.unc, src: 'plan' });
    bud.push({ st: 'CAPEX', c: 'CAPEX', m: w.id, p: w.p, t, val: w.budget * ((x.act + x.open + x.unc) / (w.po + w.extra)) }); }
  return { facts, bud };
})();
const quarterOf = t => 'Q' + (Math.floor((t - 12) / 3) + 1);
const DIRECT_BUDGET = (() => { const o = []; for (const m of MATERIALS) { const pb = sum(m.elig, s => m.p0[s] * m.tg[m.elig.indexOf(s)] / 100); const cb = .97 + hash('bud' + m.c) * .09;
  for (const p in m.ps) for (let t = FY0; t <= FY1; t++) { const q = m.demo ? (t === 21 ? 155000 : 0) : Math.round(m.lvQ * seas(t) * m.ps[p] * cb); if (q) o.push({ st: 'Direct', c: m.c, m: m.id, p, t, q, pb, val: q * pb }); } } return o; })();
const SEEDOPEN = new Map(); // open purchase orders, fixed at the price they were placed
for (const m of MATERIALS) if (!m.demo) for (const t of [20, 21, 22]) m.elig.forEach((s, j) => { const D = sum(Object.keys(m.ps), p => baseDemand(m, p, t)); SEEDOPEN.set(m.id + '|' + s + '|' + t, { q: Math.round(D * m.tg[j] / 100 * PO_FRAC[t]), pr: priceOf(m, s, t) }); });

export function compute(ctx = {}) {
  const facts = [...ACTUALS, ...NONDIRECT.facts], short = []; const alloc = {};
  for (const m of MATERIALS) for (let t = NOW; t <= END; t++) {
    const a = allocMonth(m, t, ctx); if (!a.D && !a.rows.some(r => r.q)) continue; alloc[m.id + '|' + t] = a;
    if (a.unmet > Math.max(m.pack, a.D * .001)) short.push({ m: m.id, c: m.c, t, unmet: a.unmet, D: a.D, val: a.unmet * m.pAvg, plants: a.groups.flatMap(g => g.ps) });
    for (const g of a.groups) { if (!g.D) continue;
      for (const r of g.rows) { if (!r.q) continue; const op = SEEDOPEN.get(m.id + '|' + r.s + '|' + t); const gq = sum(a.groups, x => x.rows.find(y => y.s === r.s)?.q || 0); const oq = op ? Math.min(op.q, gq) * r.q / gq : 0;
        for (const p of g.ps) { const sh = demandOf(m, p, t, ctx) / g.D; if (!sh) continue; const q = r.q * sh, o = oq * sh; const ov = o * (op?.pr || 0), uv = (q - o) * r.price; facts.push({ st: 'Direct', c: m.c, m: m.id, p, s: r.s, t, q, open: ov, unc: uv, plan: ov + uv, oq: o, src: 'plan' }); } } }
  }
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
  for (const b of sel.bud) { bT += b.val; rev += b.rev || 0; if (b.st !== 'Direct') { other -= b.val; continue; } const k = b.m + '|' + b.t, x = B[k] || (B[k] = { q: 0, v: 0, pb: b.pb }); x.q += b.q; x.v += b.val - (b.rev || 0); }
  for (const r of sel.facts) { const v = facOf(r); fT += v; if (r.st !== 'Direct') { other += v; continue; } const k = r.m + '|' + r.t, x = F[k] || (F[k] = { q: 0, v: 0, mix: 0 }); x.q += r.q; x.v += v; x.mix += r.q * (matById[r.m].p0[r.s] ?? matById[r.m].pAvg); }
  let qty = 0, mix = 0, com = 0, fx = 0, res = 0;
  for (const k of new Set([...Object.keys(F), ...Object.keys(B)])) { const [mid, ts] = k.split('|'), t = +ts, m = matById[mid]; const f = F[k] || { q: 0, v: 0, mix: 0 }, b = B[k] || { q: 0, v: 0, pb: sum(m.elig, (s) => m.p0[s] * m.tg[m.elig.indexOf(s)] / 100) };
    qty += (f.q - b.q) * b.pb; mix += f.mix - f.q * b.pb; const a = m.demo ? 1 : factor(m.c, t, ctx.outlook, ctx.shock, true), z = m.demo ? 1 : factor(m.c, t, ctx.outlook, ctx.shock); com += f.mix * (a - 1); fx += f.mix * (z - a); res += f.v - f.mix * z; }
  return { budget: bT, forecast: fT, steps: [{ k: 'Quantity', v: qty }, { k: 'Commodity index', v: com }, { k: 'Exchange rate', v: fx }, { k: 'Supplier mix', v: mix }, { k: 'Indirect and CAPEX', v: other }, { k: 'Budget revision', v: -rev }, { k: 'Price and other', v: res + (sum(sel.bud, b => b.st !== 'Direct' ? (b.rev || 0) : 0)) }] };
}
export function adherence(R, f, { basis = 'qty', src = 'receipt' } = {}, ctx = {}) {
  const ts = new Set(periodOf(f.period).ts.filter(t => t <= HIST_END)); const M = {};
  for (const r of R.facts) { if (r.st !== 'Direct' || !inFilter(r, { ...f, stream: 'all' }, ts)) continue; const x = M[r.m] || (M[r.m] = { m: r.m, q: 0, v: 0, s: {} }); const q = src === 'po' ? r.poQ : r.q, v = src === 'po' ? r.grn * r.poQ / (r.q || 1) : r.grn; x.q += q; x.v += v; const s = x.s[r.s] || (x.s[r.s] = { q: 0, v: 0 }); s.q += q; s.v += v; }
  const rows = []; let dev = 0, tv = 0;
  for (const x of Object.values(M)) { const m = matById[x.m], pol = policyFor(m, f.plant, HIST_END, ctx); const den = basis === 'qty' ? x.q : x.v; if (den <= 0) continue; let ad = 0; const sup = [...new Set([...pol.rows.map(r => r.s), ...Object.keys(x.s)])].map(s => { const p = pol.rows.find(r => r.s === s), a = x.s[s] || { q: 0, v: 0 }; const act = (basis === 'qty' ? a.q : a.v) / den * 100, tg = p ? p.target : 0; const band = p ? (pol.type === 'flex' ? [p.min, p.max] : [tg, tg]) : [0, 0]; const d = act < band[0] ? act - band[0] : act > band[1] ? act - band[1] : 0; ad += Math.abs(d); return { s, act, tg, d: act - tg, out: d, q: a.q, v: a.v, inPolicy: !!p }; }); rows.push({ m: x.m, c: m.c, q: x.q, v: x.v, sup, score: 100 - Math.min(100, ad / 2), type: pol.type, max: Math.max(...sup.map(s => Math.abs(s.out))) }); dev += Math.min(100, ad / 2) * x.v; tv += x.v; }
  return { rows: rows.sort((a, b) => b.max * Math.log(b.v) - a.max * Math.log(a.v)), score: tv ? 100 - dev / tv : null };
}
export function concentration(facts) { const s = {}; let t = 0; for (const r of facts) if (r.st === 'Direct' && r.t >= NOW) { const v = r.plan || 0; s[r.s] = (s[r.s] || 0) + v; t += v; } const e = Object.values(s).sort((a, b) => b - a); return t ? { top5: sum(e.slice(0, 5)) / t * 100, hhi: sum(e, x => (x / t * 100) ** 2) } : { top5: 0, hhi: 0 }; }
export function scenarioCtx(base, p) { return { ...base, shock: { cu: p.cu, al: p.al, hrc: p.hrc, hips: p.poly, pp: p.poly, sm: p.poly, fx: p.fx }, pricePct: p.price, freightPct: p.freight, capPct: p.cap ? { pct: p.cap, s: p.capS || null } : null, adj: { ...(base.adj || {}), dem: { ...(base.adj?.dem || {}), [p.demC || 'all']: (base.adj?.dem?.[p.demC || 'all'] || 0) + (p.dem || 0) }, mode: p.mode === 'policy' ? base.adj?.mode : p.mode, redistribute: p.redis || base.adj?.redistribute } }; }
export function planStats(R, ctx) { const f = R.facts.filter(r => r.t >= NOW); const spend = sum(f, r => r.plan || 0); let over = 0, dv = 0, dt = 0, unmet = 0; for (const [k, a] of Object.entries(R.alloc)) { const pr = matById[k.split('|')[0]].pAvg; unmet += a.unmet * pr; for (const r of a.rows) { if (r.over) over++; dv += Math.abs(r.q - r.tq) * pr / 2; } dt += a.D * pr; } return { spend, unmet, short: R.short.length, over, sobDev: dt ? dv / dt * 100 : 0, ...concentration(f), fyFac: sum(R.facts.filter(r => r.t >= 12 && r.t <= 23), facOf) }; }
export const LINE_COUNT = LINES.length;
export { sum, clamp, range, quarterOf, IND };

// Quality and delivery ratings are simulated for the demo. The three example suppliers use the agreed example values.
export function ratingOf(s) { const ex = { 'EX-A': [98.6, 96], 'EX-B': [97.9, 93], 'EX-C': [99.1, 91] }[s]; if (ex) return { q: ex[0], ot: ex[1] }; return { q: +(96.8 + hash('ql' + s) * 2.9).toFixed(1), ot: Math.round(86 + hash('ot' + s) * 12) }; }
export const openPO = (m, s, t) => SEEDOPEN.get(m + '|' + s + '|' + t) || null;
export const indexKnown = c => !!COMMODITIES[c]?.idx;

/* ---------- cost parts, product structure, exposure, matching ---------- */
// Simulated AICM breakdown. A category without an index link has no parts, so nothing is made up.
export function costParts(m) {
  const k = COMMODITIES[m.c]; if (m.demo) return { price: 520, should: 485, src: 'Worked example', parts: [['Raw materials', 298], ['Conversion', 112], ['Freight and packing', 31], ['Margin', 44]] }; if (!k?.idx) return null;
  const pr = priceOf(m, m.elig[0], NOW), sh = pr * (.93 + hash('sc' + m.id) * .05), raw = sh * k.w, rest = sh - raw, fr = rest * (.14 + hash('fr' + m.id) * .06), mg = rest * (.2 + hash('mg' + m.id) * .08);
  return { price: pr, should: sh, src: 'Simulated AICM model', idx: k.idx, parts: [[idxById[k.idx].n, raw], ['Conversion', rest - fr - mg], ['Freight and packing', fr], ['Margin', mg]] };
}
const FG = [['FG-101', 'Room AC outdoor unit, 1.5 ton'], ['FG-102', 'Room AC indoor unit, 1.5 ton'], ['FG-103', 'Room AC outdoor unit, 1 ton'], ['FG-104', 'Room AC indoor unit, 1 ton'], ['FG-105', 'Window AC, 1.5 ton']];
export function bomOf(m) { // simulated parents and quantity per unit
  const per = { NOS: 1, KG: .2 + hash('bq' + m.id) * 2.4 }[m.u] ?? .5 + hash('bq' + m.id); const side = /compress|steel|valve|refriger/i.test(m.c) ? [0, 2, 4] : /controller|mould|granule/i.test(m.c) ? [1, 3, 4] : [0, 1, 2]; const n = 1 + Math.floor(hash('bn' + m.id) * side.length);
  return (m.demo ? [0] : side.slice(0, n)).map(i => ({ id: FG[i][0], n: FG[i][1], per: +per.toFixed(3), u: m.u, ver: 'V' + (1 + Math.floor(hash('bv' + m.id + i) * 3)), from: 12 }));
}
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
    if (r.poQ && short / r.poQ > .045) rows.push({ k: 'Received less than ordered', m: r.m, p: r.p, s: r.s, t: r.t, ordered: r.poQ, received: rq, diff: short, val: short * r.grn / (r.q || 1), u: matById[r.m].u, src: r.src });
    if (noInv > 1e6) rows.push({ k: 'Received, not invoiced', m: r.m, p: r.p, s: r.s, t: r.t, ordered: r.grn, received: r.inv, diff: noInv, val: noInv, u: 'INR', src: r.src }); if (r.ret) rows.push({ k: 'Returned to supplier', m: r.m, p: r.p, s: r.s, t: r.t, ordered: rq, received: r.q, diff: r.ret, val: r.retV, u: matById[r.m].u, src: r.src }); }
  return rows.sort((a, b) => b.val - a.val);
}
export const RISK = s => { const r = ratingOf(s); return r.q < 97.4 || r.ot < 88 ? 'High' : r.q < 98.2 || r.ot < 92 ? 'Medium' : 'Low'; };
const V = 'Version 1, 22 Dec 2026';
export const DEFS = {
  forecast: { n: 'Forecast for the period', what: 'What the period will cost in all.', how: 'Actual + committed + not ordered yet', src: 'MRN and invoice records, open orders, allocated demand at the price of its month', ver: V },
  budget: { n: 'Approved budget', what: 'The amount Finance has approved.', how: 'Approved budget lines, with the latest approved change', src: 'Budget register', ver: V },
  variance: { n: 'Against budget', what: 'How far the forecast is from the budget.', how: 'Forecast - approved budget', src: 'Same records as both figures', ver: V },
  actual: { n: 'Invoiced', what: 'Posted invoices, after returns and credits, without recoverable tax.', how: 'Invoice value - returns and credits', src: 'Invoice records, May 2026 from the MRN extract', ver: V },
  receipts: { n: 'Received', what: 'Value of goods received. Shown apart, never added to invoices.', how: 'Net received quantity x order price', src: 'MRN records', ver: V },
  commit: { n: 'Committed', what: 'Open orders not yet received, and goods received but not invoiced.', how: 'Open order value + received not invoiced', src: 'Open orders and MRN records', ver: V },
  uncovered: { n: 'Not ordered yet', what: 'Planned need with no order behind it.', how: '(Allocated quantity - open order quantity) x price of the month', src: 'Demand plan, allocation and price forecast', ver: V },
  adherence: { n: 'Agreed share followed', what: 'How closely buying followed the share rules.', how: '100 - half of all share gaps, weighted by value. A range rule counts only what falls outside it', src: 'Orders or receipts of closed months, approved share rules', ver: V },
  unmet: { n: 'Units with no supplier', what: 'Need that no allowed supplier can make.', how: 'Demand - allocated quantity', src: 'Demand plan, verified capacity, share rules', ver: V },
  capacity: { n: 'Capacity problems', what: 'Months where an agreed share is above what a supplier can make.', how: 'Agreed quantity > verified capacity', src: 'Verified capacity', ver: V },
  demand: { n: 'Quantity to buy', what: 'Net purchase need.', how: 'Need + safety stock - stock - open receipts - internal supply, never below zero. A figure that is already net is used as it is', src: 'SAP and PPC demand (simulated)', ver: V },
  saving: { n: 'Savings', what: 'Three separate figures. Do not add them.', how: 'Possible: price - should cost. Projected: price - agreed price. Realized: checked receipts x agreed difference', src: 'AICM and COIN records (simulated)', ver: V },
  rod: { n: 'Copper rod price', what: 'Price per kg for 8 mm rod.', how: '((LME + premium) x factor x exchange rate + charges) / 1,000, plus interest for 75 days', src: 'Commodity Tracker, 8mm Rod Price, J4:J11', ver: V },
};
