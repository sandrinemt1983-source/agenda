// Synchro Google : rendez-vous <-> Google Agenda (agenda principal)
// et carnet complet <-> espace privé de l'appli dans Google Drive (appDataFolder).
// Aucune donnée ne passe par un serveur tiers : le navigateur parle directement à Google.
import { schedFromGoogle } from './schedsync.js';
import { ymd, parseYmd } from './ics.js';
import { FIRST, LAST } from './data.js';
import { syncMerge, safeMerge, weight } from './merge.js';
import { idbGet, idbSet } from './store.js';
import { isTaskEvent, pushTasks } from './tasksync.js';
const BASE = 'agenda-digital-sync-base'; // dernier état commun (pour la fusion à trois voies)
import { GOOGLE_CLIENT_ID } from './config.js';

const SKEY = 'agenda-digital-google';
const SCOPES = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/drive.appdata'];
// Facultatif : voir aussi les agendas partagés avec ce compte (ex. celui d'un 2e compte Gmail)
const LIST_SCOPE = 'https://www.googleapis.com/auth/calendar.calendarlist.readonly';
const SCOPE_V = 2;
let canList = false;
const CALS = 'https://www.googleapis.com/calendar/v3/calendars';
const CAL = `${CALS}/primary/events`;
const calUrl = (calId) => `${CALS}/${encodeURIComponent(calId || 'primary')}/events`;
const DRV = 'https://www.googleapis.com/drive/v3/files';
const UPL = 'https://www.googleapis.com/upload/drive/v3/files';
const FILE = 'carnet.json';

export const readG = () => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch { return {}; } };
export const writeG = (p) => localStorage.setItem(SKEY, JSON.stringify({ ...readG(), ...p }));
export const clientId = () => (GOOGLE_CLIENT_ID || readG().clientId || '').trim();
// Seulement sur le vrai site (l'adresse doit être déclarée chez Google)
export const googleAvailable = () => !window.claude && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai');

let token = null, tokenExp = 0, loader = null;
// Le jeton (valable 1 h) survit à la fermeture de l'appli : en la rouvrant dans l'heure, la synchro repart toute seule
const TKEY = 'agenda-digital-gtok';
try { const t = JSON.parse(localStorage.getItem(TKEY) || 'null'); if (t && t.exp > Date.now() + 60e3) { token = t.t; tokenExp = t.exp; canList = !!t.list; } } catch { /* */ }
const keepToken = () => { try { localStorage.setItem(TKEY, JSON.stringify({ t: token, exp: tokenExp, list: canList })); } catch { /* */ } };
export const hasToken = () => !!token && Date.now() < tokenExp - 60e3;

export function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  loader = loader || new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res();
    s.onerror = () => { loader = null; rej(new Error('Google injoignable : vérifiez la connexion internet')); };
    document.head.appendChild(s);
  });
  return loader;
}

function getToken() {
  if (hasToken()) return Promise.resolve(token);
  if (!clientId()) return Promise.reject(new Error("Ajoutez d'abord l'identifiant client Google"));
  return loadGis().then(() => new Promise((res, rej) => {
    const g = window.google.accounts.oauth2;
    const c = g.initTokenClient({
      client_id: clientId(),
      scope: [...SCOPES, LIST_SCOPE].join(' '),
      callback: (r) => {
        if (r.error) return rej(new Error('Google a refusé la connexion (' + r.error + ')'));
        if (!g.hasGrantedAllScopes(r, ...SCOPES)) return rej(new Error("Cochez bien l'accès à l'agenda ET au stockage de l'appli"));
        canList = g.hasGrantedAllScopes(r, LIST_SCOPE);
        token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; keepToken();
        writeG({ connected: true, scopeV: SCOPE_V });
        res(token);
      },
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'Connexion annulée' : 'Fenêtre Google bloquée : autorisez les pop-ups pour ce site')),
    });
    c.requestAccessToken({ prompt: readG().connected && readG().scopeV === SCOPE_V ? '' : 'consent' });
  }));
}

export function disconnect() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  token = null; tokenExp = 0; try { localStorage.removeItem(TKEY); } catch { /* */ }
  const { clientId: id } = readG();
  localStorage.removeItem(SKEY);
  if (id) writeG({ clientId: id });
}

async function api(url, opt = {}, okMissing = false) {
  const t = await getToken();
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) } });
  if (r.status === 401) { token = null; throw new Error('Session Google expirée : touchez à nouveau Synchroniser'); }
  if (okMissing && (r.status === 404 || r.status === 410)) return null;
  if (!r.ok) throw new Error(`Google a refusé la demande (${r.status})`);
  if (r.status === 204) return null;
  return (r.headers.get('content-type') || '').includes('json') ? r.json() : r.text();
}
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body) });

// ---------- Rendez-vous ----------
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
function fromG(g, cal) {
  const allDay = !!g.start.date;
  const s = allDay ? parseYmd(g.start.date) : new Date(g.start.dateTime);
  const e = allDay ? parseYmd(g.end.date) : new Date(g.end.dateTime);
  const other = cal && !cal.primary;
  const ov = g.reminders && !g.reminders.useDefault && g.reminders.overrides?.length ? Math.min(...g.reminders.overrides.map((o) => o.minutes)) : null;
  const video = g.hangoutLink || g.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri || '';
  const priv = g.extendedProperties?.private || {};
  let desc = g.description || '', url = priv.url || video;
  if (!url) { const m = desc.match(/https?:\/\/\S*(meet|zoom|teams|whereby|webex|visio|jit\.si)\S*/i); if (m) url = m[0]; }
  if (priv.url && desc.endsWith(priv.url)) desc = desc.slice(0, -priv.url.length).replace(/\s*Visio\s*:\s*$/, '').trim();
  return {
    id: other ? `g-${cal.id}-${g.id}` : 'g-' + g.id, gid: g.id, ...(other ? { calId: cal.id, cal: cal.summaryOverride || cal.summary || '' } : {}), title: g.summary || 'Sans titre', start: s.toISOString(), end: e.toISOString(), allDay, location: g.location || '', desc, source: 'google',
    ...(ov != null ? { remind: ov } : {}), ...(url ? { url } : {}), ...(priv.ecal ? { ecal: priv.ecal } : {}),
    ...(g.recurringEventId ? { rid: g.recurringEventId } : {}),
    ...(g.recurrence?.length ? { rrule: (g.recurrence.find((x) => x.startsWith('RRULE:')) || '').slice(6) } : {}),
  };
}
function toG(e) {
  const s = new Date(e.start); let en = new Date(e.end || +s + 36e5);
  // rappels propres au rendez-vous (Google prévient même appli fermée), lien visio et agenda de couleur conservés
  const base = {
    summary: e.title, location: e.location || '', description: [e.desc || '', e.url ? `Visio : ${e.url}` : ''].filter(Boolean).join('\n\n'),
    reminders: e.remind != null && e.remind !== '' ? { useDefault: false, overrides: [{ method: 'popup', minutes: +e.remind }] } : { useDefault: true },
    extendedProperties: { private: { ecal: e.ecal || '', url: e.url || '' } },
    ...('rrule' in e ? { recurrence: e.rrule ? ['RRULE:' + e.rrule] : [] } : {}),
  };
  if (e.allDay) { if (en <= s) en = new Date(+s + 864e5); return { ...base, start: { date: ymd(s) }, end: { date: ymd(en) } }; }
  if (en <= s) en = new Date(+s + 36e5);
  return { ...base, start: { dateTime: s.toISOString(), timeZone: tz() }, end: { dateTime: en.toISOString(), timeZone: tz() } };
}
const winStart = FIRST, winEnd = new Date(LAST.getFullYear() + 1, 0, 1);
const inWin = (e) => new Date(e.end || e.start) >= winStart && new Date(e.start) < winEnd;
// Rendez-vous créés dans le carnet et pas encore envoyés à Google
export const toPush = (db) => db.events.filter((e) => !e.gid && !e.acct && e.source === 'carnet' && !e.noPush && !String(e.id).startsWith('ferie-'));

async function syncCalendar(db, onStep, skipPush, found = {}) {
  let events = [...db.events];
  const pending = skipPush ? [] : toPush(db);
  for (let i = 0; i < pending.length; i++) {
    onStep(`Envoi des rendez-vous vers Google (${i + 1}/${pending.length})…`);
    const g = await api(CAL, json('POST', toG(pending[i])));
    events = events.map((e) => (e.id === pending[i].id ? { ...fromG(g), ...(e.sched ? { sched: e.sched } : {}) } : e));
  }
  // rendez-vous liés modifiés dans le carnet : mis à jour dans Google
  if (!skipPush) {
    for (const e of events.filter((x) => x.dirty && x.gid && !x.acct)) {
      onStep('Mise à jour des rendez-vous dans Google…');
      try { await api(`${calUrl(e.calId)}/${encodeURIComponent(e.gid)}`, json('PATCH', toG(e))); } catch { /* repris à la prochaine synchro */ continue; }
      events = events.map((x) => (x.id === e.id ? { ...x, dirty: false } : x));
    }
  }
  const pre = { ...db, events };
  if (!readG().mainEmail) { try { const me = await api(`${CALS}/primary`); if (me?.id) writeG({ mainEmail: me.id }); } catch { /* */ } }
  for (const d of (db.gDel || []).filter((x) => !x.startsWith('acct:'))) {
    const [calId, gid] = d.includes('|') ? d.split('|') : ['primary', d];
    await api(`${calUrl(calId)}/${encodeURIComponent(gid)}`, { method: 'DELETE' }, true);
  }
  // Agendas à lire : le principal + ceux partagés avec ce compte et cochés dans Google Agenda
  let cals = [{ id: 'primary', primary: true }];
  if (canList) {
    try {
      const l = await api('https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=250');
      const extra = (l.items || []).filter((c) => !c.primary && c.selected && !c.hidden && !/#holiday@|#contacts@|#weeknum@/.test(c.id) && !extras().includes(c.id));
      cals = [...cals, ...extra];
    } catch { /* on garde l'agenda principal */ }
  }
  const pulled = [];
  for (const cal of cals) {
    onStep(`Lecture de Google Agenda${cal.primary ? '' : ' : ' + (cal.summaryOverride || cal.summary)}…`);
    let page = '';
    do {
      const q = new URLSearchParams({ timeMin: winStart.toISOString(), timeMax: winEnd.toISOString(), singleEvents: 'true', maxResults: '2500', ...(page ? { pageToken: page } : {}) });
      const r = await api(`${calUrl(cal.id)}?${q}`, {}, !cal.primary);
      if (!r) break;
      (r.items || []).filter((g) => g.status !== 'cancelled' && g.start).forEach((g) => { if (!isTaskEvent(g)) pulled.push(fromG(g, cal)); else if (cal.primary) found.tasks = g; });
      page = r.nextPageToken || '';
    } while (page);
  }
  // Google fait foi pour les rendez-vous liés (modifiés ou supprimés là-bas)
  // l'agenda de couleur choisi dans le carnet reste attaché au rendez-vous
  const prevBy = new Map(events.filter((e) => e.gid).map((e) => [e.gid, e]));
  // rendez-vous récurrents créés dans le carnet : on garde la série (une seule ligne) et pas chaque occurrence
  const masters = new Set(events.filter((e) => e.gid && e.rrule && !e.acct).map((e) => e.gid));
  const inst = new Map(); pulled.forEach((g) => { if (g.rid && masters.has(g.rid) && !inst.has(g.rid)) inst.set(g.rid, g); });
  const kept = pulled.filter((g) => !(g.rid && masters.has(g.rid))).map((g) => { const o = prevBy.get(g.gid); return o && o.ecal && !g.ecal ? { ...g, ecal: o.ecal } : g; });
  events = events.map((e) => { const i = e.rrule && !e.dirty && inst.get(e.gid); return i && (i.title !== e.title || i.location !== e.location) ? { ...e, title: i.title, location: i.location } : e; });
  events = [...events.filter((e) => !e.gid || e.acct || !inWin(e) || e.dirty || (e.rrule && inst.has(e.gid))), ...kept.filter((g) => !events.some((e) => e.dirty && e.gid === g.gid))];
  return schedFromGoogle(readG().restored ? { ...pre, events: pre.events.filter((e) => events.some((x) => x.gid === e.gid)) } : pre, { // carnet importé : le texte écrit reste même si le rendez-vous n'est plus dans Google
     ...db, events, gDel: (db.gDel || []).filter((x) => x.startsWith('acct:')) });
}

// ---------- Carnet complet (Drive, dossier privé de l'appli) ----------
export function hashDb(db) {
  const s = JSON.stringify(db); let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + ':' + s.length;
}
async function findFile() {
  const q = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${FILE}' and trashed=false`, fields: 'files(id,modifiedTime)', orderBy: 'modifiedTime desc' });
  const r = await api(`${DRV}?${q}`);
  return (r.files || [])[0] || null;
}
async function uploadFile(id, text, name = FILE) {
  const t = await getToken();
  const meta = id ? {} : { name, parents: ['appDataFolder'] };
  // Envoi « reprenable » : accepte les gros carnets (photos, encre)
  const r = await fetch(`${id ? `${UPL}/${id}` : UPL}?uploadType=resumable&fields=id,modifiedTime`, {
    method: id ? 'PATCH' : 'POST',
    headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' },
    body: JSON.stringify(meta),
  });
  const loc = r.ok && r.headers.get('Location');
  if (loc) {
    const u = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text });
    if (!u.ok) throw new Error(`Envoi du carnet refusé (${u.status})`);
    return u.json();
  }
  // Repli : envoi en une fois
  const b = 'agenda' + Math.random().toString(36).slice(2);
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${b}--`;
  return api(`${id ? `${UPL}/${id}` : UPL}?uploadType=multipart&fields=id,modifiedTime`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body });
}

// ---------- Synchro complète ----------
// Chaque appareil enregistre SA copie du carnet (carnet-<appareil>.json) dans l'espace privé de l'appli sur Google Drive
// et lit celles des autres : personne n'écrase jamais le fichier d'un autre, même si deux appareils synchronisent en même temps.
// Fusion à trois voies avec, pour chaque autre appareil, la dernière version de lui déjà intégrée (base).
const devId = () => { let d = localStorage.getItem('agenda-digital-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('agenda-digital-dev', d); } return d; };
const myName = () => `carnet-${devId()}.json`;
async function listCarnets() {
  const q = new URLSearchParams({ spaces: 'appDataFolder', q: "name contains 'carnet' and trashed=false", fields: 'files(id,name,modifiedTime)', pageSize: '50' });
  const r = await api(`${DRV}?${q}`);
  return (r.files || []).filter((f) => /^carnet(-[\w]+)?\.json$/.test(f.name));
}
const baseKey = (name) => `${BASE}:${name}`;
async function getBase(name) { try { const b = await idbGet(baseKey(name)); return b && b.json ? JSON.parse(b.json) : null; } catch { return null; } }
async function setBase(name, json) { try { await idbSet(baseKey(name), { json }); } catch { /* */ } }

// Tâches du jour pour le widget : un échec ici ne doit jamais bloquer la synchro du carnet
async function syncTasks(db, seen) {
  try { const last = readG().tasks || '', now = await pushTasks(db, { api, json, url: CAL, last, seen }); if (now !== last) writeG({ tasks: now }); } catch { /* repris à la prochaine synchro */ }
}

export const syncTasksNow = async (db) => { if (hasToken()) await syncTasks(db); };

// ask(question) -> 'merge' | 'remote' | 'local' | 'skip'
export async function syncAll(db, { onStep = () => {}, ask, confirmPush, quick = false }) {
  const st = readG();
  onStep('Connexion à Google…');
  await getToken();
  if (document.visibilityState === 'hidden') await syncTasks(db); // on quitte l'appli : les tâches cochées partent en premier
  onStep('Lecture du carnet enregistré sur Google…');
  let files = await listCarnets();
  const seen = { ...(st.peers || {}) };
  let cur = db;
  const localChanged = hashDb(db) !== st.localHash;
  const wasEmpty = !weight(db);
  if (wasEmpty) { // on retrouve le carnet : la copie la plus récente d'abord (elle gagne), sans les copies de plus d'une semaine avant elle
    files = [...files].sort((a, b) => new Date(b.modifiedTime) - new Date(a.modifiedTime));
  }
  let newest = 0;
  for (const f of files) {
    // carnet vide ici : toutes les copies sont relues, même la sienne, pour le retrouver
    if (!wasEmpty && (f.name === myName() || seen[f.name] === f.modifiedTime)) continue;
    // l'ancien fichier commun déjà intégré lors des synchros précédentes
    if (!wasEmpty && f.name === FILE && st.remoteTime === f.modifiedTime) { seen[f.name] = f.modifiedTime; continue; }
    onStep('Récupération des modifications de l\'autre appareil…');
    const r = await api(`${DRV}/${f.id}?alt=media`);
    if (!r || !r.settings || !r.days) { seen[f.name] = f.modifiedTime; continue; }
    if (wasEmpty && weight(r)) {
      const t = +new Date(f.modifiedTime);
      if (newest && newest - t > 7 * 864e5) { await setBase(f.name, JSON.stringify(r)); seen[f.name] = f.modifiedTime; continue; }
      newest = newest || t;
    }
    const base = st.restored ? null : await getBase(f.name);
    // carnet importé : c'est lui qui fait foi. Les copies déjà présentes servent seulement de repère (de vieilles pages
    // supprimées ne reviennent pas) ; les changements faits ensuite sur les autres appareils seront bien repris
    if (st.restored && !wasEmpty) { /* rien à prendre */ }
    else if (wasEmpty || !weight(r)) cur = safeMerge(null, cur, r); // un carnet vide n'efface jamais un carnet rempli
    else if (base) cur = safeMerge(base, cur, r);
    else if (!localChanged && st.localHash) cur = syncMerge(r, cur); // cet appareil n'a rien changé : l'autre version gagne, rien n'est perdu
    else {
      // toute première rencontre avec cet appareil
      const choice = await ask(!st.localHash);
      if (choice === null) throw new Error('Synchronisation annulée');
      if (choice === 'remote') cur = r;
      else if (choice !== 'local') cur = syncMerge(cur, r);
    }
    await setBase(f.name, JSON.stringify(r));
    seen[f.name] = f.modifiedTime;
  }
  writeG({ peers: seen });
  // agendas Google : à chaque synchro manuelle, sinon toutes les 3 min ou quand il y a quelque chose à envoyer
  const calDue = !quick || Date.now() - (st.lastCal || 0) > 170e3 || toPush(cur).length || cur.events.some((e) => e.dirty) || (cur.gDel || []).length;
  if (calDue) {
    writeG({ lastCal: Date.now() });
    const pending = toPush(cur);
    let skipPush = false;
    if (pending.length && !readG().pushAsked) {
      const ok = await confirmPush(pending.length);
      if (ok === undefined) skipPush = true; // synchro discrète : on demandera plus tard
      else if (!ok) cur = { ...cur, events: cur.events.map((e) => (pending.some((p) => p.id === e.id) ? { ...e, noPush: true } : e)) };
      if (!skipPush) writeG({ pushAsked: true });
    }
    const found = { tasks: null };
    cur = await syncCalendar(cur, onStep, skipPush, found);
    await syncTasks(cur, found.tasks);
    for (const email of extras()) if (hasXToken(email)) cur = await syncExtra(cur, email, onStep);
  } else await syncTasks(cur);
  return saveNotebook(cur, onStep, files);
}

async function saveNotebook(cur, onStep, files) {
  const json = JSON.stringify(cur), h = hashDb(cur), st = readG();
  if (h === st.localHash && st.ownId) { writeG({ lastSync: Date.now(), restored: false }); return cur; } // rien de nouveau ici : pas d'envoi
  onStep('Enregistrement du carnet sur Google…');
  const mine = (files || await listCarnets()).find((f) => f.name === myName());
  const saved = await uploadFile(mine?.id || st.ownId || null, json, myName());
  writeG({ ownId: saved.id, localHash: h, lastSync: Date.now(), restored: false });
  return cur;
}

// ---------- Autres comptes Google (ex. 2e adresse Gmail) : leur agenda principal ----------
const xTok = {}; // email -> { t, exp }
export const extras = () => readG().extras || [];
export const hasXToken = (email) => !!xTok[email] && Date.now() < xTok[email].exp - 60e3;
export const missingExtras = () => extras().filter((e) => !hasXToken(e));
function xGetToken(email, select) {
  if (email && hasXToken(email)) return Promise.resolve(xTok[email].t);
  return loadGis().then(() => new Promise((res, rej) => {
    const g = window.google.accounts.oauth2;
    const c = g.initTokenClient({
      client_id: clientId(), scope: SCOPES[0], ...(email ? { hint: email } : {}),
      callback: (r) => {
        if (r.error) return rej(new Error('Google a refusé la connexion (' + r.error + ')'));
        if (!g.hasGrantedAllScopes(r, SCOPES[0])) return rej(new Error("Cochez bien l'accès à l'agenda"));
        const tk = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 };
        if (email) xTok[email] = tk;
        res(email ? tk.t : tk);
      },
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'Connexion annulée' : 'Fenêtre Google bloquée : autorisez les pop-ups pour ce site')),
    });
    c.requestAccessToken({ prompt: select ? 'select_account consent' : '' });
  }));
}
async function xapi(email, url, opt = {}, okMissing = false) {
  const t = await xGetToken(email);
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) } });
  if (r.status === 401) { delete xTok[email]; throw new Error(`Session Google expirée pour ${email}`); }
  if (okMissing && (r.status === 404 || r.status === 410)) return null;
  if (!r.ok) throw new Error(`Google a refusé la demande (${r.status}) pour ${email}`);
  return r.status === 204 ? null : r.json();
}
// Ouvre le choix de compte Google ; renvoie l'adresse ajoutée
export async function addAccount() {
  const tk = await xGetToken(null, true);
  const r = await fetch(`${CALS}/primary`, { headers: { Authorization: 'Bearer ' + tk.t } });
  if (!r.ok) throw new Error(`Google a refusé la demande (${r.status})`);
  const email = (await r.json()).id;
  if (email === readG().mainEmail) throw new Error("C'est déjà votre compte principal : choisissez l'autre adresse");
  xTok[email] = tk;
  writeG({ extras: [...new Set([...extras(), email])] });
  return email;
}
export function removeAccount(email) {
  if (xTok[email] && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(xTok[email].t, () => {});
  delete xTok[email];
  writeG({ extras: extras().filter((e) => e !== email) });
}
const fromX = (g, email) => ({ ...fromG(g), id: `g-${email}-${g.id}`, acct: email, cal: email });
async function syncExtra(db, email, onStep) {
  const url = `${CALS}/primary/events`;
  let events = [...db.events];
  const pending = events.filter((e) => !e.gid && e.acct === email && e.source === 'carnet');
  for (let i = 0; i < pending.length; i++) {
    onStep(`Envoi vers ${email} (${i + 1}/${pending.length})…`);
    const g = await xapi(email, url, json('POST', toG(pending[i])));
    events = events.map((e) => (e.id === pending[i].id ? fromX(g, email) : e));
  }
  const pre = `acct:${email}|`;
  for (const d of (db.gDel || []).filter((x) => x.startsWith(pre))) await xapi(email, `${url}/${encodeURIComponent(d.slice(pre.length))}`, { method: 'DELETE' }, true);
  onStep(`Lecture de l'agenda ${email}…`);
  const pulled = []; let page = '';
  do {
    const q = new URLSearchParams({ timeMin: winStart.toISOString(), timeMax: winEnd.toISOString(), singleEvents: 'true', maxResults: '2500', ...(page ? { pageToken: page } : {}) });
    const r = await xapi(email, `${url}?${q}`);
    (r.items || []).filter((g) => g.status !== 'cancelled' && g.start && !isTaskEvent(g)).forEach((g) => pulled.push(fromX(g, email)));
    page = r.nextPageToken || '';
  } while (page);
  events = [...events.filter((e) => !(e.acct === email && e.gid) || !inWin(e)), ...pulled];
  return { ...db, events, gDel: (db.gDel || []).filter((x) => !x.startsWith(pre)) };
}
// Synchro d'un compte supplémentaire après un toucher (la fenêtre Google a besoin d'un geste)
export async function syncOneExtra(db, email, onStep = () => {}) {
  await xGetToken(email);
  const cur = await syncExtra(db, email, onStep);
  return saveNotebook(cur, onStep);
}
