import { useState, useRef, useEffect, useMemo as memo0, useLayoutEffect, createContext, useContext } from 'react';
import * as E from './engine.js'; import { NEEDS } from './store.js';
export const App = createContext(null); export const useApp = () => useContext(App);
/* every remembered result is worked out again after a stored record changes */
let REV = 0; E.onInit(() => { REV++; }); export const useMemo = (f, d) => memo0(f, [...d, REV]);

/* ---------- numbers and words ---------- */
const F = {}; const fm = d => F[d] || (F[d] = new Intl.NumberFormat('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const UNK = 'Not known'; const ok = v => v != null && Number.isFinite(v);
const neg = (v, s) => (v < 0 && /[1-9]/.test(s) ? '−' : '') + s;
export const num = (v, d = 0) => !ok(v) ? UNK : neg(v, fm(d).format(Math.abs(v)));
export const num2 = v => num(v, 2);
export const pls = (v, d = 0) => !ok(v) ? UNK : (v > 0 && /[1-9]/.test(fm(d).format(v)) ? '+' : '') + num(v, d);
export const rs = (v, d = 0) => !ok(v) ? UNK : neg(v, '₹' + fm(d).format(Math.abs(v)));
export const inr = v => { if (!ok(v)) return UNK; const a = Math.abs(v); return neg(v, a >= 1e7 ? `₹${fm(a >= 1e8 ? 1 : 2).format(a / 1e7)} Cr` : a >= 1e5 ? `₹${fm(1).format(a / 1e5)} lakh` : '₹' + fm(0).format(a)); };
export const cr1 = v => !ok(v) ? UNK : Math.abs(v) >= 1e7 ? neg(v, `₹${fm(1).format(Math.abs(v) / 1e7)} Cr`) : inr(v);
export const sgn = v => !ok(v) ? UNK : (v > .5 ? '+' : '') + inr(v);
export const pct = (v, d = 1) => !ok(v) ? 'Not known' : num(v, d) + '%'; export const spct = (v, d = 1) => !ok(v) ? 'Not known' : pls(v, d) + '%';
export const unit = mx => Math.abs(mx) >= 1e8 ? { k: 1e7, n: '₹ Cr', d: 1 } : Math.abs(mx) >= 1e7 ? { k: 1e7, n: '₹ Cr', d: 2 } : { k: 1e5, n: '₹ lakh', d: 1 };
export const when = s => !s ? UNK : new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
export const day = s => !s ? UNK : new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).replace('Sept', 'Sep');
export const dayY = s => !s ? UNK : new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).replace('Sept', 'Sep');
export const mon = t => E.mLabel(t).slice(0, 3); export const monY = t => E.mLabel(t).replace('-', ' 20');
export const supName = s => E.supById[s]?.n || s; export const plantName = p => E.plantById[p]?.n || p;
export const mname = id => { const m = E.matById[id]; return m ? E.matName(m) : E.PROJECTS.find(p => p.id === id)?.n || E.IND.find(r => r.id === id)?.it || NEEDS[id]?.n || id; };
const UN = { 'USD/MT': 'USD per ton', 'INR/MT': '₹ per ton', 'INR/USD': '₹ per USD', 'INR/KG': '₹ per kg', 'USD/KG': 'USD per kg', 'CNY/MT': 'CNY per ton', 'INR/L': '₹ per litre' };
export const unitName = u => UN[u] || u;
/* digits line up, commas and points stay narrow */
export const tn = v => { if (v && typeof v === 'object' && typeof v.type === 'string' && (typeof v.props.children === 'string' || typeof v.props.children === 'number')) return <v.type {...v.props}>{tn(v.props.children)}</v.type>; if (typeof v !== 'string' && typeof v !== 'number') return v; const s = String(v); if (!/\d[,.]\d/.test(s)) return s; return s.split(/(?<=\d)([,.])(?=\d)/).map((x, i) => i % 2 ? <i className="p" key={i}>{x}</i> : x); };

/* ---------- files ---------- */
const cellOut = v => { v = v == null ? '' : typeof v === 'number' ? String(+v.toFixed(4)) : String(v); if (/^[=+\-@\t\r]/.test(v) && !/^-?\d/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export function saveFile(name, text, type = 'text/csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([type === 'text/csv' ? '\ufeff' : '', text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
export const csv = (name, head, rows) => saveFile(name, [head, ...rows].map(r => r.map(cellOut).join(',')).join('\r\n'));

/* ---------- small pieces ---------- */
export const B1 = p => <button type="button" {...p} className={'b1 ' + (p.className || '')} />;
export const B2 = ({ sm, dan, ...p }) => <button type="button" {...p} className={`b2 ${sm ? 'sm' : ''} ${dan ? 'dan' : ''}`} />;
export const Lk = ({ ac, ...p }) => <button type="button" {...p} className={'lk ' + (ac ? 'ac' : '')} onClick={e => { e.stopPropagation(); p.onClick?.(e); }}>{tn(p.children)}</button>;
export const Tag = ({ k = 'nu', children, title }) => <span className={'t ' + k} title={title}>{Array.isArray(children) ? children.join('') : tn(children)}</span>;
const ST = { Submitted: ['wt', 'Waiting'], Returned: ['bad', 'Returned'], Approved: ['ok', 'Approved'], Published: ['ok', 'Published'], Draft: ['wt', 'Draft'], Verified: ['ok', 'Verified'], Proposed: ['wt', 'To verify'], Declined: ['nu', 'Declined'], Open: ['wt', 'Open'], Closed: ['ok', 'Done'], Late: ['bad', 'Late'] };
export const State = ({ s }) => { const x = ST[s] || ['nu', s]; return <Tag k={x[0]}>{x[1]}</Tag>; };
export const R = ({ c, children, ...p }) => <section {...p} className={'r ' + c}>{children}</section>;
export const Hd = ({ t, s, children }) => <header className="hd"><h1>{t}</h1>{s && <p>{s}</p>}{children && <div className="act">{children}</div>}</header>;
/* a page: tabs and filters, a sentence that says what is going on, the cards, and the margin with the one figure that matters */
export function Page({ t, s, tools, side, next, children, cls }) { const { top, rel, sub } = useApp(); return <div className={'pg ' + (cls || '')}><div className="mc">{top}<Hd t={t} s={s}>{tools}</Hd>{children}</div><aside className="mar" aria-label="In short"><div className="in2">{side}{rel(next)}</div></aside></div>; }
export const Rw = ({ c, children, g }) => <div className={'rw' + (g ? ' g' : '')} style={{ gridTemplateColumns: c }}>{children}</div>;
export const Fig = ({ v, on, k, children }) => { const n = String(v).length; return <div className="fig"><strong className={`${k || ''} ${n > 13 ? 'xs' : n > 9 ? 'sm' : ''}`}>{on ? <button type="button" onClick={on} title="See the records">{v}</button> : v}</strong>{children && <p>{children}</p>}</div>; };
export const Note = ({ t, x, children }) => <div className="note">{t && <H2 t={t}>{x}</H2>}{children}</div>;
export const H2 = ({ t, children, id }) => <div className="h2"><h2 id={id}>{t}</h2>{typeof children === 'string' ? <span>{children}</span> : children}</div>;
export const Dl = ({ o }) => <dl>{o.filter(Boolean).map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v === '' || v == null ? <span className="m">{UNK}</span> : typeof v === 'string' && v.length < 40 ? tn(v) : v}</dd></div>)}</dl>;
export const Kf = ({ v, on, children, title }) => <div className="kf">{on ? <button type="button" onClick={on} title={title || 'See the records'}>{v}</button> : <b>{v}</b>}{children && <span>{children}</span>}</div>;
export const Seg = ({ v, on, o, label }) => <div className="seg" role="group" aria-label={label}>{o.map(([k, n]) => <button type="button" key={k} aria-pressed={v === k} onClick={() => on(k)}>{n}</button>)}</div>;
export const Fld = ({ l, children }) => <label className="fld">{l}{children}</label>;
export const Emp = ({ t, children, act }) => <div className="emp"><b>{t}</b>{children}{act && <div className="row">{act}</div>}</div>;
export const Diff = ({ v, u }) => !ok(v) ? <span className="m">None</span> : <span className={v > 0 && num(v / u.k, u.d) !== num(0, u.d) ? 'red' : v < 0 && num(v / u.k, u.d) !== num(0, u.d) ? 'grn' : 'm'}>{tn(pls(v / u.k, u.d))}</span>;
const Glass = () => <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>;
export const Find = ({ v, on, ph, w }) => <label className="find" style={w ? { width: w } : null}><Glass /><input aria-label={ph} placeholder={ph} value={v} onChange={e => on(e.target.value)} /></label>;
export const Icon = { x: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>, find: <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.2" /><path d="M13 13l4 4" /></svg>, dn: <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5L5 7l3.5-3.5" /></svg>, back: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 5l-5 5 5 5" /></svg> };
/* number box that keeps what is typed until it is left */
export function NumIn({ v, on, d = 0, cls = 'in n', bad, ...p }) {
  const [x, setX] = useState(null); const z = x == null ? null : Number(String(x).replace(/[,\s₹]/g, '')); const inv = x != null && (x.trim() === '' || !Number.isFinite(z) || (z < 0 && !p.neg));
  const { neg: _n, ...q } = p; const done = () => { if (x != null && !inv && z !== v) on(z); setX(null); };
  return <input {...q} className={cls} inputMode="decimal" aria-invalid={inv || bad || undefined} value={x ?? (v == null ? '' : num(v, d))} onFocus={e => { const el = e.target; setX(v == null ? '' : String(v)); setTimeout(() => el.select()); }} onChange={e => setX(e.target.value)} onBlur={done} onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { e.stopPropagation(); setX(null); const el = e.target; setTimeout(() => el.blur()); } }} />;
}

/* ---------- menus ---------- */
export function useOut(open, close) { const r = useRef(); useEffect(() => { if (!open) return; const f = e => { if (!r.current?.contains(e.target)) close(); }; document.addEventListener('pointerdown', f, true); return () => document.removeEventListener('pointerdown', f, true); }, [open]); return r; }
export function List({ o, v, on, find, close, left, label, children }) { // options: {v,n,x} or {g:'Heading'}
  const [q, setQ] = useState(''), W = q.toLowerCase().split(/\s+/).filter(Boolean); const L = o.filter(x => x.g ? !W.length : W.every(w => (x.n + ' ' + (x.x || '') + ' ' + (x.k || '')).toLowerCase().includes(w))).slice(0, 90), P = L.filter(x => !x.g); const [i, setI] = useState(Math.max(0, P.findIndex(x => x.v === v))); const u = useRef(), box = useRef();
  useEffect(() => { (find ? box.current : u.current)?.focus(); }, []); useEffect(() => { u.current?.querySelector('.hot')?.scrollIntoView({ block: 'nearest' }); }, [i, q]);
  const key = e => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, P.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } else if (e.key === 'Enter' || (e.key === ' ' && !find)) { e.preventDefault(); if (P[i]) { on(P[i].v); close(true); } } else if (e.key === 'Escape' || e.key === 'Tab') { e.stopPropagation(); close(true); } };
  return <div className={'pop ' + (left ? 'left' : '')} onKeyDown={key}>{find && <input ref={box} className="in" placeholder={find} aria-label={find} value={q} onChange={e => { setQ(e.target.value); setI(0); }} />}<ul ref={u} role="listbox" tabIndex={-1} aria-label={label} style={{ outline: 0 }}>{L.map((x, k) => x.g ? <li key={'g' + k} className="gh" role="presentation">{x.g}</li> : <li key={x.v} role="option" data-v={x.v} aria-selected={x.v === v} className={P[i] === x ? 'hot' : ''} onMouseMove={() => { const n = P.indexOf(x); if (n !== i) setI(n); }} onClick={() => { on(x.v); close(true); }}><span>{x.n}</span>{x.x && <em>{x.x}</em>}</li>)}{!P.length && <li className="gh">Nothing found</li>}</ul>{children}</div>;
}
export function Menu({ label, t, set, ...p }) { const [op, setO] = useState(false), b = useRef(); const close = f => { setO(false); if (f) b.current?.focus(); }; const r = useOut(op, () => setO(false)); return <div className="mn" ref={r}><button type="button" ref={b} className={set ? 'set' : ''} aria-label={label + ', ' + t} aria-haspopup="listbox" aria-expanded={op} onClick={() => setO(!op)}><span>{t}</span>{Icon.dn}</button>{op && <List {...p} label={label} close={close} />}</div>; }
/* the big one: a page title that is also the way to choose another record */
export function Pick({ label, t, ...p }) { const [op, setO] = useState(false), b = useRef(); const close = f => { setO(false); if (f) b.current?.focus(); }; const r = useOut(op, () => setO(false)); return <span className="pw" ref={r}><button type="button" ref={b} className="pick" aria-label={label + ', ' + t} aria-haspopup="listbox" aria-expanded={op} onClick={() => setO(!op)}><span title={typeof t === 'string' ? t : undefined}>{t}</span>{Icon.dn}</button>{op && <List left {...p} label={label} close={close} />}</span>; }

/* ---------- links to records ---------- */
export const Mat = ({ id, t }) => { const { go, open } = useApp(); const m = E.matById[id]; return <Lk title={mname(id)} onClick={() => m ? go('material', id) : open({ k: 'drill', title: mname(id), def: id, pick: r => r.m === id })}>{t || mname(id)}</Lk>; };
export const Sup = ({ id }) => { const { go } = useApp(); return <Lk title={supName(id)} onClick={() => go('supplier', id)}>{supName(id)}</Lk>; };
export const Com = ({ id }) => { const { go, open } = useApp(); return <Lk title={id} onClick={() => E.COMMODITIES[id] ? go('commodity', id) : open({ k: 'drill', title: id, pick: r => r.c === id })}>{id}</Lk>; };

/* ---------- table ---------- */
const hw = (h, q) => typeof h === 'string' ? h.length * 7 + 18 : 0;
/* a table always fits its panel: bar columns shrink to mn, then columns with the highest lo leave first, their value stays in the row tip */
function fit(cols, W, q) { let C = cols.filter(Boolean).map(c => ({ ...c, w: c.w && Math.max(c.w, hw(c.h, q) + (c.s ? 8 : 0)) })); const need = () => E.sum(C, c => c.w || c.m || 150); const gone = []; if (!W) return [C, gone]; for (const c of C) { const d = need() - W; if (d > 0 && c.mn && c.w > c.mn) c.w = Math.max(c.mn, c.w - d); } while (need() > W) { const lo = C.filter(c => c.lo).sort((a, b) => b.lo - a.lo)[0]; if (!lo) break; gone.push(lo); C = C.filter(c => c !== lo); } for (const c of C) { const d = need() - W; if (d > 0 && !c.w) c.m = Math.max(108, (c.m || 150) - d); } for (const c of C) { const o = cols.find(x => x && x.k === c.k); if (c.mn && c.w < o.w) c.w = Math.min(o.w, c.w + Math.max(0, W - need())); } return [C, gone]; }
export function Tbl({ cols, rows, foot, onRow, sel, limit = 60, h, cls = '', q, empty, after, label, rowCls }) { // col: {k,h,r,n,w,s,m,mn,lo}
  const [s, setS] = useState(null), [n, setN] = useState(limit), box = useRef(), [W, setW] = useState(0); useLayoutEffect(() => { const f = () => { const e = box.current; if (e) setW(e.clientWidth - (q ? 8 : 0)); }; f(); const o = new ResizeObserver(f); o.observe(box.current); return () => o.disconnect(); }, []);
  const [C, gone] = fit(cols, W, q); const plain = v => typeof v === 'string' || typeof v === 'number' ? v : v?.props?.children && typeof v.props.children !== 'object' ? v.props.children : null;
  const L = useMemo(() => { if (!s) return rows; const f = cols.find(c => c && c.k === s.k)?.s; if (!f) return rows; return [...rows].sort((a, b) => { const x = f(a), y = f(b); return x == null ? 1 : y == null ? -1 : (x > y ? 1 : x < y ? -1 : 0) * s.d; }); }, [rows, s]);
  const mw = E.sum(C, c => c.w || c.m || 150);
  const T = <table className={cls} style={{ minWidth: mw }}><colgroup>{C.map(c => <col key={c.k} style={c.w ? { width: c.w } : null} />)}</colgroup><thead><tr>{C.map(c => <th key={c.k} className={c.n ? 'n' : ''} title={typeof c.h === 'string' ? c.h : undefined} aria-sort={s?.k === c.k ? (s.d > 0 ? 'ascending' : 'descending') : undefined}>{c.s ? <button type="button" onClick={() => setS({ k: c.k, d: s?.k === c.k ? -s.d : -1 })}>{c.h}{s?.k === c.k ? (s.d > 0 ? ' ↑' : ' ↓') : ''}</button> : c.h}</th>)}</tr></thead>
    <tbody>{L.slice(0, n).flatMap((r, i) => { const on = sel?.(r), more = gone.map(c => { const v = plain(c.r(r)); return v == null || v === '' ? null : `${typeof c.h === 'string' ? c.h : ''}: ${v}`; }).filter(Boolean).join(', ') || undefined, a = [<tr key={r.key ?? i} title={more} className={`${onRow ? 'go' : ''} ${on ? 'sel' : ''} ${rowCls?.(r, i) || ''}`} onClick={onRow ? () => onRow(r) : undefined}>{C.map(c => { const v = c.r(r, c.w); return <td key={c.k} className={(c.n ? 'n ' : '') + (c.c || '')} title={typeof v === 'string' && v.length > 14 ? v : undefined}>{c.n ? tn(v) : v}</td>; })}</tr>]; const x = after?.(r); if (x) a.push(<tr key={'x' + (r.key ?? i)} className="open"><td colSpan={C.length}>{x}</td></tr>); return a; })}
      {!rows.length && <tr><td colSpan={C.length} style={{ height: 'auto' }}>{empty || <Emp t="Nothing here">No records match the filters.</Emp>}</td></tr>}</tbody>{foot && rows.length > 0 && <tfoot><tr>{C.map(c => <td key={c.k} className={c.n ? 'n' : ''}>{c.n ? tn(foot[c.k] ?? '') : foot[c.k] ?? ''}</td>)}</tr></tfoot>}</table>;
  const M = L.length > n && <button type="button" className="more" onClick={() => setN(n + 200)}>Show {Math.min(200, L.length - n)} more</button>;
  return q ? <div className="tw" ref={box} role="region" aria-label={label}>{T}{M}</div> : <div className={'sheet' + (h === 'fill' ? ' full' : '')} ref={box} style={h && h !== 'fill' ? { maxHeight: h } : null} tabIndex={0} role="region" aria-label={label || 'Table'}>{T}{M}</div>;
}
export const Sheet = ({ children, h, label, style }) => <div className="sheet" style={{ maxHeight: h, ...style }} tabIndex={0} role="region" aria-label={label || 'Table'}>{children}</div>;

/* ---------- dialog ---------- */
export function trap(r) { useEffect(() => { const el = r.current, old = document.activeElement; const f = e => { if (e.key !== 'Tab') return; const a = [...el.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(x => x.offsetParent); if (!a.length) return; const i = a.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); a[a.length - 1].focus(); } else if (!e.shiftKey && i === a.length - 1) { e.preventDefault(); a[0].focus(); } }; el.addEventListener('keydown', f); return () => { el.removeEventListener('keydown', f); if (old?.isConnected) old.focus?.(); }; }, []); }
export function Dialog({ t, children, onClose, foot, wide }) { const r = useRef(); trap(r); useEffect(() => { if (!r.current.contains(document.activeElement)) (r.current.querySelector('.bd input:not([type=hidden]),.bd select,.bd textarea') || r.current.querySelector('footer button:last-child') || r.current).focus(); }, []); return <><div className="shade" onClick={onClose} /><div className={'dlg ' + (wide ? 'wide' : '')} ref={r} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}><header><h2>{t}</h2><button type="button" className="ib" aria-label="Close" onClick={onClose}>{Icon.x}</button></header><div className="bd">{children}</div>{foot && <footer>{foot}</footer>}</div></>; }

/* ---------- measuring and tips ---------- */
export function useSize(min = 200) { const r = useRef(), [z, setZ] = useState([600, min]); useLayoutEffect(() => { const f = () => { const e = r.current; if (e?.clientWidth) setZ(p => p[0] === e.clientWidth && p[1] === e.clientHeight ? p : [e.clientWidth, e.clientHeight]); }; f(); const o = new ResizeObserver(f); o.observe(r.current); return () => o.disconnect(); }, []); return [r, Math.max(220, z[0]), Math.max(120, z[1])]; }
export function useTip() { const [t, setT] = useState(null); const el = t && <div className="tip" role="status" style={{ left: Math.max(6, Math.min(t.x + 14, innerWidth - 270)), top: Math.min(t.y + 16, innerHeight - 170) }}>{t.c}</div>; return [el, (e, c) => setT(c ? { x: e.clientX, y: e.clientY, c } : null)]; }
