// Google Agenda dans la version Claude : passe par le connecteur Google Agenda de l'utilisatrice
// (aucune fenêtre de connexion, aucun jeton à renouveler). Rendez-vous de l'agenda principal <-> carnet.
import { fromG, toPush, applyPulled } from './gsync.js';
import { ymd } from './ics.js';
import { FIRST, LAST } from './data.js';

const SRV = 'Google Calendar';
const pad = (n) => String(n).padStart(2, '0');
// heure locale sans décalage, comme l'attend le connecteur
const loc = (d) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
const day0 = (d) => `${ymd(d)}T00:00:00`;

let mcpP = null;
const getMcp = () => (mcpP = mcpP || Promise.resolve(window.claude?.use ? window.claude.use('mcp') : null).catch(() => null));
// erreurs qui demandent un geste de l'utilisatrice : on arrête d'essayer pendant cette visite
const STOP = new Set(['needs_reauth', 'server_not_connected', 'selection_required', 'not_in_manifest', 'blocked_by_policy', 'approval_required', 'not_granted', 'capability_disabled', 'capability_removed', 'held_export']);
let stopped = null;
export const calStopped = () => stopped;
export const resetCal = () => { stopped = null; };
export const calAvailable = async () => !!(await getMcp());

const payloadOf = (r) => {
  let p = r?.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = null; } }
  return p && typeof p === 'object' ? p : null;
};
async function call(tool, input) {
  const m = await getMcp(); if (!m) throw Object.assign(new Error('mcp indisponible'), { code: 'not_granted' });
  try { return payloadOf(await m.callTool(SRV, tool, input, { cache: false })); }
  catch (e) { if (STOP.has(e?.code)) stopped = e.code; throw e; }
}

function args(e) {
  const s = new Date(e.start); let en = new Date(e.end || +s + 36e5);
  const a = { summary: e.title, location: e.location || '', description: [e.desc || '', e.url ? `Visio : ${e.url}` : ''].filter(Boolean).join('\n\n'), notificationLevel: 'NONE' };
  if (e.allDay) { if (en <= s) en = new Date(+s + 864e5); Object.assign(a, { allDay: true, startTime: day0(s), endTime: day0(en) }); }
  else { if (en <= s) en = new Date(+s + 36e5); Object.assign(a, { startTime: loc(s), endTime: loc(en) }); }
  if (e.remind != null && e.remind !== '') a.overrideReminders = [{ method: 'popup', minutes: +e.remind }]; else a.useDefaultReminders = true;
  return a;
}

// Lit tous les rendez-vous 2026-2027 de l'agenda principal
async function pullAll() {
  const out = []; let page = '';
  for (let i = 0; i < 40; i++) {
    const p = await call('list_events', { startTime: day0(FIRST), endTime: day0(new Date(LAST.getFullYear() + 1, 0, 1)), pageSize: 250, orderBy: 'startTime', ...(page ? { pageToken: page } : {}) });
    if (!p) throw new Error('Réponse Google Agenda illisible');
    (p.events || p.items || []).filter((g) => g && g.status !== 'cancelled' && g.start).forEach((g) => out.push(fromG(g)));
    page = p.nextPageToken || '';
    if (!page) break;
  }
  return out;
}

// Envoie les nouveautés du carnet puis relit Google. Renvoie le carnet à jour.
export async function syncCalClaude(db) {
  if (stopped) return db;
  let events = [...db.events];
  for (const e of toPush(db).filter((x) => !x.gpend)) {
    const extra = e.rrule ? { recurrenceData: ['RRULE:' + e.rrule] } : {};
    let g = null;
    try { g = await call('create_event', { ...args(e), ...extra }); } catch (err) { if (stopped) throw err; continue; }
    // réponse sans identifiant : le rendez-vous sera relié à la relecture (même titre, même début)
    events = events.map((x) => (x.id === e.id ? (g?.id ? { ...fromG(g), ...(x.ecal ? { ecal: x.ecal } : {}), ...(x.url ? { url: x.url } : {}), ...(x.rrule ? { rrule: x.rrule } : {}), ...(x.sched ? { sched: x.sched } : {}) } : { ...x, gpend: true }) : x));
  }
  for (const e of events.filter((x) => x.dirty && x.gid && !x.acct && !x.calId)) {
    try { await call('update_event', { eventId: e.gid, ...args(e) }); } catch (err) { if (stopped) throw err; continue; }
    events = events.map((x) => (x.id === e.id ? { ...x, dirty: false } : x));
  }
  const gone = [];
  for (const d of (db.gDel || []).filter((x) => !x.startsWith('acct:') && !x.includes('|'))) {
    try { await call('delete_event', { eventId: d, notificationLevel: 'NONE' }); gone.push(d); } catch (err) { if (stopped) throw err; if (err?.code === 'tool_error') gone.push(d); }
  }
  const pre = { ...db, events, gDel: (db.gDel || []).filter((x) => !gone.includes(x)) };
  const pulled = await pullAll();
  // rendez-vous envoyés sans réponse lisible : remplacés par leur version Google
  const key = (x) => `${x.title}|${+new Date(x.start)}`;
  const pk = new Set(pulled.map(key));
  events = events.filter((x) => !(x.gpend && pk.has(key(x))));
  const keepDel = pre.gDel.filter((x) => x.startsWith('acct:') || x.includes('|') || !gone.includes(x));
  const out = applyPulled(pre, { ...pre, events }, events, pulled);
  return { ...out, gDel: [...(out.gDel || []), ...keepDel.filter((x) => !x.startsWith('acct:'))] };
}
