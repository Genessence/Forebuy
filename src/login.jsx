/* Sign in. A demo gate: it opens the right role, it does not protect the data. */
import { useState, useEffect, useRef } from 'react'; import * as S from './store.js'; import logo from './amber-logo.png';
const K = 'forebuy.in', LAST = 'forebuy.last'; export const signedIn = () => { try { return !!sessionStorage.getItem(K); } catch { return false; } }, signOff = () => { try { sessionStorage.removeItem(K); } catch { } };
const last = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
export function Login({ onIn, restore }) {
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
    <section className="lgf" aria-label="About Forebuy"><h2>Know what to buy, who supplies it and what it will cost.</h2>{L.length > 0 && <div className="lgc"><header><b>Demo logins</b><span>Choose one to fill it in</span></header><table><thead><tr><th>Role</th><th>Email</th><th>Password</th></tr></thead><tbody>{L.map(x => <tr key={x.id} className={x === on ? 'on' : ''} onClick={() => { pick(x); btn.current?.focus(); }}><td><button type="button" aria-pressed={x === on}>{x.n}</button></td><td>{x.mail}</td><td>{x.pw}</td></tr>)}</tbody></table></div>}</section></div>;
}
