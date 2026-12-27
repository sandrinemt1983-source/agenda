// Synchro « Claude » : quand le carnet est ouvert dans Claude (téléphone, tablette, ordinateur),
// il est enregistré tout seul dans l'espace privé de l'utilisatrice (base de l'artifact, data/users/<id>/),
// sans compte Google ni reconnexion toutes les heures. Personne d'autre ne peut le lire.
//
// Chaque appareil écrit SA copie (d-<appareil>) découpée en morceaux de moins de 256 Ko,
// et ne réécrit que les morceaux qui ont changé. Les copies des autres appareils sont fusionnées
// à trois voies (merge3) avec, pour chacun, la dernière version déjà intégrée.
import { safeMerge, syncMerge } from './merge.js';
import { idbGet, idbSet } from './store.js';

const MAXB = 200000; // octets par morceau (limite du document : 256 Kio)
const enc = new TextEncoder();
const bytes = (s) => enc.encode(s).length;
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const hashStr = (s) => fnv(s) + '.' + s.length;
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

const devId = () => { let d = localStorage.getItem('agenda-digital-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('agenda-digital-dev', d); } return d; };
const ST = 'agenda-digital-csync';
const readSt = () => { try { return JSON.parse(localStorage.getItem(ST) || '{}'); } catch { return {}; } };
const writeSt = (p) => { try { localStorage.setItem(ST, JSON.stringify({ ...readSt(), ...p })); } catch { /* */ } };
const BASE = 'agenda-digital-cbase:';

// Découpe une chaîne JSON en morceaux qui tiennent dans un document
function strChunks(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    let n = Math.min(s.length - i, MAXB);
    while (n > 1000 && bytes(JSON.stringify(s.slice(i, i + n))) > MAXB) n = Math.floor(n * 0.7);
    out.push(s.slice(i, i + n)); i += n;
  }
  return out.length ? out : [''];
}

// Carnet -> morceaux {id, d (descripteur), s (texte)} : une clé de premier niveau par morceau,
// les grosses (encre, pages, jours…) réparties en paquets stables selon leurs sous-clés
export function toParts(db) {
  const parts = [];
  const add = (d, s) => parts.push({ id: 'p' + fnv(JSON.stringify(d)), d, s });
  for (const k of Object.keys(db)) {
    const v = db[k]; if (v === undefined) continue;
    const s = JSON.stringify(v);
    if (bytes(s) <= MAXB) { add({ k }, s); continue; }
    if (isObj(v)) {
      const N = Math.max(2, Math.ceil(bytes(s) / (MAXB / 3)));
      const buckets = Array.from({ length: N }, () => ({}));
      for (const sk of Object.keys(v)) {
        const ss = JSON.stringify(v[sk]);
        if (bytes(ss) > MAXB / 2) { const ch = strChunks(ss); ch.forEach((c, i) => add({ k, sk, i, n: ch.length }, c)); continue; }
        buckets[parseInt(fnv(sk), 36) % N][sk] = v[sk];
      }
      buckets.forEach((b, i) => { if (Object.keys(b).length) add({ k, b: i, N }, JSON.stringify(b)); });
    } else {
      const ch = strChunks(s); ch.forEach((c, i) => add({ k, i, n: ch.length }, c));
    }
  }
  return parts;
}
export function fromParts(parts) {
  const db = {}, big = {};
  for (const { d, s } of parts) {
    if (d.sk !== undefined || (d.i !== undefined && d.b === undefined)) {
      const key = d.sk !== undefined ? d.k + '\u0000' + d.sk : d.k;
      (big[key] = big[key] || { d, a: [] }).a[d.i] = s;
      continue;
    }
    if (d.b !== undefined) { db[d.k] = { ...(db[d.k] || {}), ...JSON.parse(s) }; continue; }
    db[d.k] = JSON.parse(s);
  }
  for (const { d, a } of Object.values(big)) {
    for (let i = 0; i < d.n; i++) if (typeof a[i] !== 'string') throw new Error('morceau manquant');
    const v = JSON.parse(a.join(''));
    if (d.sk !== undefined) db[d.k] = { ...(db[d.k] || {}), [d.sk]: v }; else db[d.k] = v;
  }
  return db;
}

// carnet encore vide sur cet appareil (rien écrit) : la copie de l'autre appareil est reprise telle quelle
export const isEmptyDb = (db) => !Object.keys(db.days || {}).length && !Object.keys(db.ink || {}).length
  && !Object.keys(db.placed || {}).length && !(db.events || []).some((e) => !String(e.id).startsWith('ferie-'));

let api = null; // { store, col (collection des copies), uid }
export async function claudeStore() {
  if (api) return api;
  if (!window.claude?.use) return null;
  try {
    const [store, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!store || !user) return null;
    const uid = await user.id();
    if (!uid) return null;
    api = { store, uid, col: store.collection('data/users/' + uid) };
    return api;
  } catch { return null; }
}
const partsCol = (a, dev) => a.store.doc('data/users/' + a.uid + '/d-' + dev).collection('p');

// Lit la copie d'un autre appareil ; null si elle est en cours d'écriture (on réessaiera)
async function readPeer(a, dev, meta) {
  const cache = (await idbGet(BASE + 'parts:' + dev).catch(() => null)) || {};
  const parts = [];
  for (const p of meta.parts || []) {
    let s = cache[p.id]?.h === p.h ? cache[p.id].s : null, d = cache[p.id]?.d;
    if (s == null) {
      const snap = await partsCol(a, dev).doc(p.id).get();
      const b = snap.exists && snap.data();
      if (!b || b.h !== p.h) return null;
      s = b.s; d = b.d;
    }
    parts.push({ id: p.id, h: p.h, d, s });
  }
  const db = fromParts(parts);
  idbSet(BASE + 'parts:' + dev, Object.fromEntries(parts.map((p) => [p.id, { h: p.h, d: p.d, s: p.s }]))).catch(() => {});
  return db;
}

// Écrit la copie de cet appareil (seulement les morceaux modifiés)
export async function pushClaude(db) {
  const a = await claudeStore(); if (!a) return false;
  const dev = devId(), st = readSt();
  const full = JSON.stringify(db), hash = hashStr(full);
  if (st.hash === hash) return false;
  const parts = toParts(db).map((p) => ({ ...p, h: hashStr(p.s) }));
  const prev = st.parts || {};
  const col = partsCol(a, dev);
  for (const p of parts) {
    if (prev[p.id] === p.h) continue;
    await col.doc(p.id).set({ h: p.h, d: p.d, s: p.s });
  }
  await a.col.doc('d-' + dev).set({ t: Date.now(), hash, ua: /Android|iPhone|iPad/i.exec(navigator.userAgent)?.[0] || 'ordinateur', parts: parts.map((p) => ({ id: p.id, h: p.h })) });
  const keep = new Set(parts.map((p) => p.id));
  for (const id of Object.keys(prev)) if (!keep.has(id)) await col.doc(id).delete().catch(() => {});
  writeSt({ hash, parts: Object.fromEntries(parts.map((p) => [p.id, p.h])), last: Date.now() });
  return true;
}

// Récupère et fusionne ce que les autres appareils ont écrit. Renvoie { db (fusionné, ou cur si rien de neuf), retry }.
export async function pullClaude(cur) {
  const a = await claudeStore(); if (!a) return { db: cur, retry: false };
  const dev = devId(), st = readSt(), seen = { ...(st.seen || {}) }, seenT = { ...(st.seenT || {}) };
  let out = cur, pending = false;
  const metas = (await a.col.get()).docs.filter((d) => d.exists && d.id.startsWith('d-')).map((d) => ({ id: d.id, ...d.data() }));
  for (const m of metas) {
    const peer = m.id.slice(2);
    if (peer === dev || seen[peer] === m.hash || (m.t || 0) <= (seenT[peer] || 0)) continue; // déjà intégrée (ou copie plus ancienne)
    const r = await readPeer(a, peer, m);
    if (!r) { pending = true; continue; }
    if (!r.settings || !r.days) { seen[peer] = m.hash; continue; }
    const b = await idbGet(BASE + peer).catch(() => null);
    if (b?.json && !readSt().restored) out = safeMerge(JSON.parse(b.json), out, r);
    else out = isEmptyDb(out) && !st.hash ? r : syncMerge(out, r); // première rencontre : on réunit les deux carnets
    await idbSet(BASE + peer, { json: JSON.stringify(r) }).catch(() => {});
    seen[peer] = m.hash; seenT[peer] = m.t || 0;
  }
  writeSt({ seen, seenT, restored: false });
  return { db: out, retry: pending };
}

// Écoute les copies des autres appareils en direct ; cb() quand l'une d'elles change
export async function watchClaude(cb, onErr) {
  const a = await claudeStore(); if (!a) return null;
  return a.col.onSnapshot((snap) => {
    if (snap.metadata.fromCache) return;
    const mine = 'd-' + devId(), st = readSt();
    if (snap.docs.some((d) => d.exists && d.id.startsWith('d-') && d.id !== mine && d.data().hash !== (st.seen || {})[d.id.slice(2)])) cb();
  }, (e) => onErr && onErr(e));
}
export const claudeRestored = () => writeSt({ restored: true }); // carnet importé : prochaine fusion sans aucune suppression
export const claudeLast = () => readSt().last || 0;
