/* Every page fits the window on a computer, so nobody has to scroll the page.
   1. The whole app is drawn a little smaller on a low window. 2. Long tables get exactly the height that is left and scroll inside.
   3. When that is not enough, rows get tighter and then the page is drawn slightly smaller. Phones and tablets scroll as usual. */
export const Z = { app: 1, page: 1 };
const wide = () => innerWidth > 1100, root = document.documentElement;
export const vw = () => innerWidth / Z.app, tipZ = () => Z.app * Z.page;
export function sizeApp() { Z.app = wide() ? Math.max(.8, Math.min(1, innerHeight / 850, innerWidth / 1560)) : 1; root.style.zoom = Z.app === 1 ? '' : Z.app; root.style.setProperty('--H', innerHeight / Z.app + 'px'); root.style.setProperty('--W', innerWidth / Z.app + 'px'); }
const LV = [[1, 1, 300], [2, 1, 240], [2, .95, 200], [2, .9, 170], [2, .86, 150], [2, .82, 140]]; /* row spacing, page size, smallest table */
const seen = {}; /* what fitted last time, so a click does not measure everything again */
export function fitPage(m) {
  if (!m) return; const st = m.style, set = (d, z, mn, sq) => { m.dataset.d = d; st.setProperty('--z', z); st.setProperty('--mn', mn + 'px'); st.setProperty('--sq', sq + 'px'); };
  if (!wide()) { delete m.dataset.d; for (const k of ['--z', '--mn', '--sq', 'overflow-y']) st.removeProperty(k); Z.page = 1; return; }
  st.overflowY = 'hidden'; const mar = m.querySelector('.mar'), over = () => Math.max(m.scrollHeight - m.clientHeight, mar ? mar.scrollHeight - mar.clientHeight : 0) > 1, top = m.scrollTop;
  for (const [i, [d, z, mn]] of LV.entries()) {
    const fits = q => { set(d, z, mn, q); return !over(); }, key = [location.hash.split('/')[1], innerWidth, innerHeight, i].join(), was = seen[key]; Z.page = z;
    if (!fits(2000)) { if (i < LV.length - 1) continue; set(d, z, mn, 0); break; }
    if (was != null && (was < -790 || !fits(was - 6)) && fits(was)) break;
    let lo = -800, hi = 1200; while (hi - lo > 3) { const c = (lo + hi) / 2; if (fits(c)) hi = c; else lo = c; }
    set(d, z, mn, seen[key] = hi); break;
  }
  if (over()) st.overflowY = 'auto';
  m.scrollTop = top;
}
