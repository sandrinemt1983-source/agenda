// Tâches du jour -> une seule ligne « Tâches 2/5 » en haut de la journée dans Google Agenda (lue par le widget du téléphone).
// Toujours le même événement (identifiant fixe), déplacé sur aujourd'hui : aucun doublon entre appareils, aucune trace les jours passés.
// Il ne revient jamais dans le carnet. Désactivé par défaut : settings.taskCal (bouton dans Synchro Agenda).
import { dayTasks, carriedTodos } from './plus.jsx';
import { ymd, parseYmd } from './ics.js';
import { weight } from './merge.js';

export const TASK_EVENT = 'carnettachesdujour'; // identifiant Google : lettres a-v et chiffres seulement
export const isTaskEvent = (g) => g.id === TASK_EVENT;
const MAX = 30;
const clean = (t) => String(t || '').replace(/[<>\s]+/g, ' ').trim().slice(0, 120);

// Mêmes tâches que la page du jour : du jour, récurrentes, reportées ; celles reportées et cochées aujourd'hui comptent comme faites
export function todayTasks(db, k = ymd(new Date())) {
  const doneToday = Object.entries(db.days || {}).filter(([d]) => d < k).flatMap(([, x]) => (x.todos || []).filter((t) => t.done && t.doneOn === k));
  return [...dayTasks(db, k), ...carriedTodos(db, k), ...doneToday].map((t) => ({ text: clean(t.text), done: !!t.done })).filter((t) => t.text);
}

// L'événement voulu, ou null s'il ne doit pas exister
export function taskEvent(db, k = ymd(new Date())) {
  if (!db.settings?.taskCal) return null;
  const ts = todayTasks(db, k);
  if (!ts.length) return null;
  const next = parseYmd(k); next.setDate(next.getDate() + 1);
  const left = ts.filter((t) => !t.done), done = ts.filter((t) => t.done);
  return {
    id: TASK_EVENT, status: 'confirmed', summary: `☑ Tâches ${done.length}/${ts.length}`,
    description: [...left.map((t) => `○ ${t.text}`), ...done.map((t) => `✓ ${t.text}`)].slice(0, MAX).join('\n'),
    start: { date: k }, end: { date: ymd(next) },
    transparency: 'transparent', visibility: 'private', reminders: { useDefault: false, overrides: [] },
  };
}
const sigOf = (e) => (e ? [e.start?.date, e.summary, e.description].join('\n') : '');

// Écrit la ligne si elle a changé. `seen` = ce que Google vient de renvoyer (null = absente, undefined = pas relu).
// `last` = dernière version écrite par cet appareil. Renvoie la nouvelle valeur de `last`.
export async function pushTasks(db, { api, json, url, last = '', seen }) {
  if (!weight(db)) return last; // carnet pas encore récupéré : on ne touche à rien
  const want = taskEvent(db), sig = sigOf(want), there = seen === undefined ? last : sigOf(seen);
  if (sig === there) return sig;
  const one = `${url}/${TASK_EVENT}`;
  if (!want) await api(one, { method: 'DELETE' }, true);
  else if (!(await api(one, { ...json('PUT', want), keepalive: true }, true))) await api(url, json('POST', want));
  return sig;
}
