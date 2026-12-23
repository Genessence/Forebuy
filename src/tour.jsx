/* The guided tour. It lights up one part of the real app at a time. On a "your turn" step the lit part can be used, and the tour goes on when it is done.
   Everything tried during a tour is practice: the plan and the records are put back at the end. */
import { useState, useEffect, useLayoutEffect, useRef } from 'react'; import * as E from './engine.js'; import * as S from './store.js'; import { useApp, B1, B2, num, supName } from './ui.jsx'; import { Z } from './fit.js'; import { PT, CHAP } from './pagetext.js';
const all = (q, r = document) => [...r.querySelectorAll(q)], one = (q, r = document) => r.querySelector(q), txt = e => e.innerText.replace(/\s+/g, ' ').trim();
const sec = h => all('main h1,main h2').find(e => txt(e).startsWith(h))?.closest('.r,.col,.lav,.sky,.lime,.warm'), btn = (t, r = 'main') => all(r + ' button').find(b => txt(b).startsWith(t) && !b.disabled), fld = (l, r = 'main') => all(r + ' label').find(e => txt(e).startsWith(l))?.querySelector('input,textarea') || one(`${r} :is(input,textarea)[aria-label^="${l}"]`);
const fill = (e, v) => { if (!e) return; e.focus(); Object.getOwnPropertyDescriptor(e.constructor.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); e.blur(); }, wait = ms => new Promise(r => setTimeout(r, ms));
const top = () => one('main .r'), waiting = s => s.docs.filter(d => d.status === 'Submitted').length, last = E.NOW + 1;
const example = () => { const m = E.matById[E.EXAMPLE]; return m ? m.id + '~' + last : ''; }, gap = s => { const m = E.matById[E.EXAMPLE], a = m && E.allocMonth(m, last, s.approved, { mode: 'fixed', redistribute: false }), x = a?.rows.find(r => r.tq > r.cap); return a?.unmet > 0 && x ? `${supName(x.s)} should make ${num(x.tq)} but can make only ${num(x.cap)}. So ${num(a.unmet)} units have no supplier.` : 'When a supplier cannot make its share, the part without a supplier shows here.'; };
/* p page, s its detail, q what to light up, t title, b text. turn = what the person does, done = when it counts, auto = do it for them. free = the lit part can be tried */
export const TOURS = {
  cm: [
    { p: 'command', q: () => one('.rail'), t: 'Find your way', b: 'Everything is in these groups. Start with Command, it shows what needs you today. Guide explains every page.' },
    { p: 'command', q: () => sec('Command Center'), t: 'Where the year will end', b: 'The large figure is the forecast for the full year. The bar splits it into invoiced, committed and not ordered. Below it are your tasks, and each one opens the place where you finish it.' },
    { p: 'command', q: () => btn('₹'), t: 'See what is behind a figure', b: 'No figure is typed in by hand. Every total opens the records it is made of.', turn: 'Click the forecast', done: () => !!one('.drw') },
    { p: 'command', q: () => one('.drw'), keep: 1, free: 1, t: 'The records behind it', b: 'Group them, save them as CSV, or read how the figure is worked out. This works on every total in Forebuy.' },
    { p: 'demand', q: () => sec('Demand plan'), t: 'What do we need?', b: 'Need by material and month. It works like Excel: select a cell, type, or paste a block. Your changes go to a draft and not to the approved plan.' },
    { p: 'alloc', s: example, q: () => sec('Not covered') || top(), t: 'Who can supply it?', b: gap },
    { p: 'alloc', s: example, q: () => btn('Share out the shortage'), t: 'Fix the shortage', b: 'Move what one supplier cannot make to the others, inside the limits you agreed.', turn: 'Click Share out the shortage', done: () => btn('Share out the shortage')?.getAttribute('aria-pressed') === 'true' },
    { p: 'alloc', s: example, q: () => sec('Where the cost changes') || top(), t: 'What does it cost?', b: 'The price and cost for each supplier, before and after. The Checks tab says why each supplier got its quantity.' },
    { p: 'alloc', s: example, ready: () => { const b = btn('Share out the shortage'); if (!btn('Send for approval') && b?.getAttribute('aria-pressed') !== 'true') b?.click(); }, q: () => btn('Send for approval') ? [fld('Reason'), btn('Send for approval')] : [], t: 'Send it for approval', b: 'You prepare plans, you do not approve them. Say why, then send.', turn: 'Write a reason and click Send for approval', done: (s, a) => waiting(s) > waiting(a), auto: async () => { if (fld('Reason')) fill(fld('Reason'), 'Cover the January shortage'); await wait(150); btn('Send for approval')?.click(); } },
    { p: 'approve', q: () => sec('Waiting for') || top(), t: 'Then it waits for a decision', b: 'The approver says yes or sends it back with a note. Until then the approved plan does not change.' },
    { p: 'scenario', q: () => btn('New scenario'), t: 'Ask “what if?”', b: 'Test a price, the rupee or the demand without touching the plan.', turn: 'Click New scenario', done: () => !!one('.spn') },
    { p: 'scenario', q: () => one('.spn') || top(), keep: 1, free: 1, t: 'Move a slider', b: 'Try it. The figures at the top of this panel and the last column beside it follow while you drag.' },
    { p: 'market', q: () => sec('Market overview'), t: 'Watch market prices', b: 'Copper, aluminium, steel, plastics and the dollar, with the spend tied to each. Your outlook moves the planned prices.' },
    { p: 'command', q: () => one('.ctx'), t: 'Filters, search and your role', b: 'Filter by plant, category or period up here, and every figure follows. Search finds any material or supplier. The round button changes role, starts this tour again or signs you out.' },
  ],
  head: [
    { p: 'command', q: () => all('.rail button').find(b => b.title === 'Spend') || one('.rail'), t: 'Requests come to you', b: 'You approve or return sourcing plans. The number here is how many wait for you.' },
    { p: 'approve', q: () => one('main .lav'), t: 'Your list', b: 'Yours come first, with the day each one is due. Budgets are in the list too, but only Finance can decide those.' },
    { p: 'approve', q: () => one('main .warm'), t: 'What would change', b: 'The old value beside the new one, and the effect on the year in rupees. You see it before you decide.' },
    { p: 'approve', q: () => sec('Your decision'), t: 'Decide', b: 'Approve, or write a note and send it back. A returned request keeps its number and its history.', turn: 'Click Approve', done: (s, a) => waiting(s) < waiting(a), auto: () => btn('Approve')?.click() },
    { p: 'actual', q: () => sec('Share followed'), t: 'Do we keep our word?', b: 'The agreed share against what was really ordered or received. Large gaps need a reason.' },
    { p: 'capacity', q: () => sec('Over capacity'), t: 'Who is asked for too much?', b: 'Suppliers whose agreed share is more than they can make. These become shortages if nobody acts.' },
    { p: 'exposure', q: () => sec('If LME Copper moves') || top(), free: 1, t: 'What if copper moves?', b: 'Move the slider and see what a price change would cost on everything not ordered yet.' },
  ],
  fin: [
    { p: 'spend', q: () => sec('Spend and budget'), t: 'Budget, forecast and difference', b: 'Direct materials, indirect and CAPEX together. Group by category, plant, supplier or month. Select any figure to see its records.' },
    { p: 'spend', q: () => sec('Why the forecast moved'), t: 'Why did it move?', b: 'The difference is split into demand, material price, the dollar and the rest, so you can ask the right person.' },
    { p: 'approve', q: () => one('main .warm'), t: 'Budget requests come to you', b: 'Only Finance can approve a budget. You see the change, who asked for it, and what it does to the year.' },
    { p: 'approve', q: () => sec('Your decision'), t: 'Decide', b: 'Approve, or return it with a note, for example to ask for proof of a price.', turn: 'Click Approve', done: (s, a) => waiting(s) < waiting(a), auto: () => btn('Approve')?.click() },
    { p: 'budget', q: () => sec('Set budget'), t: 'The budget, line by line', b: 'By quarter, month or year, beside the forecast. The Commodity Manager proposes new values here, and they reach you as a request.' },
    { p: 'capex', q: () => sec('CAPEX projects'), t: 'Projects', b: 'Budget, paid, ordered and what is left for each project. Select one to see its milestones.' },
    { p: 'match', q: () => sec('Order checks'), t: 'Where the papers do not agree', b: 'Goods received but not invoiced, short deliveries and returns. This is the list to clear before closing a month.' },
  ],
  data: [
    { p: 'data', q: () => sec('Data health'), t: 'Can we trust the figures?', b: 'Each source, how many rows were accepted and when it was last updated.' },
    { p: 'data', q: () => sec('Open issues'), t: 'What needs you', b: 'Old prices, missing codes and files that are not finished. Open takes you to the place where you fix it.' },
    { p: 'records', s: () => 'receipts', q: () => sec('Tables'), t: 'Every record behind the app', b: 'Receipts, materials, suppliers, budgets, prices and more. You are the only role that can add, change or delete them.' },
    { p: 'records', s: () => 'receipts', q: () => one('main .sheet td .lk'), t: 'Change a record', b: 'Let us change what we paid for one delivery.', turn: 'Click the first receipt', done: () => !!one('.dlg') },
    { p: 'records', s: () => 'receipts', q: () => one('.dlg') || top(), keep: 1, t: 'Change its price', b: 'Type a new price and save. This is practice, so nothing can break.', turn: 'Change the price and click Save', done: (s, a, d) => S.db() !== d, auto: async () => { const e = fld('Price', '.dlg'); fill(e, String(Math.round((parseFloat(String(e?.value).replace(/,/g, '')) || 100) * 1.5))); await wait(150); btn('Save', '.dlg')?.click(); } },
    { p: 'command', q: () => sec('Command Center'), t: 'Every page follows', b: (s, db) => `${S.db() !== db ? 'You changed it once.' : 'A record is changed once, in one place.'} The spend, the forecast and the difference to the budget are all worked out again. Ctrl and Z takes a change back.` },
    { p: 'sources', q: () => sec('Record a correction'), t: 'A wrong market price?', b: 'Record the right one with a reason and proof. The first reading is always kept, and sourcing must accept the new one.' },
    { p: 'access', q: () => top(), t: 'Who may do what', b: 'The rights of each role. Beside it you choose which categories and plants the Commodity Manager may work with.' },
    { p: 'activity', q: () => sec('Backup'), t: 'Backup and start again', b: 'Save a backup file here. Reset brings back the first demo data, which is useful before a meeting.' },
  ],
  sup: [
    { p: 'capacity', q: () => top(), t: 'Only your own materials', b: 'You see what Amber plans to buy from you, and what you said you can make. No other supplier, price or page is shown.' },
    { p: 'capacity', q: () => btn('Change'), t: 'Can you make more, or less?', b: 'Tell Amber early, so it can plan with the right figure.', turn: 'Click Change', done: () => !!one('.dlg') },
    { p: 'capacity', q: () => one('.dlg') || top(), keep: 1, t: 'Send a new figure', b: 'Type the quantity and what changes, for example a third shift.', turn: 'Fill it in and click Send to Amber', done: (s, a) => s.capProps.length > a.capProps.length, auto: async () => { fill(fld('New quantity', '.dlg'), '95000'); fill(fld('What changes', '.dlg'), 'Third shift'); await wait(150); btn('Send to Amber', '.dlg')?.click(); } },
    { p: 'capacity', q: () => sec('What you have sent'), t: 'It waits for a check', b: 'Your figure shows as To verify. Amber uses it only after the Commodity Manager has checked it.' },
    { p: 'capacity', q: () => one('button.me'), t: 'Sign out here', b: 'This button also starts the tour again.' },
  ],
};
/* a chapter of the guide as a walk through its pages */
export const walk = c => CHAP[c].map(p => ({ p, q: top, t: PT[p][0], b: PT[p][1], role: 'cm' }));
export const NEXT = { cm: 'head', head: 'fin', fin: 'data', data: 'sup' }, FACTS = {
  cm: ['See where the year will end against the budget', 'Fix a shortage and send the plan for approval', 'Test prices and demand in a scenario'], head: ['See what waits for your decision', 'Approve a plan, or return it with a note', 'Check shares, capacity and price risk'], fin: ['See budget, forecast and why they differ', 'Decide on a budget request', 'Check projects and open invoices'],
  data: ['See if the data can be trusted', 'Change a record and watch every page follow', 'Set who may see what, and take a backup'], sup: ['See what Amber plans to buy from you', 'Send a new capacity figure', 'Follow what happens to it'] };
const KEY = 'forebuy.tours'; export const toured = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, mark = (r, v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...toured(), [r]: v })); } catch { } };
export const mins = r => Math.max(1, Math.round(TOURS[r].length * 11 / 60));

/* first sign-in with a role */
export function Welcome({ role, onStart, onClose }) {
  const b = useRef(); useEffect(() => { b.current.querySelector('.b1').focus(); }, []); const R = S.ROLES[role];
  return <div className="twl" ref={b} role="dialog" aria-modal="true" aria-label="Welcome to Forebuy" onKeyDown={e => { if (e.key === 'Escape') onClose(); }}><div><p className="m">Welcome to Forebuy</p><h2>You are the {R.n}</h2><p>{R.d.replace(' (simulated)', '')}. In about {mins(role)} minute{mins(role) > 1 ? 's' : ''} you will:</p>
    <ol>{FACTS[role].map((x, i) => <li key={x}><i>{i + 1}</i>{x}</li>)}</ol><p className="m s13">You click in the real app. It is practice: everything is put back at the end.</p><div className="row"><B1 onClick={onStart}>Start the tour</B1><B2 onClick={onClose}>Skip for now</B2></div></div></div>;
}

export function Tour({ kind, home, end, next, tidy }) {
  const { s, up, go, closeAll, page, toast } = useApp(), W = !TOURS[kind], L = W ? walk(kind) : TOURS[kind], [i, setI] = useState(0), [box, setBox] = useState(null), [fin, setFin] = useState(false), [pos, setPos] = useState(null);
  const snap = useRef({ s, db: S.db() }), at = useRef({ s, db: S.db() }), card = useRef(), st = L[i], live = useRef(s); live.current = s; const [was, setWas] = useState(-1), byBack = useRef(false), turn = !!st.turn && was !== i, busy = useRef(false);
  const shut = () => { closeAll(); all('.dlg > header [aria-label="Close"]').forEach(b => b.click()); };
  const back = () => { tidy(); const { s: s0, db } = snap.current; if (S.db() === db && live.current === s0) return; up(x => { const y = S.db() !== db ? S.undoData(x, db, {}, 'Tour practice') : x; return { ...s0, role: y.role, recent: y.recent, rev: (y.rev || 0) + 1 }; }); };
  const leave = r => { shut(); back(); if (!r) up(x => ({ ...x, role: home })); r ? next(r) : end(); };
  const skip = () => { leave(); toast('Tour skipped. The ? button at the top starts it again.'); };
  /* open the page of this step */
  useLayoutEffect(() => { const x = L[i]; if (!x.keep) shut(); const r = W ? (home === 'sup' ? 'cm' : home) : kind; up(y => { const f = { ...y.filters, stream: 'all', plant: 'all', ent: 'all', commodity: 'all', period: 'FY' }; return y.role === r && JSON.stringify(f) === JSON.stringify(y.filters) ? y : { ...y, role: r, filters: f }; }); if (!x.keep) go(x.p, typeof x.s === 'function' ? x.s() : ''); at.current = { s: live.current, db: S.db() }; busy.current = false; setBox(null); }, [i]);
  useEffect(() => { if (page === st.p) at.current = { s: live.current, db: S.db() }; }, [i, page]);
  const step = d => { if (i + d >= L.length) { shut(); mark(kind, 1); back(); setFin(true); } else if (i + d >= 0) { byBack.current = d < 0; setWas(-1); setI(i + d); } };
  /* a skipped step takes the steps that need it along. Back never lands on something that was closed */
  const pass = () => { let n = i + 1; while (L[n]?.keep) n++; step(n - i); }, prev = () => { let n = i - 1; while (n > 0 && L[n].keep) n--; step(n - i); };
  /* follow the lit part, and notice when the person has done it */
  useEffect(() => { if (fin) return; let n = 0, key = '', shown = false, seen = false; const f = () => { const o = L[i], old = () => { seen = true; setWas(i); }; if (n === 2) o.ready?.(); if (o.turn && byBack.current && n === 3) { if (o.done(live.current, at.current.s, at.current.db)) old(); } /* Back to a step that is already done: stay, and offer Next */
      if (o.turn && !seen && n > (byBack.current ? 3 : 2) && o.done(live.current, at.current.s, at.current.db)) { clearInterval(id); return setTimeout(() => step(1), 250); }
      const e = [o.q()].flat().filter(x => x?.isConnected); n++; if (!e.length && byBack.current && o.turn && n > 9) { if (!seen) old(); e.push(top()); } if (!e.length) { if (n > 16) setBox(b => b === false ? b : false); return; } if (!shown) { shown = true; e[0].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      const R = e.map(x => x.getBoundingClientRect()), z = Z.app, p = 6, l = Math.max(4, Math.min(...R.map(r => r.left)) - p), t = Math.max(4, Math.min(...R.map(r => r.top)) - p), r = Math.min(innerWidth - 4, Math.max(...R.map(r => r.right)) + p), b = Math.min(innerHeight - 4, Math.max(...R.map(r => r.bottom)) + p), k = [l, t, r, b].map(Math.round).join(); if (k !== key && r > l && b > t) { key = k; setBox({ l: l / z, t: t / z, w: (r - l) / z, h: (b - t) / z }); } };
    const id = setInterval(f, 110); f(); return () => clearInterval(id); }, [i, fin]);
  /* put the card where it hides least */
  useLayoutEffect(() => { const c = card.current; if (!c) return; const z = Z.app, w = c.offsetWidth, h = c.offsetHeight, W0 = innerWidth / z, H0 = innerHeight / z, g = 14; if (!box || fin) { setPos({ left: (W0 - w) / 2, top: (H0 - h) / 2 }); return; } const cl = (v, m) => Math.max(10, Math.min(v, m - 10)); const { l, t, w: bw, h: bh } = box;
    if (innerWidth < 700) { const up = t + bh / 2 > H0 / 2 || (turn && bh > H0 * .6); setPos({ left: 10, top: up ? 10 : H0 - h - 10 }); return; }
    const o = [[W0 - l - bw - g, () => ({ left: l + bw + g, top: cl(t, H0 - h) }), w], [l - g, () => ({ left: l - g - w, top: cl(t, H0 - h) }), w], [H0 - t - bh - g, () => ({ left: cl(l, W0 - w), top: t + bh + g }), h], [t - g, () => ({ left: cl(l, W0 - w), top: t - g - h }), h]].find(([room, , need]) => room >= need + 10); setPos(o ? o[1]() : { left: cl(l + bw - w - 16, W0 - w), top: cl(t + bh - h - 16, H0 - h) }); }, [box, i, fin]);
  useEffect(() => { const f = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fin ? leave() : skip(); } else if (!fin && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); if (e.key === 'ArrowLeft') prev(); else if (!turn) step(1); } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); });
  useEffect(() => { const t = setTimeout(() => { if (!document.activeElement?.closest?.('.dlg input')) card.current?.querySelector('.b1')?.focus({ preventScroll: true }); }, 60); return () => clearTimeout(t); }, [i, fin]);
  const doIt = async () => { if (busy.current) return; busy.current = true; await (st.auto || (() => [st.q()].flat().find(Boolean)?.click()))(); setTimeout(() => { busy.current = false; }, 900); };
  const nr = !W && NEXT[kind], B = box || { l: -20, t: -20, w: 0, h: 0 }, open = (turn || st.free) && !fin;
  return <div className="tour"><div className={'thl' + (turn && !fin ? ' go' : '')} style={fin ? { left: -20, top: -20, width: 0, height: 0 } : { left: B.l, top: B.t, width: B.w, height: B.h }} />
    {open && box ? <><i style={{ left: 0, top: 0, right: 0, height: B.t }} /><i style={{ left: 0, top: B.t + B.h, right: 0, bottom: 0 }} /><i style={{ left: 0, top: B.t, width: B.l, height: B.h }} /><i style={{ left: B.l + B.w, top: B.t, right: 0, height: B.h }} /></> : <i style={{ inset: 0 }} />}
    <div className="tcd" ref={card} role="dialog" aria-label="Guided tour" style={pos || { left: 0, top: 0, visibility: 'hidden' }}>
      {fin ? <><h2>{W ? 'That is this part' : `That is the ${S.ROLES[kind].n} tour`}</h2><p>{W ? 'Go on in the guide, or try the pages yourself.' : 'What you tried was practice, and it has been put back.'}{nr && <> Next in the story: the <b className="k">{S.ROLES[nr].n}</b>.</>}{kind === 'sup' && ' You have now seen how each role works with the others.'}</p><footer>{nr ? <><B2 onClick={() => leave()}>Finish</B2><B1 onClick={() => leave(nr)}>See it as {S.ROLES[nr].n}</B1></> : <B1 onClick={() => leave()}>Finish</B1>}</footer></>
        : <><header><span>{W ? 'Guide' : S.ROLES[kind].n}, {i + 1} of {L.length}</span>{i < L.length - 1 && <button type="button" className="tsk" onClick={skip}>Skip tour</button>}</header><div className="tpr" aria-hidden="true">{L.map((x, k) => <b key={k} className={k <= i ? 'on' : ''} />)}</div>
          <div aria-live="polite"><h2>{st.t}</h2><p>{typeof st.b === 'function' ? st.b(snap.current.s, snap.current.db) : st.b}</p>{turn && <p className="tyt">Your turn: {st.turn}.</p>}{st.free && <p className="tyt">You can try it now.</p>}</div>
          <footer>{turn && <button type="button" className="tsk" onClick={pass}>Skip step</button>}{i > 0 && <B2 onClick={prev}>Back</B2>}{turn ? <B1 onClick={doIt}>Do it for me</B1> : <B1 onClick={() => step(1)}>{i === L.length - 1 ? 'Done' : 'Next'}</B1>}</footer></>}</div></div>;
}
