// Shared merge logic for a shopping list document.
// The browser app (index.html) contains a copy of these functions: keep them identical.
//
// A document is { name, nu, fin, del, items, chat }.
//   nu  = time the name last changed       fin = time the list was finished (0 = running)
//   del = { itemId: deletedAtTime }        items = [{ id, en, bn, qty, unit, price, amt, done, cat, u }]
//   u   = time the item last changed.       chat = [{ id, d, n, t, x, i, k, kb }] messages: never edited, merged as a union by id, newest 200 kept.
// Merging two documents keeps, per item, the newest version, and an item stays deleted unless it was edited after the deletion.

const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const str = (v, n = 80) => (typeof v === 'string' ? v.slice(0, n) : '');
const money = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : '') : typeof v === 'string' ? v.slice(0, 20) : '');

export const LIMITS = { items: 500, del: 800, bytes: 262144, chat: 200 };

export function cleanItem(i) {
  if (!i || typeof i !== 'object') return null;
  const id = str(i.id, 40);
  if (!id) return null;
  return { id, en: str(i.en), bn: str(i.bn), qty: num(i.qty, 1), unit: str(i.unit, 10), price: money(i.price), amt: money(i.amt), done: !!i.done, cat: str(i.cat, 10), u: num(i.u) };
}

export function cleanMsg(m) {
  if (!m || typeof m !== 'object') return null;
  const id = str(m.id, 40), x = str(m.x, 400);
  if (!id || !x.trim()) return null;
  return { id, d: str(m.d, 24), n: str(m.n, 24), t: num(m.t), x, i: str(m.i, 40), k: str(m.k), kb: str(m.kb) };
}

export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const raw = Array.isArray(d.items) ? d.items.slice(0, 2000) : [];
  const best = {};
  for (const r of raw) {
    const i = cleanItem(r);
    if (!i) continue;
    const o = best[i.id];
    if (!o || i.u > o.u || (i.u === o.u && JSON.stringify(i) > JSON.stringify(o))) best[i.id] = i;
  }
  const msgs = {};
  for (const r of (Array.isArray(d.chat) ? d.chat.slice(0, 2000) : [])) {
    const m = cleanMsg(r);
    if (!m) continue;
    const o = msgs[m.id];
    if (!o || JSON.stringify(m) > JSON.stringify(o)) msgs[m.id] = m;
  }
  const chat = Object.values(msgs).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(-LIMITS.chat);
  const delIn = d.del && typeof d.del === 'object' ? d.del : {};
  const del = {};
  for (const k of Object.keys(delIn).slice(0, 5000)) {
    const t = num(delIn[k]);
    if (t > 0 && k.length <= 40) del[k] = t;
  }
  const alive = Object.keys(best).filter((k) => !(del[k] >= best[k].u)).sort();
  for (const k of alive) delete del[k];
  const delKeys = Object.keys(del).sort((a, b) => del[b] - del[a] || (a < b ? -1 : 1)).slice(0, LIMITS.del).sort();
  const delOut = {};
  for (const k of delKeys) delOut[k] = del[k];
  return { name: str(d.name) || 'List', nu: num(d.nu), fin: num(d.fin), del: delOut, items: alive.slice(0, LIMITS.items).map((k) => best[k]), chat };
}

export function mergeDoc(a, b) {
  a = clean(a); b = clean(b);
  const del = {};
  for (const d of [a.del, b.del]) for (const k of Object.keys(d)) del[k] = Math.max(del[k] || 0, d[k]);
  const nm = b.nu > a.nu || (b.nu === a.nu && b.name > a.name) ? b : a;
  return clean({ name: nm.name, nu: nm.nu, fin: Math.max(a.fin, b.fin), del, items: [...a.items, ...b.items], chat: [...a.chat, ...b.chat] });
}
