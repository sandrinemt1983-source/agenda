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
    gDel: [...new Set([...(local.gDel || []), ...(remote.gDel || [])])],
    ...(local.budget || remote.budget ? { budget: { cats: local.budget?.cats || remote.budget?.cats, tx: unionById(local.budget?.tx, remote.budget?.tx) } } : {}),
  };
}
