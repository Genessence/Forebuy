// Figures of the 12 pages that had no check: on the first data, then after each edit. Port 9511. argv 2 = part
import { ui, idOf } from './ui.mjs'; import { pages } from './pg.mjs'; const t = await ui(+process.argv[3] || 9511); await t.load(); await t.role('Finance'); await t.role('Commodity Manager'); const M = 'KHD946037034', part = process.argv[2] || 'a';
if (part === 'a') { await pages(t, 'first data', { m: M }); }
await t.role('Data owner'); const db = await t.db();
if (part === 'b') {
  const r = db.receipts.find(r => r.m === M && r.src === 'MRN'); t.ok('May receipt raised 20 times', await t.edit('receipts', r.id, { 'Received quantity': r.q * 20 })); await pages(t, 'after a May receipt edit', { m: M, only: ['forecast', 'actual', 'match', 'data', 'gaps', 'exposure', 'compare'] }); await t.undo();
  const o = db.orders.find(o => o.m === M && o.t === 21); t.ok('order raised', await t.edit('orders', idOf('orders', o), { Quantity: o.q * 6 })); await pages(t, 'after an order edit', { m: M, only: ['compare', 'exposure', 'gaps', 'trade', 'capacity'] });
  const l = db.links.find(l => l.m === M); t.ok('price and capacity of a supplier changed', await t.edit('links', idOf('links', l), { 'Price, ₹ per unit': 900, 'Can make in a month': 1000 })); await pages(t, 'after a supplier price and capacity edit', { m: M, only: ['compare', 'exposure', 'gaps', 'capacity', 'trade'] }); }
if (part === 'c') {
  t.ok('category follows the dollar and copper less', await t.edit('categories', 'Copper tube', { 'Follows it, %': 40 }) || await t.edit('categories', 'Copper tube', { 'Follows the price, %': 40 })); await pages(t, 'after a category weight edit', { m: M, only: ['exposure', 'gaps', 'trade', 'compare'] });
  t.ok('new copper reading', await t.add('readings', { 'Market price': 'cu', 'Date': '2026-12-21', Reading: 15000 })); await pages(t, 'after a new copper price', { m: M, only: ['exposure', 'trade', 'compare', 'price'] });
  const z = db.suppliers.find(s => s.imp && !s.demo && s.cty === 'Vietnam'); t.ok('import supplier moved to Japan', await t.edit('suppliers', z.id, { Country: 'Japan', 'SAP vendor': '' }) || await t.edit('suppliers', z.id, { Country: 'Japan' })); t.ok('route price changed', await t.edit('lanes', db.lanes[0].id, { 'Price, USD per container': 9999 })); await pages(t, 'after supplier country and route edits', { m: M, only: ['trade', 'data'] });
  const k = db.links.find(l => l.m === M).s; t.ok('supplier with its links deleted', await t.del('suppliers', k) === true); await pages(t, 'after deleting a supplier', { m: M }); }
await t.done();
