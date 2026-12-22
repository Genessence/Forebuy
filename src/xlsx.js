// Reads the first sheet of an .xlsx file in the browser. No library, nothing leaves the computer.
const u16 = (b, o) => b[o] | b[o + 1] << 8, u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
async function unzip(buf) {
  const b = new Uint8Array(buf); let e = b.length - 22; while (e >= 0 && u32(b, e) !== 0x06054b50) e--; if (e < 0) throw Error('not a workbook');
  const n = u16(b, e + 10), out = {}; let p = u32(b, e + 16); const td = new TextDecoder();
  for (let i = 0; i < n && u32(b, p) === 0x02014b50; i++) { const m = u16(b, p + 10), cs = u32(b, p + 20), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), lo = u32(b, p + 42), name = td.decode(b.subarray(p + 46, p + 46 + nl)); if (/sheet\d+\.xml$|sharedStrings\.xml$|workbook\.xml(\.rels)?$/.test(name)) { const st = lo + 30 + u16(b, lo + 26) + u16(b, lo + 28), raw = b.subarray(st, st + cs); out[name] = m === 0 ? td.decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } p += 46 + nl + xl + cl; }
  return out;
}
const colOf = r => { let n = 0; for (const c of r.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
export async function readXlsx(buf) {
  const z = await unzip(buf), X = s => new DOMParser().parseFromString(s, 'application/xml'); const ss = z['xl/sharedStrings.xml'] ? [...X(z['xl/sharedStrings.xml']).getElementsByTagName('si')].map(s => [...s.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  let first = 'xl/worksheets/sheet1.xml'; try { const id = X(z['xl/workbook.xml']).getElementsByTagName('sheet')[0].getAttribute('r:id'), t = [...X(z['xl/_rels/workbook.xml.rels']).getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === id).getAttribute('Target'); first = t.startsWith('/') ? t.slice(1) : 'xl/' + t; } catch { }
  const sh = z[first] || z[Object.keys(z).find(k => /sheet\d+\.xml$/.test(k))]; if (!sh) throw Error('no sheet');
  return [...X(sh).getElementsByTagName('row')].map(r => { const o = []; for (const c of r.getElementsByTagName('c')) { const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent; o[colOf(c.getAttribute('r') || 'A')] = t === 's' ? ss[+v] : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : v ?? ''; } return Array.from(o, x => String(x ?? '').replace(/[\t\n\r]+/g, ' ')).join('\t'); }).join('\n');
}
