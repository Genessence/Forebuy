/* Sign in. A demo gate: it opens the right role, it does not protect the data. */
import { useState, useEffect, useRef } from 'react'; import * as E from './engine.js'; import * as S from './store.js'; import { num, supName } from './ui.jsx'; import { SUPC } from './charts.jsx'; import logo from './amber-logo.png';
const K = 'forebuy.paper.in', LAST = 'forebuy.paper.last'; export const signedIn = () => { try { return !!sessionStorage.getItem(K); } catch { return false; } }, signOff = () => { try { sessionStorage.removeItem(K); } catch { } };
const last = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
/* the worked example from the records, before and after its shortage is shared out */
function Proof({ s }) {
  const t = E.NOW + 1, m = E.matById[E.EXAMPLE], a = m && E.allocMonth(m, t, s.approved, { mode: 'fixed', redistribute: false }), b = m && E.allocMonth(m, t, s.approved, { mode: 'fixed', redistribute: true }); if (!a?.D || !b?.rows.length) return null;
  const top = Math.max(...b.rows.map(r => r.q), 1);
  return <div className="lgc"><header><b>{E.matName(m)}</b><span>{E.mLabel(t)}</span></header><p className="lgn1"><b>{num(a.D)}</b> units needed</p>
    <ul>{b.rows.map((r, i) => { const w = a.rows[i]?.q || 0, up = r.q - w; return <li key={r.s}><span>{supName(r.s)}</span><div><i style={{ width: w / top * 100 + '%', background: SUPC[i % SUPC.length] }} />{up > 0 && <i className="up" style={{ width: up / top * 100 + '%', borderColor: SUPC[i % SUPC.length] }} />}</div><b>{num(r.q)}</b></li>; })}</ul>
    <footer>{a.unmet > 0 ? b.unmet < 1 ? <><b>{num(a.unmet)}</b> units had no supplier. Now all are covered.</> : <><b>{num(b.unmet)}</b> units still need a supplier.</> : 'Every unit has a supplier.'}</footer></div>;
}
export function Login({ s, onIn, restore }) {
  const L = S.db().logins || [], first = L.find(x => x.id === last()) || L.find(x => x.role === 'cm') || L[0], [mail, setMail] = useState(first?.mail || ''), [pw, setPw] = useState(first?.pw || ''), [see, setSee] = useState(false), [err, setErr] = useState(''), btn = useRef();
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  const pick = x => { setMail(x.mail); setPw(x.pw); setErr(''); }, on = L.find(x => x.mail.toLowerCase() === mail.trim().toLowerCase());
  const enter = e => { e.preventDefault(); if (!on || on.pw !== pw) return setErr('That email and password do not match. Choose a role to fill them in.'); try { sessionStorage.setItem(K, on.id); localStorage.setItem(LAST, on.id); } catch { } onIn(on); };
  return <div className="lgn" role="dialog" aria-modal="true" aria-label="Sign in to Forebuy">
    <form className="lgp" onSubmit={enter}><header><img src={logo} alt="Amber" /><b>Forebuy</b></header>
      <div className="lgm"><h1>Sign in</h1><p className="m">Your details are filled in for this demo.</p>
        {L.length ? <label className="fld">Role<select className="in" value={on?.id || ''} onChange={e => pick(L.find(x => x.id === e.target.value))}>{!on && <option value="">Choose a role</option>}{L.map(x => <option key={x.id} value={x.id}>{x.n}</option>)}</select></label> : <p className="nt wt">All logins were deleted. <button type="button" className="lk ac" onClick={restore}>Bring the demo logins back</button></p>}
        <label className="fld">Email<input className="in" type="email" autoComplete="off" value={mail} onChange={e => { setMail(e.target.value); setErr(''); }} /></label>
        <label className="fld">Password<span className="lgw"><input className="in" type={see ? 'text' : 'password'} autoComplete="off" value={pw} onChange={e => { setPw(e.target.value); setErr(''); }} /><button type="button" onClick={() => setSee(!see)}>{see ? 'Hide' : 'Show'}</button></span></label>
        {err && <p className="red lge" role="alert">{err}</p>}
        <button ref={btn} className="b b1 lgb">Sign in</button></div>
      <p className="m s13">Demo sign-in. It picks a role and does not protect the data.</p></form>
    <section className="lgf" aria-label="About Forebuy"><h2>Know what to buy, who supplies it and what it will cost.</h2><Proof s={s} /></section></div>;
}
