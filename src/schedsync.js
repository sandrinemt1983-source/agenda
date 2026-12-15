// Rendez-vous écrits dans le carnet -> événements (envoyés à Google Agenda par la synchro)
// - planning horaire du jour : days[k].schedule[h]            -> clé « p|AAAA-MM-JJ|h »
// - cases de la semaine : lignes « 14h30 Dentiste » de weekNotes -> clé « w|AAAA-MM-JJ|HH:MM »
import { FIRST, LAST } from './data.js';
import { parseYmd, pad, uid } from './ics.js';

const TIME_LINE = /^\s*(\d{1,2})\s*(?:h|H|:)\s*(\d{2})?\s*[-–:]?\s*(.+)$/;
const inYears = (k) => { const d = parseYmd(k); return d >= FIRST && d <= LAST; };

export function desiredSched(db) {
  const out = new Map();
  for (const [k, d] of Object.entries(db.days || {})) {
    if (!inYears(k)) continue;
    for (const [h, t] of Object.entries(d.schedule || {})) {
      const title = (t || '').trim();
      if (title && +h >= 0 && +h < 24) out.set(`p|${k}|${+h}`, { title, k, h: +h, m: 0 });
    }
  }
  for (const [k, txt] of Object.entries(db.weekNotes || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !inYears(k) || typeof txt !== 'string') continue;
    for (const line of txt.split('\n')) {
      const m = line.match(TIME_LINE); if (!m) continue;
      const h = +m[1], mi = +(m[2] || 0);
      if (h > 23 || mi > 59) continue;
      out.set(`w|${k}|${pad(h)}:${pad(mi)}`, { title: m[3].trim(), k, h, m: mi });
    }
  }
  return out;
}
const startOf = (v) => { const d = parseYmd(v.k); d.setHours(v.h, v.m, 0, 0); return d; };

// À la première utilisation : ce qui est déjà écrit n'est pas envoyé (seulement ce qu'on écrira ensuite)
export function schedBaseline(db) {
  const ign = {}; desiredSched(db).forEach((v, key) => { ign[key] = v.title; });
  return { ...db, schedIgnore: ign, settings: { ...db.settings, schedSync: true } };
}

// Met les événements liés en accord avec ce qui est écrit. Renvoie le même objet si rien ne change.
export function reconcileSched(db) {
  if (!db.settings?.schedSync) return db;
  const want = desiredSched(db), ign = db.schedIgnore || {};
  for (const [key, v] of want) if (ign[key] === v.title) want.delete(key);
  let changed = false, gDel = db.gDel || [];
  const seen = new Set();
  const events = [];
  for (const e of db.events) {
    if (!e.sched) { events.push(e); continue; }
    const v = want.get(e.sched);
    if (!v || seen.has(e.sched)) { // effacé dans le carnet
      changed = true;
      if (e.gid && !e.acct) gDel = [...gDel, e.calId ? `${e.calId}|${e.gid}` : e.gid];
      continue;
    }
    seen.add(e.sched);
    const s = startOf(v);
    if (e.title !== v.title || +new Date(e.start) !== +s) {
      changed = true;
      const dur = Math.max(15 * 60e3, (+new Date(e.end || e.start) - +new Date(e.start)) || 36e5); // durée choisie gardée
      events.push({ ...e, title: v.title, start: s.toISOString(), end: new Date(+s + dur).toISOString(), ...(e.gid ? { dirty: true } : {}) });
    } else events.push(e);
  }
  for (const [key, v] of want) {
    if (seen.has(key)) continue;
    changed = true;
    const s = startOf(v);
    events.push({ id: 's-' + uid(), sched: key, source: 'carnet', title: v.title, start: s.toISOString(), end: new Date(+s + 36e5).toISOString(), allDay: false, location: '', desc: '' });
  }
  // une ligne réécrite à l'identique de l'ancienne n'est plus « à ignorer » une fois modifiée
  let schedIgnore = db.schedIgnore;
  if (schedIgnore) {
    const cur = desiredSched(db); const n = {};
    for (const [key, t] of Object.entries(schedIgnore)) if (cur.get(key)?.title === t) n[key] = t;
    if (Object.keys(n).length !== Object.keys(schedIgnore).length) { schedIgnore = n; changed = true; }
  }
  return changed ? { ...db, events, gDel, schedIgnore } : db;
}

// Après la synchro : ce qui a été modifié ou supprimé dans Google Agenda revient dans le carnet
export function schedFromGoogle(before, after) {
  const linked = before.events.filter((e) => e.sched && e.gid && !e.acct);
  if (!linked.length) return after;
  const byGid = new Map(after.events.map((e) => [e.gid, e]));
  let days = after.days, weekNotes = after.weekNotes;
  const setP = (k, h, t) => { const d = days[k] || {}; const sc = { ...(d.schedule || {}) }; if (t) sc[h] = t; else delete sc[h]; days = { ...days, [k]: { ...d, schedule: sc } }; };
  const setW = (k, hm, t) => {
    const lines = (weekNotes[k] || '').split('\n');
    const i = lines.findIndex((l) => { const m = l.match(TIME_LINE); return m && `${pad(+m[1])}:${pad(+(m[2] || 0))}` === hm; });
    if (i < 0) return;
    if (t) lines[i] = `${hm.replace(':00', 'h').replace(':', 'h')} ${t}`; else lines.splice(i, 1);
    weekNotes = { ...weekNotes, [k]: lines.join('\n') };
  };
  const events = after.events.map((e) => {
    const old = e.gid && linked.find((l) => l.gid === e.gid);
    return old ? { ...e, sched: old.sched } : e;
  });
  for (const l of linked) {
    const [kind, k, x] = l.sched.split('|');
    const now = byGid.get(l.gid);
    const winEnd = new Date(LAST.getFullYear() + 1, 0, 1);
    if (!now) { if (new Date(l.start) >= FIRST && new Date(l.start) < winEnd) (kind === 'p' ? setP(k, x) : setW(k, x)); continue; }
    if (now.title !== l.title) (kind === 'p' ? setP(k, x, now.title) : setW(k, x, now.title));
  }
  return { ...after, events, days, weekNotes };
}

// Supprimer un rendez-vous lié depuis la liste : on efface aussi la ligne écrite
export function clearSchedSource(db, key) {
  const [kind, k, x] = key.split('|');
  if (kind === 'p') { const d = db.days[k] || {}; const sc = { ...(d.schedule || {}) }; delete sc[x]; return { ...db, days: { ...db.days, [k]: { ...d, schedule: sc } } }; }
  const lines = ((db.weekNotes || {})[k] || '').split('\n').filter((l) => { const m = l.match(TIME_LINE); return !(m && `${pad(+m[1])}:${pad(+(m[2] || 0))}` === x); });
  return { ...db, weekNotes: { ...db.weekNotes, [k]: lines.join('\n') } };
}
