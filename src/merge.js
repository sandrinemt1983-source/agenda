// Fusionne les carnets des versions précédentes (notes 2026 + notes 2027)
export function merge(a, b) {
  const byId = (x, y) => { const m = new Map(); [...x, ...y].forEach((e) => m.set(e.id, e)); return [...m.values()]; };
  const habits = byId(a.habits || [], []).map((h) => ({ ...h }));
  for (const h of b.habits || []) {
    const same = habits.find((x) => x.id === h.id || x.name === h.name);
    if (same) same.checks = { ...same.checks, ...h.checks }; else habits.push(h);
  }
  return {
    ...a,
    settings: { ...a.settings, ...b.settings },
    days: { ...a.days, ...b.days }, weekNotes: { ...a.weekNotes, ...b.weekNotes }, monthNotes: { ...a.monthNotes, ...b.monthNotes },
    placed: { ...a.placed, ...b.placed }, ink: { ...a.ink, ...b.ink },
    events: byId(a.events || [], b.events || []), custom: byId(a.custom || [], b.custom || []), habits,
    avatar: b.avatar || a.avatar,
  };
}

// Fusion pour la synchro entre appareils : rien n'est perdu, cet appareil gagne en cas de conflit
const unionById = (local = [], remote = []) => {
  const ids = new Set(local.map((x) => x.id));
  return [...local, ...remote.filter((x) => !ids.has(x.id))];
};
const byKey = (l = {}, r = {}, f) => {
  const out = { ...r };
  for (const [k, v] of Object.entries(l)) out[k] = k in r ? f(v, r[k]) : v;
  return out;
};
const mergeLists = (l, r) => {
  if (!l && !r) return undefined;
  return unionById(l, r).map((x) => { const o = (r || []).find((y) => y.id === x.id); return o && o !== x ? { ...x, items: unionById(x.items, o.items) } : x; });
};
const mergeGifts = (l, r) => (!l && !r ? undefined : unionById(l, r).map((x) => { const o = (r || []).find((y) => y.id === x.id); return o && o !== x ? { ...x, ideas: unionById(x.ideas, o.ideas) } : x; }));
export function syncMerge(local, remote) {
  const habits = unionById(local.habits, remote.habits).map((h) => {
    const o = (remote.habits || []).find((x) => x.id === h.id);
    return o && o !== h ? { ...h, checks: { ...o.checks, ...h.checks } } : h;
  });
  return {
    ...remote, ...local,
    settings: { ...remote.settings, ...local.settings },
    days: byKey(local.days, remote.days, (a, b) => ({ ...b, ...a })),
    weekNotes: { ...remote.weekNotes, ...local.weekNotes },
    monthNotes: { ...remote.monthNotes, ...local.monthNotes },
    placed: byKey(local.placed, remote.placed, (a, b) => unionById(a, b)),
    ink: byKey(local.ink, remote.ink, (a, b) => (a.length >= b.length ? a : b)),
    events: unionById(local.events, remote.events),
    custom: unionById(local.custom, remote.custom),
    habits,
    lists: mergeLists(local.lists, remote.lists),
    boards: unionById(local.boards, remote.boards),
    media: unionById(local.media, remote.media),
    countdowns: unionById(local.countdowns, remote.countdowns),
    birthdays: unionById(local.birthdays, remote.birthdays),
    ...(local.weight || remote.weight ? { weight: { ...remote.weight, ...local.weight, log: unionById(local.weight?.log, remote.weight?.log) } } : {}),
    notebook: unionById(local.notebook, remote.notebook),
    recur: unionById(local.recur, remote.recur),
    gifts: mergeGifts(local.gifts, remote.gifts),
    templates: unionById(local.templates, remote.templates),
    bookmarks: unionById(local.bookmarks, remote.bookmarks),
    cals: unionById(local.cals, remote.cals),
    gDel: [...new Set([...(local.gDel || []), ...(remote.gDel || [])])],
    ...(local.budget || remote.budget ? { budget: { ...remote.budget, ...local.budget, cats: local.budget?.cats || remote.budget?.cats, tx: unionById(local.budget?.tx, remote.budget?.tx), subs: unionById(local.budget?.subs, remote.budget?.subs) } } : {}),
  };
}

// ---------- Fusion à trois voies (synchro entre appareils) ----------
// base = dernier état commun envoyé sur Google ; local = cet appareil ; remote = l'autre appareil.
// Ce qui n'a changé que d'un côté est repris tel quel ; si les deux ont changé la même chose, cet appareil gagne.
// Les listes (tâches, rendez-vous, traits d'encre, stickers…) sont fusionnées élément par élément,
// les suppressions faites d'un côté sont appliquées de l'autre.
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function deepEq(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || !a || !b || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!deepEq(a[i], b[i])) return false; return true; }
  const ka = Object.keys(a), kb = Object.keys(b); if (ka.length !== kb.length) return false;
  for (const k of ka) if (!(k in b) || !deepEq(a[k], b[k])) return false;
  return true;
}
const hasIds = (arr) => arr.length > 0 && arr.every((x) => isObj(x) && x.id != null);
function mergeArr(b = [], l = [], r = []) {
  const all = [...b, ...l, ...r];
  if (all.length && all.every((x) => isObj(x) && x.id != null)) {
    const B = new Map(b.map((x) => [x.id, x])), L = new Map(l.map((x) => [x.id, x])), R = new Map(r.map((x) => [x.id, x]));
    const out = [];
    const take = (id) => {
      const inB = B.has(id), inL = L.has(id), inR = R.has(id);
      if (inL && inR) return merge3(B.get(id), L.get(id), R.get(id));
      if (inL && !inR) return inB && deepEq(B.get(id), L.get(id)) ? undefined : L.get(id); // supprimé ailleurs (sauf si modifié ici)
      if (!inL && inR) return inB ? undefined : R.get(id); // supprimé ici, ou nouveau là-bas
      return undefined;
    };
    const seen = new Set();
    for (const x of l) { if (seen.has(x.id)) continue; seen.add(x.id); const v = take(x.id); if (v !== undefined) out.push(v); }
    for (const x of r) { if (seen.has(x.id)) continue; seen.add(x.id); const v = take(x.id); if (v !== undefined) out.push(v); }
    return out;
  }
  // listes sans identifiant (traits d'encre, adresses à supprimer…) : comme des ensembles
  const key = (x) => (typeof x === 'string' ? 's' + x : JSON.stringify(x));
  const kb = new Set(b.map(key)), kl = new Set(l.map(key)), kr = new Set(r.map(key));
  const out = [];
  for (const x of l) { const k = key(x); if (!(kb.has(k) && !kr.has(k))) out.push(x); }
  for (const x of r) { const k = key(x); if (!kl.has(k) && !kb.has(k)) out.push(x); }
  return out;
}
export function merge3(b, l, r) {
  if (deepEq(l, r)) return l;
  if (deepEq(l, b)) return r;
  if (deepEq(r, b)) return l;
  if (isObj(l) && isObj(r)) {
    const out = {}, bb = isObj(b) ? b : {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const inL = k in l, inR = k in r;
      if (inL && inR) { const v = merge3(bb[k], l[k], r[k]); if (v !== undefined) out[k] = v; }
      else if (inL) { if (!(k in bb) || !deepEq(bb[k], l[k])) out[k] = l[k]; } // retiré là-bas : retiré ici si inchangé
      else if (!(k in bb)) out[k] = r[k]; // nouveau là-bas
    }
    return out;
  }
  if (Array.isArray(l) && Array.isArray(r)) return mergeArr(Array.isArray(b) ? b : [], l, r);
  return l; // même valeur modifiée des deux côtés : cet appareil gagne
}

// ---------- Garde-fou : un carnet vide ne doit jamais effacer un carnet rempli ----------
const filled = (v) => (typeof v === 'string' ? v.trim() !== '' : Array.isArray(v) ? v.some(filled) : isObj(v) ? Object.values(v).some(filled) : v === true || typeof v === 'number');
const total = (o) => Object.values(o || {}).reduce((a, x) => a + (x?.length || 0), 0);
// Nombre d'éléments écrits ou posés par l'utilisatrice (sans les rendez-vous, qui reviennent tout seuls de Google)
export const weight = (db) => total(db.ink) + total(db.placed)
  + [db.days, db.weekNotes, db.monthNotes].reduce((a, o) => a + Object.values(o || {}).filter(filled).length, 0)
  + (db.notebook || []).filter((n) => filled(n.title) || filled(n.text)).length
  + (db.custom || []).length + (db.lists || []).reduce((a, l) => a + (l.items?.length || 0), 0) + (db.budget?.tx?.length || 0);
export function safeMerge(base, local, remote) {
  const wl = weight(local), wr = weight(remote);
  if (!wr && wl) return local; // l'autre appareil est vide : on ne lui prend rien
  if (!wl && wr) return syncMerge(remote, local); // cet appareil est vide : il reprend tout
  const out = base ? merge3(base, local, remote) : syncMerge(local, remote);
  const w = weight(out), max = Math.max(wl, wr);
  return base && max - w > 20 && w < max / 2 ? syncMerge(local, remote) : out; // plus de la moitié disparaîtrait : on réunit sans rien supprimer
}
