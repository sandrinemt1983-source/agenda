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
