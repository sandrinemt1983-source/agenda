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
