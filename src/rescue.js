// Last help when the app cannot start: plain script, no imports, so it works even if everything else fails.
(function () {
  // Copies from before the demo data was replaced are removed from this browser.
  try { ['forebuy.paper.v1', 'forebuy.paper.data.v1', 'forebuy.paper.v1.unreadable', 'forebuy.paper.data.v1.unreadable'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { }
  var K = ['forebuy.paper.v2', 'forebuy.paper.data.v2'], NEED = ['materials', 'suppliers', 'plants', 'categories', 'entities', 'indices', 'readings', 'settings'], up = 0;
  function el(t, x, p) { var e = document.createElement(t); if (x) e.textContent = x; p.appendChild(e); return e; }
  function btn(x, f, p, c) { var b = el('button', x, p); b.type = 'button'; b.className = c || 'b2'; b.onclick = f; return b; }
  window.rescue = function (err) {
    if (up) return; up = 1; var o = el('div', '', document.body); o.id = 'rescue'; o.setAttribute('role', 'alert'); o.style.cssText = 'max-width:560px;margin:12vh auto;padding:0 20px';
    el('h1', 'Forebuy could not open', o).style.cssText = 'font-size:22px;font-weight:600;margin:0 0 10px';
    el('p', 'Something in the saved data stops it. Save a copy first, then load a backup or go back to the first demo data.', o); el('p', String(err && err.message || err || ''), o).style.cssText = 'color:#6A6678;margin:10px 0 18px;font-size:13px';
    var r = el('div', '', o); r.className = 'row'; var say;
    btn('Save a copy of my data', function () { var d = {}; try { d = JSON.parse(localStorage.getItem(K[0])) || {}; d.data = JSON.parse(localStorage.getItem(K[1])); } catch (e) { d = { v1: localStorage.getItem(K[0]), data: localStorage.getItem(K[1]) }; } var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = 'Forebuy-backup.json'; a.click(); }, r);
    var f = el('input', '', o); f.type = 'file'; f.accept = '.json'; f.hidden = true; f.onchange = function () { f.files[0].text().then(function (x) { var d = JSON.parse(x), q = d.data, bad = !q || !q.T ? 1 : window.backupFault ? window.backupFault(JSON.parse(x)) : NEED.some(function (t) { return !q || !q.T || !q.ctl || !q.T[t] || !Array.isArray(q.T[t].k) || !Array.isArray(q.T[t].r) || !q.T[t].r.length; }); if (d.v !== 1 || bad) throw 0; delete d.data; K.forEach(function (k) { var old = localStorage.getItem(k); if (old) try { localStorage.setItem(k + '.unreadable', old); } catch (e) { } }); localStorage.setItem(K[1], JSON.stringify(q)); localStorage.setItem(K[0], JSON.stringify(d)); location.reload(); }).catch(function () { say.textContent = 'That is not a Forebuy backup. Nothing was changed.'; }); };
    btn('Load a backup', function () { f.click(); }, r); var sure = 0; var b = btn('Reset demo data', function () { if (!sure) { sure = 1; b.textContent = 'Yes, remove my changes'; return; } K.forEach(function (k) { localStorage.removeItem(k); }); location.reload(); }, r, 'b2 dan');
    say = el('p', '', o); say.style.marginTop = '12px';
  };
  addEventListener('error', function (e) { if (!document.querySelector('#root > *')) window.rescue(e.error || e.message); });
})();
