// Rendez-vous récurrents : règle au format Google (RRULE sans le préfixe), ex. « FREQ=WEEKLY;INTERVAL=2 »
const DAY = 864e5;
const parse = (r) => Object.fromEntries(String(r || '').replace(/^RRULE:/, '').split(';').filter(Boolean).map((x) => x.split('=')));
const dayStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
// le rendez-vous a-t-il lieu ce jour-là ? (day = minuit local)
export function occursOn(e, day) {
  const r = parse(e.rrule); if (!r.FREQ) return false;
  const s = new Date(e.start), s0 = dayStart(s);
  if (day < s0) return false;
  if (r.UNTIL) { const u = r.UNTIL; const ud = new Date(+u.slice(0, 4), +u.slice(4, 6) - 1, +u.slice(6, 8)); if (day > ud) return false; }
  const n = +(r.INTERVAL || 1), diff = Math.round((day - s0) / DAY);
  if (r.FREQ === 'DAILY') return diff % n === 0;
  if (r.FREQ === 'WEEKLY') return diff % 7 === 0 && (diff / 7) % n === 0;
  if (r.FREQ === 'MONTHLY') { const m = (day.getFullYear() - s0.getFullYear()) * 12 + day.getMonth() - s0.getMonth(); return day.getDate() === s0.getDate() && m % n === 0; }
  if (r.FREQ === 'YEARLY') return day.getDate() === s0.getDate() && day.getMonth() === s0.getMonth() && (day.getFullYear() - s0.getFullYear()) % n === 0;
  return false;
}
// copie du rendez-vous à la date du jour donné (le premier jour garde son lien avec le texte écrit)
export function occurrence(e, day) {
  const s = new Date(e.start), en = new Date(e.end || e.start);
  const ns = new Date(day); ns.setHours(s.getHours(), s.getMinutes(), 0, 0);
  if (+dayStart(s) === +day) return e;
  const { sched, ...rest } = e;
  return { ...rest, id: e.id + '@' + +day, master: e.id, start: ns.toISOString(), end: new Date(+ns + (en - s)).toISOString() };
}
export function expandOn(events, day) {
  const out = [];
  for (const e of events) {
    if (e.rrule && !e.allDay) { if (occursOn(e, day)) out.push(occurrence(e, day)); }
    else if (e.rrule && e.allDay) { if (occursOn(e, day)) out.push(occurrence(e, day)); }
    else out.push(e);
  }
  return out;
}
export const RRULES = [
  ['', 'Une seule fois'], ['FREQ=DAILY', 'Tous les jours'], ['FREQ=WEEKLY', 'Chaque semaine'], ['FREQ=WEEKLY;INTERVAL=2', 'Toutes les 2 semaines'],
  ['FREQ=MONTHLY', 'Chaque mois'], ['FREQ=MONTHLY;INTERVAL=3', 'Tous les 3 mois'], ['FREQ=YEARLY', 'Chaque année'],
];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export function rruleLabel(rr, start) {
  const r = parse(rr); if (!r.FREQ) return '';
  const d = new Date(start), n = +(r.INTERVAL || 1);
  if (r.FREQ === 'DAILY') return (n > 1 ? `Tous les ${n} jours` : 'Tous les jours') + untilTxt(r);
  if (r.FREQ === 'WEEKLY') return (n > 1 ? `Le ${JOURS[d.getDay()]}, toutes les ${n} semaines` : `Tous les ${JOURS[d.getDay()]}s`) + untilTxt(r);
  let t = 'Répété';
  if (r.FREQ === 'MONTHLY') t = n > 1 ? `Le ${d.getDate()}, tous les ${n} mois` : `Le ${d.getDate()} de chaque mois`;
  if (r.FREQ === 'YEARLY') t = n > 1 ? `Tous les ${n} ans` : 'Chaque année';
  return t + untilTxt(r);
}
const untilTxt = (r) => r.UNTIL ? ` jusqu'au ${r.UNTIL.slice(6, 8)}/${r.UNTIL.slice(4, 6)}/${r.UNTIL.slice(0, 4)}` : '';
// règle personnalisée : tous les n jours / semaines / mois / ans, fin facultative (YYYY-MM-DD)
export const UNITS = [['DAILY', 'jour(s)'], ['WEEKLY', 'semaine(s)'], ['MONTHLY', 'mois'], ['YEARLY', 'an(s)']];
export function rrParts(rr) { const r = parse(rr); const u = r.UNTIL || ''; return { freq: r.FREQ || 'MONTHLY', n: +(r.INTERVAL || 1), until: u ? `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}` : '' }; }
export function buildRrule({ freq, n, until }, allDay) {
  n = Math.max(1, Math.min(99, Math.round(+n || 1)));
  let s = `FREQ=${freq}` + (n > 1 ? `;INTERVAL=${n}` : '');
  if (until) {
    const [y, m, d] = until.split('-').map(Number);
    s += ';UNTIL=' + (allDay ? `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}` : new Date(y, m - 1, d, 23, 59, 59).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''));
  }
  return s;
}
export const isPreset = (rr) => RRULES.some(([v]) => v === (rr || ''));
