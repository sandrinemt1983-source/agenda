// Page de secours (secours.html) : cherche toutes les copies du carnet, sur cet appareil et dans l'espace privé
// Google Drive de l'appli (versions précédentes comprises), et permet de les enregistrer dans Téléchargements.
// Elle ne charge pas l'agenda, ne synchronise rien et n'écrit jamais dans les données du carnet.
// Seule écriture possible : marquer une ancienne version « à conserver » sur Google (exigé pour pouvoir la télécharger).
import { GOOGLE_CLIENT_ID } from './config.js';
import { readLock, checkPin } from './lock.jsx';

const KEYS = ['agenda-digital-2026-2027', 'agenda-digital-v1', 'agenda-digital-2027'];
const DRV = 'https://www.googleapis.com/drive/v3/files';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const MAX_REV = 12; // anciennes versions téléchargées par fichier
const $ = (id) => document.getElementById(id);
const copies = []; // { id, where, t, json, n }
const seen = new Set();

// ---------- Analyse d'une copie (des nombres seulement, jamais le contenu) ----------
const vals = (o) => Object.values(o || {});
const filled = (v) => (typeof v === 'string' ? v.trim() !== '' : Array.isArray(v) ? v.some(filled) : v && typeof v === 'object' ? vals(v).some(filled) : v === true || typeof v === 'number');
export function count(db) {
  return {
    jours: vals(db.days).filter(filled).length,
    semaines: vals(db.weekNotes).filter(filled).length,
    mois: vals(db.monthNotes).filter(filled).length,
    libres: (db.notebook || []).filter((n) => filled(n.title) || filled(n.text)).length,
    traits: vals(db.ink).reduce((a, s) => a + (s?.length || 0), 0),
    deco: vals(db.placed).reduce((a, s) => a + (s?.length || 0), 0),
    listes: (db.lists || []).reduce((a, l) => a + (l.items?.length || 0), 0),
    budget: db.budget?.tx?.length || 0,
  };
}
const LABELS = { jours: 'jours remplis', semaines: 'semaines remplies', mois: 'mois remplis', libres: 'pages de notes libres', traits: 'traits au stylet', deco: 'textes et stickers posés', listes: 'lignes de listes', budget: 'opérations de budget' };
const score = (n) => n.jours * 5 + n.semaines * 5 + n.mois * 5 + n.libres * 10 + n.traits + n.deco + n.listes + n.budget;
const kb = (s) => (s > 1e6 ? (s / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(s / 1000)) + ' Ko');
const when = (t) => (t ? new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'date inconnue');

function add(where, t, json) {
  let db; try { db = JSON.parse(json); } catch { return false; }
  if (!db || !db.settings || !db.days) return false;
  if (seen.has(json)) return true; // même contenu déjà trouvé ailleurs
  seen.add(json);
  copies.push({ id: copies.length + 1, where, t, json, n: count(db) });
  return true;
}

// ---------- Sur cet appareil (lecture seule) ----------
const readIdb = () => new Promise((res) => {
  const r = indexedDB.open('agenda-digital'); // sans numéro de version : ne modifie pas la base
  r.onupgradeneeded = () => r.transaction.abort(); // base absente : on ne la crée pas
  r.onerror = () => res({ rows: [], err: r.error?.name === 'AbortError' ? '' : r.error?.name || 'erreur' });
  r.onsuccess = () => {
    const d = r.result, rows = [];
    try {
      const q = d.transaction('kv', 'readonly').objectStore('kv').openCursor();
      q.onsuccess = () => { const c = q.result; if (!c) { d.close(); res({ rows, err: '' }); return; } rows.push([String(c.key), c.value]); c.continue(); };
      q.onerror = () => { d.close(); res({ rows, err: q.error?.name || 'erreur' }); };
    } catch (e) { d.close(); res({ rows, err: e.name }); }
  };
});
async function scanDevice() {
  const notes = [];
  for (const k of KEYS) {
    let s = null; try { s = localStorage.getItem(k); } catch (e) { notes.push('mémoire courte illisible'); }
    if (s) add('Cet appareil (mémoire courte)', +(localStorage.getItem(k + '-t') || 0), s);
  }
  const { rows, err } = await readIdb();
  if (err) notes.push('mémoire longue illisible (' + err + ')');
  for (const [k, v] of rows) {
    if (typeof v?.json !== 'string') continue;
    add(KEYS.includes(k) ? 'Cet appareil (mémoire longue)' : k.startsWith('agenda-digital-snap:') ? 'Copie de sécurité de cet appareil' : "Copie de l'autre appareil gardée ici", v.t || 0, v.json);
  }
  return notes;
}

// ---------- Sur Google (espace privé de l'appli) ----------
let token = null;
const loadGis = () => (window.google?.accounts?.oauth2 ? Promise.resolve() : new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
  s.onload = res; s.onerror = () => rej(new Error('Google est injoignable : vérifie ta connexion internet'));
  document.head.appendChild(s);
}));
async function getToken() {
  if (token) return token;
  try { const t = JSON.parse(localStorage.getItem('agenda-digital-gtok') || 'null'); if (t && t.exp > Date.now() + 60e3) return (token = t.t); } catch { /* */ }
  await loadGis();
  return new Promise((res, rej) => {
    window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: SCOPE,
      callback: (r) => (r.error ? rej(new Error('Google a refusé la connexion (' + r.error + ')')) : res(token = r.access_token)),
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'Connexion annulée' : 'Fenêtre Google bloquée : autorise les pop-ups pour ce site')),
    }).requestAccessToken({ prompt: '' });
  });
}
async function g(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + (await getToken()), ...(opt.headers || {}) } });
  if (r.status === 401) token = null;
  return r;
}
async function gj(url) { const r = await g(url); if (!r.ok) throw new Error('Google a refusé la demande (' + r.status + ')'); return r.json(); }
async function pages(url, key) {
  let out = [], p = '';
  do { const r = await gj(url + (p ? '&pageToken=' + encodeURIComponent(p) : '')); out = out.concat(r[key] || []); p = r.nextPageToken || ''; } while (p);
  return out;
}
// Versions à regarder : juste avant chaque forte baisse de taille, la plus grosse, puis les plus récentes
export function pick(revs, max = MAX_REV) {
  const out = new Set(), size = (r) => +r.size || 0;
  const drops = revs.map((r, i) => [size(r) - size(revs[i + 1] || r), r]).filter(([d, r]) => d > Math.max(500, size(r) * 0.03)).sort((a, b) => b[0] - a[0]);
  drops.slice(0, Math.ceil(max / 2)).forEach(([, r]) => out.add(r));
  if (revs.length) out.add(revs.reduce((a, r) => (size(r) >= size(a) ? r : a)));
  for (let i = revs.length - 1; i >= 0 && out.size < max; i--) out.add(revs[i]);
  return revs.filter((r) => out.has(r));
}
async function getRevision(f, r) {
  const url = `${DRV}/${f.id}/revisions/${r.id}`;
  let x = await g(url + '?alt=media');
  if (!x.ok && !r.keepForever) {
    const k = await g(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"keepForever":true}' });
    if (k.ok) x = await g(url + '?alt=media');
  }
  return x.ok ? x.text() : null;
}
async function scanGoogle(step) {
  await getToken();
  step('Lecture de la liste des copies…');
  const q = new URLSearchParams({ spaces: 'appDataFolder', q: "name contains 'carnet' and trashed=false", fields: 'nextPageToken,files(id,name,modifiedTime,size)', pageSize: '50' });
  const files = await pages(`${DRV}?${q}`, 'files');
  let mine = ''; try { mine = localStorage.getItem('agenda-digital-dev') || ''; } catch { /* */ }
  let revN = 0, failed = 0;
  for (const [i, f] of files.entries()) {
    const who = f.name === 'carnet.json' ? 'ancienne copie commune' : mine && f.name === `carnet-${mine}.json` ? 'cet appareil' : 'un autre appareil';
    const lbl = `fichier ${i + 1} sur ${files.length}`;
    step(`Copie actuelle, ${lbl}…`);
    const cur = await g(`${DRV}/${f.id}?alt=media`);
    if (cur.ok) add(`Google, version actuelle (${who})`, +new Date(f.modifiedTime), await cur.text()); else failed++;
    let revs = [];
    try { revs = await pages(`${DRV}/${f.id}/revisions?pageSize=1000&fields=nextPageToken,revisions(id,modifiedTime,size,keepForever)`, 'revisions'); } catch { failed++; }
    revs.sort((a, b) => new Date(a.modifiedTime) - new Date(b.modifiedTime));
    revN += revs.length;
    const todo = pick(revs);
    for (const [j, r] of todo.entries()) {
      step(`Anciennes versions, ${lbl} : ${j + 1} sur ${todo.length}…`);
      const s = await getRevision(f, r).catch(() => null);
      if (s === null || !add(`Google, ancienne version (${who})`, +new Date(r.modifiedTime), s)) failed++;
    }
  }
  return { files: files.length, revN, failed };
}

// ---------- Affichage ----------
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; };
const detail = (n) => Object.entries(LABELS).filter(([k]) => n[k]).map(([k, l]) => `${n[k]} ${l}`).join(', ') || 'carnet vide';
function save(name, parts) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}
const stamp = (t) => { if (!t) return 'sans-date'; const d = new Date(t), z = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}h${z(d.getMinutes())}`; };
const sorted = () => [...copies].sort((a, b) => score(b.n) - score(a.n) || b.t - a.t);
function render() {
  const box = $('list'); box.textContent = '';
  const all = sorted();
  all.forEach((c, i) => {
    const d = el('div', '', 'copy' + (i === 0 && score(c.n) ? ' best' : ''));
    d.append(el('b', `Copie ${c.id} : ${when(c.t)}`), el('p', c.where + ', ' + kb(c.json.length)), el('p', detail(c.n)));
    const b = el('button', 'Enregistrer cette copie'); b.onclick = () => { save(`secours-carnet-${stamp(c.t)}-copie${c.id}.json`, [c.json]); $('state').textContent = `Copie ${c.id} enregistrée dans Téléchargements.`; };
    d.append(b); box.append(d);
  });
  $('sum').hidden = !all.length;
}
let gInfo = '';
const summary = () => ['Résumé de la page de secours', ...sorted().map((c) => `Copie ${c.id} | ${when(c.t)} | ${c.where} | ${kb(c.json.length)} | ${detail(c.n)}`), gInfo].filter(Boolean).join('\n');

async function start() {
  $('main').hidden = false;
  const notes = await scanDevice();
  render();
  $('state').textContent = (copies.length ? `${copies.length} copie(s) trouvée(s) sur cet appareil.` : 'Aucune copie trouvée sur cet appareil.') + (notes.length ? ' Attention : ' + notes.join(', ') + '.' : '');
  loadGis().catch(() => {}); // prêt avant le toucher, sinon Chrome bloque la fenêtre Google
  $('google').onclick = async () => {
    $('google').disabled = true;
    try {
      const r = await scanGoogle((s) => { $('state').textContent = s; });
      gInfo = `Google : ${r.files} fichier(s), ${r.revN} version(s), ${r.failed} illisible(s)`;
      $('state').textContent = `Recherche terminée : ${copies.length} copie(s) différente(s). ${gInfo}.`;
    } catch (e) { $('state').textContent = e.message || 'Recherche impossible'; }
    render(); $('google').disabled = false;
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(summary()); $('state').textContent = 'Résumé copié : colle-le dans la conversation. Il ne contient que des dates et des nombres.'; }
    catch { $('state').textContent = "Copie refusée : fais plutôt une capture d'écran."; }
  };
}
if (typeof document !== 'undefined') {
  if (readLock()) {
    $('pin').hidden = false;
    $('pin').onsubmit = async (e) => { e.preventDefault(); if (await checkPin($('code').value)) { $('pin').hidden = true; start(); } else $('state').textContent = 'Code incorrect.'; };
  } else start();
}
