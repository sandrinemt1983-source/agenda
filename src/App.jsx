import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  BookOpen, PenTool, Hand, Pen, Highlighter, Eraser, Undo2, Redo2, Trash, Sticker, Palette, CalendarHeart, X, Brush, Fingerprint, Copy, ChevronLeft, ChevronRight, Maximize2, Minimize2, Cloud, CloudOff, RefreshCw, Type, Search, Bell,
  Target, Printer, Sun, Moon, PenLine, LayoutTemplate, BookMarked, Menu, Share2,
} from 'lucide-react';
import { THEMES, FONTS, COVERS, TABS, MONTHS, MONTH_COLORS, YEARS, FIRST, LAST, homeDate, clampRange, holidayEvents } from './data.js';
import { ymd, uid } from './ics.js';
import { seed, blank } from './seed.js';
import { merge, syncMerge, merge3, weight } from './merge.js';
// rendez-vous : version synchronisée + ceux ajoutés pendant la synchro
const unionEvents = (synced, now, before) => { const old = new Set(before.map((e) => e.id)); return [...synced, ...now.filter((e) => !old.has(e.id))]; };
import { idbRead, idbSet, persist, snapshot } from './store.js';
import { PUBLIC_URL } from './config.js';
import { strokesToText } from './hw.js';
import { BudgetLeft, BudgetRight } from './budget.jsx';
import { ListsLeft, ListsRight, SearchModal, useReminders } from './extras.jsx';
import { NotesPage, notebookOf, boardsOf } from './boards.jsx';
import { ProgressModal } from './progress.jsx';
import { reconcileSched, schedBaseline } from './schedsync.js';
import { HandwritePad, useHandwritePad, fillField, setFieldValue, isAddField, submitField } from './hwpad.jsx';
import { SuivisLeft, SuivisRight } from './suivis.jsx';
import { EvPromptCard, EventSheet, Pomodoro, usePomodoro, MonthCover, TemplatesModal, TocModal, BM_COLORS, PAPERS } from './plus.jsx';
import { Avatar } from './avatar.jsx';
import { claudeRestored, pullClaude, pushClaude, watchClaude, claudeStore } from './csync.js';
import { syncAll, syncTasksNow, readG, writeG, hasToken, googleAvailable, clientId, loadGis, missingExtras, syncOneExtra } from './gsync.js';
import { EmptyStart, InstallButton, isNew } from './start.jsx';
import { InkLayer, setPressureMode } from './ink.jsx';
import { PALM_EVENT, penDown } from './palm.js';
import { PlacedLayer } from './items.jsx';
import { LockScreen, LockSettings, readLock } from './lock.jsx';
import {
  DayLeft, DayRight, WeekLeft, WeekRight, MonthLeft, MonthRight, VisionPage, ShapesPage, StickersLeft, AvatarMaker,
  SyncLeft, SyncRight, StickerLibrary, mondayOf,
} from './views.jsx';

const KEY = 'agenda-digital-2026-2027';
const FINGER_KEY = 'agenda-digital-finger'; // « Doigt » (1) ou « Stylet seul » (0), propre à l'appareil
const FULL_KEY = 'agenda-digital-full'; // '0' = ne pas passer seul en plein écran, propre à l'appareil
const autoFull = () => { try { return localStorage.getItem(FULL_KEY) !== '0'; } catch { return true; } };
const setAutoFull = (v) => { try { if (v) localStorage.removeItem(FULL_KEY); else localStorage.setItem(FULL_KEY, '0'); } catch { /* */ } };
// Chrome sur tablette se présente parfois comme un ordinateur (« version pour ordinateur »)
const isAndroidDevice = () => /Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Android' || (/Linux/.test(navigator.platform || '') && /X11/.test(navigator.userAgent) && matchMedia('(pointer: coarse)').matches);
const OLD_KEYS = ['agenda-digital-v1', 'agenda-digital-2027']; // versions 2026 puis 2027

const load = () => {
  try {
    const s = localStorage.getItem(KEY); if (s) return JSON.parse(s);
    const olds = OLD_KEYS.map((k) => localStorage.getItem(k)).filter(Boolean).map((t) => JSON.parse(t));
    if (olds.length) {
      const d = olds.reduce(merge);
      d.events = [...d.events.filter((e) => !String(e.id).startsWith('ferie-')), ...holidayEvents()];
      if (/^Mon Agenda( 2027)?$/.test(d.settings.title)) d.settings.title = 'Mon Agenda 2026/2027';
      return d;
    }
  } catch { /* */ }
  if (/[?&]exemple\b/.test(location.search)) return seed();
  return blank(); // nouvel appareil / nouvelle personne : carnet vierge (l'exemple se recharge depuis Synchro)
};

const DW = 504, DH = 700; // format de référence d'une page
const PEN_COLORS = ['#2b2430', '#5b6fb5', '#c25b6e', '#4f8a6a', '#d18b3c', '#8a63c9'];
const HL_COLORS = ['#ffe17a', '#ffb3c7', '#b8e6c4', '#b9d7ff', '#e0c4ff', '#ffd0a6'];
const TOOLS = [
  { id: 'pen', l: 'Stylo fin', I: Pen, size: 2.2 },
  { id: 'marker', l: 'Feutre', I: Brush, size: 5 },
  { id: 'highlighter', l: 'Surligneur', I: Highlighter, size: 16 },
  { id: 'eraser', l: 'Gomme', I: Eraser, size: 20 },
];

// ---------- Couverture ----------
function CoverArt({ id }) {
  if (id === 'fleuri') return (
    <svg className="cv-art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">
      <defs><pattern id="fl" width="34" height="34" patternUnits="userSpaceOnUse">
        {[[8, 8, '#f3b6c3'], [26, 22, '#f9e1a8'], [12, 28, '#c9b8ea']].map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-3.2" rx="2.2" ry="3.4" fill={c} transform={`rotate(${r})`} />)}
            <circle r="1.6" fill="#fff4d6" />
          </g>))}
        <path d="M17 2 q3 5 0 9 M2 20 q5 2 6 7" stroke="#7fa68c" strokeWidth="1" fill="none" />
      </pattern></defs>
      <rect width="100" height="140" fill="#26332c" /><rect width="100" height="140" fill="url(#fl)" />
    </svg>);
  if (id === 'arcenciel') return (
    <svg className="cv-art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">
      <rect width="100" height="140" fill="#fff6ef" />
      {['#f7b7c0', '#fbcfa8', '#fbe7a6', '#c9e8bd', '#b9def0', '#cfc7f2'].map((c, i) => <circle key={c} cx="50" cy="140" r={70 - i * 9} fill={c} />)}
      <circle cx="50" cy="140" r="16" fill="#fff6ef" />
      {[[18, 22], [80, 34], [70, 14]].map(([x, y], i) => <path key={i} d={`M${x} ${y} l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z`} fill="#f2c26b" />)}
    </svg>);
  if (id === 'beige') return (
    <svg className="cv-art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">
      <rect width="100" height="140" fill="#e8dccb" />
      {Array.from({ length: 70 }, (_, i) => <line key={i} x1="0" y1={i * 2} x2="100" y2={i * 2} stroke="#dccfbb" strokeWidth=".4" />)}
      <rect x="9" y="9" width="82" height="122" fill="none" stroke="#b9a68c" strokeWidth=".6" />
      <circle cx="50" cy="104" r="7" fill="none" stroke="#b9a68c" strokeWidth=".6" />
    </svg>);
  if (id === 'terracotta') return (
    <svg className="cv-art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">
      <rect width="100" height="140" fill="#c8735a" />
      <path d="M10 140 V96 a22 22 0 0 1 44 0 V140z" fill="#e7a98b" />
      <path d="M50 140 V108 a20 20 0 0 1 40 0 V140z" fill="#a85a42" />
      <circle cx="72" cy="40" r="13" fill="#f2c79a" />
      <path d="M0 126 q25 -10 50 0 t50 0 V140 H0z" fill="#f1d8c4" />
    </svg>);
  return (
    <svg className="cv-art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice">
      <filter id="mb"><feTurbulence type="fractalNoise" baseFrequency=".018 .05" numOctaves="4" seed="7" /><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .55  0 0 0 0 .6  0 0 0 -2.4 1.25" /></filter>
      <rect width="100" height="140" fill="#f4f1ec" /><rect width="100" height="140" filter="url(#mb)" opacity=".7" />
      <path d="M-5 30 C30 50 40 20 105 70 M-5 100 C40 80 60 120 105 95" stroke="#c9b37a" strokeWidth=".5" fill="none" opacity=".8" />
    </svg>);
}

function Spiral({ n, vertical = true }) {
  return <div className={'spiral' + (vertical ? '' : ' h')}>{Array.from({ length: n }, (_, i) => <span key={i} className="ring"><i /></span>)}</div>;
}

function Cover({ s, setS, onOpen, avatar }) {
  const [opening, setOpening] = useState(false);
  const [picking, setPicking] = useState(false);
  const st = useRef(null);
  const open = () => { if (opening) return; setOpening(true); setTimeout(onOpen, 650); };
  return (
    <div className="cover-screen">
      <div className={'cover-book' + (opening ? ' opening' : '')}
        onPointerDown={(e) => { st.current = e.clientX; }}
        onPointerUp={(e) => { if (st.current != null && (st.current - e.clientX > 50 || Math.abs(st.current - e.clientX) < 8) && !e.target.closest('.cv-label')) open(); st.current = null; }}>
        <CoverArt id={s.cover} />
        <Spiral n={16} />
        {s.coverAvatar && avatar && <div className="cv-me"><Avatar cfg={avatar} /></div>}
        <div className="cv-label" onPointerDown={(e) => e.stopPropagation()}>
          {s.coverName && <span className="cv-name" style={{ fontFamily: FONTS[s.font].css }}>Carnet de {s.coverName}</span>}
          <input value={s.title} onChange={(e) => setS({ title: e.target.value })} aria-label="Titre du carnet" style={{ fontFamily: FONTS[s.font].css }} />
          <span>2026 – 2027 · organisation & douceur</span>
        </div>
        <div className="cv-hint">Touchez ou glissez vers la gauche pour ouvrir</div>
      </div>
      {picking ? (
        <div className="cover-pick">
          {Object.entries(COVERS).map(([id, c]) => (
            <button key={id} className={s.cover === id ? 'on' : ''} onClick={() => { setS({ cover: id, seasonal: false }); setPicking(false); }}>
              <span className="mini"><CoverArt id={id} /></span>{c.name}
            </button>
          ))}
        </div>
      ) : (
        <button className="cover-change" onClick={() => setPicking(true)}><Palette size={14} /> Changer la couverture</button>
      )}
    </div>
  );
}

// ---------- Fichiers : téléchargement via la plateforme, sinon copie ----------
let dlP = null;
const getDl = () => { if (!dlP) dlP = Promise.resolve(window.claude?.use ? window.claude.use('downloads') : null).catch(() => null); return dlP; };
function useSaveFile(setFileModal, toast) {
  useEffect(() => { getDl(); }, []);
  return useCallback(async (filename, data) => {
    try {
      const dl = await Promise.race([getDl(), new Promise((r) => setTimeout(() => r(null), 1500))]);
      if (dl) { await dl.save({ filename, data }); toast('Fichier enregistré'); return; }
      if (!window.claude) {
        // Site autonome (Netlify) : téléchargement classique
        const url = URL.createObjectURL(new Blob([data], { type: filename.endsWith('.ics') ? 'text/calendar' : 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Fichier téléchargé'); return;
      }
    } catch (err) {
      if (err?.code === 'declined') return;
    }
    setFileModal({ filename, data });
  }, [setFileModal, toast]);
}

function readImage(file, max, type) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL(type, 0.82));
      };
      img.onerror = () => res(fr.result);
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

// ---------- Mesure de l'espace disponible ----------
// Marges vides d'une page (gauche, droite, en unités de page), pour l'agrandir sur téléphone : le texte commence à 7 % et 5 %
// des bords ; un trait ou un sticker posé dans la marge la réduit d'autant, pour rester entièrement visible.
function freeMargins(items, strokes, side) {
  let l = side === 0 ? 0.052 : 0.032, r = side === 0 ? 0.032 : 0.052;
  const keep = (a, b) => { l = Math.min(l, a - 0.008); r = Math.min(r, 1 - b - 0.008); };
  for (const it of items || []) { const hw = (it.w / 200) * (it.rot ? 1.25 : 1); keep(it.x / 100 - hw, it.x / 100 + hw); }
  for (const st of strokes || []) if (st.tool !== 'eraser') { const e = st.size / 1000; for (const p of st.points) keep(p[0] - e, p[0] + e); }
  return [Math.max(0, l) * DW, Math.max(0, r) * DW];
}

function useBox(ref, dep) {
  const [b, setB] = useState({ w: 800, h: 600 });
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(() => { const r = ref.current.getBoundingClientRect(); setB({ w: r.width, h: r.height }); });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [dep]);
  return b;
}

export default function App() {
  const [db, setDb] = useState(load);
  // Annuler / rétablir : instantanés du carnet ; les changements rapprochés (une phrase tapée) forment une seule étape
  const hist = useRef({ past: [], future: [], prev: null, t: 0, skip: false, force: false, reset: false });
  const [, setHistN] = useState(0);
  useEffect(() => {
    const h = hist.current;
    if (h.reset) { h.past = []; h.future = []; h.reset = false; h.skip = false; h.prev = db; setHistN((n) => n + 1); return; }
    if (h.prev === null || h.prev === db || h.skip) { h.skip = false; h.prev = db; return; }
    const now = Date.now();
    if (h.force || now - h.t > 600) { h.past.push(h.prev); if (h.past.length > 80) h.past.shift(); h.future = []; setHistN((n) => n + 1); }
    h.force = false; h.t = now; h.prev = db;
  }, [db]);
  // Au démarrage : reprend la copie IndexedDB si elle est plus récente (gros carnets, stickers importés)
  const ready = useRef(false);
  const [hydrated, setHydrated] = useState(() => !!localStorage.getItem(KEY)); // sinon on attend la copie IndexedDB avant d'afficher ou d'envoyer quoi que ce soit
  const [loadErr, setLoadErr] = useState(false);
  useEffect(() => {
    persist();
    const lt = +(localStorage.getItem(KEY + '-t') || 0);
    idbRead(KEY).then((rec) => {
      if (rec && rec.json && (rec.t > lt || !localStorage.getItem(KEY))) { hist.current.skip = true; setDb(JSON.parse(rec.json)); }
      return true;
    }).catch(() => !!localStorage.getItem(KEY)).then((ok) => { // illisible et pas d'autre copie : on n'ouvre surtout pas un carnet vierge, il écraserait le vrai
      if (!ok) { setLoadErr(true); return; }
      ready.current = true; setHydrated(true);
    });
  }, []);
  const startV = (() => { try { const v = new URLSearchParams(location.search).get('v'); return ['day', 'week', 'month', 'lists', 'budget'].includes(v) ? v : null; } catch { return null; } })();
  const [open, setOpen] = useState(!!startV);
  const [view, setView] = useState(startV || 'day');
  const [date, setDate] = useState(homeDate);
  const [mode, setMode] = useState('touch');
  const [pen, setPen] = useState({ tool: 'pen', color: PEN_COLORS[0], size: 2.2 });
  const [allowFinger, setAllowFinger_] = useState(() => { try { return localStorage.getItem(FINGER_KEY) !== '0'; } catch { return true; } });
  const setAllowFinger = (v) => { setAllowFinger_(v); try { localStorage.setItem(FINGER_KEY, v ? '1' : '0'); } catch { /* */ } };
  const [drawer, setDrawer] = useState(null); // {tab, pin}
  const [settings, setSettings] = useState(false);
  const [locked, setLocked] = useState(() => !!readLock());
  const [selected, setSelected] = useState(null);
  const [idx, setIdx] = useState(0);
  const [anim, setAnim] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [fileModal, setFileModal] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [listSel, setListSel] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [progOpen, setProgOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [emptyAsk, setEmptyAsk] = useState(() => !isNew());
  const [navOpen, setNavOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [mCover, setMCover] = useState(false);
  const [pomo, setPomo, startPomo] = usePomodoro();
  const [gs, setGs] = useState({ busy: false, step: '', q: null }); // synchro Google
  const dbRef = useRef(null);
  const [full, setFull] = useState(null); // null | 'native' | 'immersif'
  useEffect(() => {
    const f = () => { if (!(document.fullscreenElement || document.webkitFullscreenElement)) setFull((v) => (v === 'native' ? null : v)); };
    document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); };
  }, []);
  // Plein écran natif (tablette Android) ; sinon mode immersif sans barre (iPhone)
  const toggleFull = async () => {
    if (full) {
      setFull(null); setAutoFull(false); // l'utilisatrice a choisi de quitter : on ne relance plus tout seul, jusqu'à ce qu'elle retouche « Plein écran »
      try { if (document.fullscreenElement) await document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch { /* */ }
      return;
    }
    setAutoFull(true);
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) { await el.requestFullscreen({ navigationUI: 'hide' }); setFull('native'); return; }
      if (el.webkitRequestFullscreen) { el.webkitRequestFullscreen(); setFull('native'); return; }
    } catch { /* refusé : mode immersif */ }
    setFull('immersif');
  };
  // Android (téléphone et tablette) : plein écran au premier toucher, et de nouveau au retour dans l'appli
  // (Android le quitte quand on change d'appli). Aucun navigateur ne l'accepte avant un toucher.
  useEffect(() => {
    const el = document.documentElement;
    if (!isAndroidDevice() || !el.requestFullscreen) return undefined;
    const go = () => {
      if (document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches || !autoFull()) return;
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => setFull('native')).catch(() => {});
    };
    document.addEventListener('pointerup', go);
    return () => document.removeEventListener('pointerup', go);
  }, []);
  // iPhone dans Safari : le vrai plein écran passe par « Sur l'écran d'accueil » (une seule fois)
  useEffect(() => {
    const ios = /iPhone|iPod/.test(navigator.userAgent);
    if (!ios || navigator.standalone || localStorage.getItem('agenda-digital-ios-hint')) return;
    localStorage.setItem('agenda-digital-ios-hint', '1');
    setTimeout(() => toast('📲 Plein écran : bouton Partager ⬆️ › « Sur l\'écran d\'accueil », puis ouvre l\'agenda depuis son icône'), 1500);
  }, []);
  const history = useRef([]);
  const lastPage = useRef(null);
  const area = useRef(null);
  const box = useBox(area, `${open} ${hydrated} ${locked}`); // remesurer dès que le bureau apparaît (après le chargement ou le code)

  dbRef.current = db;
  const gOn = googleAvailable() && !!clientId() && !!readG().connected;
  useEffect(() => { if (googleAvailable() && clientId()) loadGis().catch(() => {}); }, []);
  const askUser = (q) => new Promise((resolve) => setGs((g) => ({ ...g, q: { ...q, resolve } })));
  const answer = (v) => { gs.q?.resolve(v); setGs((g) => ({ ...g, q: null })); };
  const syncBusy = useRef(false);
  const gSync = async (silent = false) => {
    if (gs.busy || syncBusy.current) return;
    syncBusy.current = true;
    try { await gSyncRun(silent); } finally { syncBusy.current = false; }
  };
  const gSyncRun = async (silent) => {
    setGs({ busy: true, step: 'Connexion à Google…', q: null });
    try {
      const before = dbRef.current;
      const out = await syncAll(before, {
        onStep: (step) => setGs((g) => ({ ...g, step })),
        ask: (first) => (silent ? Promise.resolve('skip') : askUser({ kind: 'conflict', first })),
        confirmPush: (n) => (silent ? Promise.resolve(undefined) : askUser({ kind: 'push', n })),
        quick: silent,
      });
      // garde les modifications faites pendant la synchro (rare) : on ne remplace que si rien n'a bougé
      if (!out) { setGs({ busy: false, step: '', q: null }); return; }
      // modifications faites pendant la synchro : gardées (elles gagnent)
      hist.current.reset = true; fromSync.current = true;
      // modifications faites pendant la synchro : fusionnées (rien n'est perdu)
      setDb((x) => (x === before ? out : merge3(before, x, out)));
      dbRef.current = out;
      if (!silent) {
        // comptes supplémentaires dont la connexion a expiré : un toucher par compte
        for (const email of missingExtras()) {
          const go = await askUser({ kind: 'extra', email });
          if (!go) continue;
          const b2 = dbRef.current;
          const o2 = await syncOneExtra(b2, email, (step) => setGs((g) => ({ ...g, step })));
          hist.current.reset = true;
          setDb((x) => (x === b2 ? o2 : { ...syncMerge(x, o2), events: unionEvents(o2.events, x.events, b2.events) })); dbRef.current = o2;
        }
        toast('Synchronisé avec Google ✓');
      }
    } catch (e) { if (!silent) toast(e.message || 'Synchro impossible'); }
    setGs({ busy: false, step: '', q: null });
  };
  // Rendez-vous écrits dans le planning (heures du jour, « 14h Dentiste » dans la semaine) -> événements -> Google Agenda
  const schedPush = useRef(null);
  const [evCard, setEvCard] = useState(null), [evSheet, setEvSheet] = useState(null);
  const evOpenRef = useRef(false); evOpenRef.current = !!evSheet;
  const closeEvSheet = () => { setEvSheet(null); if (gOn && hasToken()) { clearTimeout(schedPush.current); schedPush.current = setTimeout(() => gSync(true), 1500); } };
  useEffect(() => {
    if (!hydrated) return;
    if (!db.settings.schedSync) { hist.current.skip = true; setDb((x) => (x.settings.schedSync ? x : schedBaseline(x))); return; }
    const t = setTimeout(() => {
      const cur = dbRef.current, nx = reconcileSched(cur);
      if (nx === cur) return;
      hist.current.skip = true; // suit le texte écrit : pas une étape à part
      setDb((x) => (x === cur ? nx : reconcileSched(x)));
      // nouveau rendez-vous écrit : on propose agenda, rappel, adresse, visio (sans prendre le clavier)
      const fresh = nx.events.filter((e) => e.sched && !cur.events.some((o) => o.id === e.id));
      if (fresh.length && cur.settings.evAsk !== false) setEvCard({ id: fresh[fresh.length - 1].id, sched: fresh[fresh.length - 1].sched });
      if (!gOn || !hasToken()) return;
      clearTimeout(schedPush.current);
      schedPush.current = setTimeout(() => { if (!evOpenRef.current) gSync(true); }, 6000);
    }, 1200);
    return () => clearTimeout(t);
  }, [hydrated, db.days, db.weekNotes, db.settings.schedSync]);
  // Synchro automatique entre appareils (sans fenêtre Google) : en passant en arrière-plan, au retour dans l'appli
  // et toutes les 3 minutes pendant l'utilisation, tant que la connexion Google de l'heure est valide
  const lastAuto = useRef(0), fromSync = useRef(false), changeT = useRef(null);
  const autoSync = () => { if (!gOn || !hasToken() || syncBusy.current || Date.now() - lastAuto.current < 10e3) return; lastAuto.current = Date.now(); gSync(true); };
  const autoRef = useRef(autoSync); autoRef.current = autoSync;
  // Synchro Claude : carnet ouvert dans Claude (téléphone + tablette avec le même compte) -> enregistré dans l'espace privé
  // de l'utilisatrice et fusionné entre appareils, sans compte Google ni reconnexion
  const [cs, setCs] = useState({ on: false, busy: false, err: '', last: 0 });
  const csOn = useRef(false), csBusy = useRef(false), csAgain = useRef(false), csT = useRef(null);
  const csRun = async () => {
    if (!csOn.current) return;
    if (csBusy.current) { csAgain.current = true; return; }
    csBusy.current = true; setCs((c) => ({ ...c, busy: true }));
    try {
      const before = dbRef.current;
      const { db: out, retry } = await pullClaude(before);
      if (out !== before) {
        hist.current.reset = true; fromSync.current = true;
        setDb((x) => (x === before ? out : merge3(before, x, out)));
        await new Promise((r) => setTimeout(r, 60)); // laisse React appliquer la fusion
      }
      if (retry) setTimeout(() => csRun(), 8000); // l'autre appareil était en train d'écrire
      await pushClaude(dbRef.current);
      setCs({ on: true, busy: false, err: '', last: Date.now() });
    } catch (e) {
      setCs((c) => ({ ...c, busy: false, err: e?.code === 'quota_exceeded' ? 'Espace plein' : 'Hors ligne' }));
      if (e?.code === 'quota_exceeded') toast('Espace de synchro plein : retire quelques photos ou stickers importés');
      else setTimeout(() => csRun(), 30e3);
    } finally {
      csBusy.current = false;
      if (csAgain.current) { csAgain.current = false; setTimeout(() => csRef.current(), 300); }
    }
  };
  const csRef = useRef(csRun); csRef.current = csRun;
  // Site installé : la connexion Google dure 1 h. Ensuite, le premier toucher sur un bouton (pas le stylet) la renouvelle
  // tout seul (Google exige un geste), au plus une fois toutes les 10 min, et la synchro repart.
  useEffect(() => {
    if (!gOn) return undefined;
    const h = (e) => {
      if (hasToken() || e.pointerType === 'pen' || syncBusy.current || !e.target.closest?.('button, a, .tab, .tdeco')) return;
      if (e.target.closest('.tb.gsync')) return; // le bouton Synchro le fait déjà
      const last = +(sessionStorage.getItem('agenda-g-retap') || 0);
      if (Date.now() - last < 10 * 60e3) return;
      sessionStorage.setItem('agenda-g-retap', String(Date.now()));
      gSync(true);
    };
    window.addEventListener('pointerup', h, true);
    return () => window.removeEventListener('pointerup', h, true);
  });
  useEffect(() => {
    if (!hydrated || !window.claude) return undefined;
    let dead = false, unsub = null;
    claudeStore().then((a) => {
      if (!a || dead) return;
      csOn.current = true; setCs((c) => ({ ...c, on: true }));
      csRef.current();
      watchClaude(() => csRef.current()).then((u) => { if (dead) u?.(); else unsub = u; }).catch(() => {});
    });
    return () => { dead = true; unsub?.(); };
  }, [hydrated]);
  // chaque modification part vers Google ~10 s après la dernière retouche (l'autre appareil la reçoit à sa prochaine vérification)
  useEffect(() => {
    if (!hydrated) return undefined;
    if (fromSync.current) { fromSync.current = false; return undefined; }
    if (csOn.current) { clearTimeout(csT.current); csT.current = setTimeout(() => csRef.current(), 2500); }
    clearTimeout(changeT.current);
    changeT.current = setTimeout(() => autoRef.current(), 10e3);
    return undefined;
  }, [db]);
  // tâche cochée, ajoutée ou retirée : la ligne « Tâches » lue par le widget part 3 s après, sans attendre la synchro du carnet
  useEffect(() => {
    if (!hydrated || !gOn || !db.settings.taskCal) return undefined;
    const t = setTimeout(() => syncTasksNow(dbRef.current), 3000);
    return () => clearTimeout(t);
  }, [hydrated, gOn, db.days, db.recur, db.settings.taskCal]);
  useEffect(() => {
    const v = () => {
      if (csOn.current) csRef.current(); // en quittant l'appli : envoi immédiat ; au retour : nouvelles de l'autre appareil
      if (document.visibilityState === 'hidden') { if (gOn && hasToken()) gSync(true); } else autoSync();
    };
    document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v);
  });
  useEffect(() => { if (hydrated) { const t = setTimeout(() => autoRef.current(), 1500); return () => clearTimeout(t); } return undefined; }, [hydrated]);
  // vérifie toutes les 45 s s'il y a du nouveau depuis l'autre appareil (requête légère si rien n'a changé)
  useEffect(() => { const i = setInterval(() => { if (document.visibilityState === 'visible') autoRef.current(); }, 45e3); return () => clearInterval(i); }, []);
  const [hwTarget, setHwTarget] = useHandwritePad(db.settings.hwFields !== false);
  const toast = useCallback((m) => { setToastMsg(m); clearTimeout(toast.t); toast.t = setTimeout(() => setToastMsg(''), Math.max(2400, String(m).length * 55)); }, []);
  const saveFile = useSaveFile(setFileModal, toast);

  // Copie de sécurité du jour (à l'ouverture), sur cet appareil
  useEffect(() => { if (hydrated) { const t = setTimeout(() => { if (ready.current && weight(dbRef.current)) snapshot(JSON.stringify(dbRef.current), 'jour-' + ymd(new Date())).catch(() => {}); }, 4000); return () => clearTimeout(t); } return undefined; }, [hydrated]);
  // Import d'un carnet : l'actuel est gardé en copie de sécurité, et la prochaine synchro n'a pas le droit d'en supprimer une partie
  const importDb = async (d) => {
    const cur = dbRef.current;
    if (weight(cur)) await snapshot(JSON.stringify(cur), 'import-' + new Date().toISOString()).catch(() => {});
    if (googleAvailable()) writeG({ restored: true });
    if (csOn.current) claudeRestored();
    setDb(d);
  };

  // Sauvegarde automatique
  useEffect(() => {
    const t = setTimeout(() => {
      if (!ready.current) return;
      const json = JSON.stringify(db), t = Date.now();
      idbSet(KEY, { t, json }).then(() => {
        try { localStorage.setItem(KEY, json); localStorage.setItem(KEY + '-t', String(t)); localStorage.removeItem(KEY + '-idb-only'); }
        catch { try { localStorage.removeItem(KEY); localStorage.setItem(KEY + '-t', String(t)); localStorage.setItem(KEY + '-idb-only', '1'); } catch { /* */ } }
      }).catch(() => {
        try { localStorage.setItem(KEY, json); localStorage.setItem(KEY + '-t', String(t)); } catch { toast('Mémoire pleine : exportez le carnet en JSON et retirez quelques photos'); }
      });
    }, 400);
    return () => clearTimeout(t);
  }, [db]);

  const s0 = db.settings;
  setPressureMode(s0.pressure);
  // Thèmes de saison : couleurs selon le mois affiché, couverture selon le mois en cours
  const SEASON = (m) => (m === 11 || m <= 1 ? 0 : m <= 4 ? 1 : m <= 7 ? 2 : 3);
  const s = s0.seasonal ? { ...s0, theme: ['lavande', 'rose', 'sauge', 'terracotta'][SEASON(date.getMonth())], cover: ['marbre', 'fleuri', 'arcenciel', 'terracotta'][SEASON(new Date().getMonth())] } : s0;
  const th0 = THEMES[s.theme] || THEMES.rose;
  const th = s.dark ? { ...th0, paper: '#2a2427', line: '#4b3f44', soft: '#3b3236', deep: '#f3c9d0', desk: '#171315' } : th0;
  const font = FONTS[s.font] || FONTS.caveat;
  const setS = (p) => setDb((x) => ({ ...x, settings: { ...x.settings, ...p } }));

  // Mise en page : double page en paysage large, sinon page unique
  // téléphone couché : la double page serait minuscule, on montre une page large qui défile vers le bas
  // (taille de l'écran et non de la fenêtre : le clavier d'une tablette ne doit pas déclencher ce mode)
  const land = box.w > box.h && box.w >= 520 && Math.min(screen.width, screen.height) < 500;
  const dual = !land && box.w > box.h && box.w >= 760;
  const phone = land || (!dual && box.w < 520); // téléphone : onglets en bas d'écran, page sur toute la largeur
  const TAB_H = phone ? 0 : 38, SIDE_W = phone ? 0 : dual ? 40 : 30, SPINE = dual ? 34 : 0;
  // Les pages ont TOUJOURS le même format et la même mise en page (celle de la tablette, 504 × 700),
  // simplement mises à l'échelle de l'écran : l'écriture et les stickers restent exactement à leur place
  // sur la tablette, l'iPhone et l'ordinateur.
  const AR = DW / DH, narrow = phone;
  const dated = ['day', 'week', 'month'].includes(view);
  const notebook = notebookOf(db);
  const noteI = Math.max(0, notebook.findIndex((n) => n.id === s.noteCur));
  const boardId = boardsOf(db).some((b) => b.id === s.visionCur) ? s.visionCur : boardsOf(db)[0].id;
  const period = view === 'day' ? ymd(date) : view === 'week' ? ymd(mondayOf(date)) : view === 'month' ? `${date.getFullYear()}-${date.getMonth() + 1}`
    : view === 'vision' ? boardId : view === 'notes' ? notebook[noteI].id : '';
  const pk = (side) => `${view}:${period}:${side}`;

  // Téléphone debout : on agrandit la page en laissant hors de l'écran ses marges vides (jamais un texte, un trait ou un sticker)
  const free = phone && !land ? freeMargins(db.placed[pk(idx)], db.ink[pk(idx)], idx) : [0, 0];
  let pageH, cutL = 0;
  if (land) { pageH = Math.min(620, box.w - 24) / AR; }
  else if (phone) {
    const k = Math.min((box.h - 54) / DH, box.w / (DW - free[0] - free[1]));
    pageH = DH * k;
    const cut = Math.max(0, DW - box.w / k), sum = free[0] + free[1];
    if (sum) cutL = (cut * free[0]) / sum;
  } else if (dual) { pageH = Math.min(box.h - TAB_H - 10, (box.w - SIDE_W - SPINE - 16) / 2 / AR); }
  else {
    const aw = box.w - SIDE_W - 22, ah = box.h - TAB_H - 50;
    pageH = Math.min(ah, aw / AR);
  }
  pageH = Math.max(240, Math.floor(pageH)); const pageW = Math.floor(pageH * AR);
  const pk_ = pageH / DH; // échelle d'affichage
  const visW = phone && !land ? Math.min(pageW, box.w) : pageW; // largeur visible de la page

  const step = (dir) => {
    if (view === 'notes') {
      const j = noteI + dir;
      if (j < 0 || j >= notebook.length) { toast(dir > 0 ? 'Dernière page : touchez « Nouvelle page » pour en ajouter' : 'Première page de notes'); return false; }
      setS({ noteCur: notebook[j].id }); setSelected(null); setAnim(dir > 0 ? 'in-r' : 'in-l');
      return true;
    }
    const d = new Date(date);
    if (view === 'day') d.setDate(d.getDate() + dir);
    else if (view === 'week') d.setDate(d.getDate() + 7 * dir);
    else if (view === 'month') { d.setDate(1); d.setMonth(d.getMonth() + dir); }
    const out = view === 'week' ? (mondayOf(d) > LAST || +mondayOf(d) + 6 * 864e5 < +FIRST) : view === 'month' ? (d < new Date(FIRST.getFullYear(), FIRST.getMonth(), 1) || d > LAST) : (d < FIRST || d > LAST);
    if (out) { toast(dir > 0 ? 'Fin du carnet (décembre 2027)' : 'Début du carnet (janvier 2026)'); return false; }
    setDate(d); setSelected(null);
    setAnim(dir > 0 ? 'in-r' : 'in-l');
    return true;
  };
  const paged = dated || view === 'notes';
  const turn = (dir) => {
    if (dual) { if (paged) step(dir); return; }
    if (dir > 0) { if (idx === 0) { setIdx(1); setAnim('in-r'); } else if (paged && step(1)) setIdx(0); }
    else { if (idx === 1) { setIdx(0); setAnim('in-l'); } else if (paged && step(-1)) setIdx(1); }
  };
  const shareApp = async () => {
    const url = /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : PUBLIC_URL;
    const text = 'Voici l\'agenda digital 2026/2027 que j\'utilise. Ouvre le lien, puis « Ajouter à l\'écran d\'accueil ». Ton carnet est vierge et reste sur ton téléphone.';
    try { if (navigator.share) { await navigator.share({ title: 'Agenda digital 2026/2027', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('Lien copié ✓ colle-le dans un message'); } catch { toast(url); }
  };
  const go = (v, d) => { setView(v); if (d) setDate(clampRange(new Date(d))); setIdx(0); setSelected(null); setAnim('in-r'); };

  const setDay = (k, p) => setDb((x) => ({ ...x, days: { ...x.days, [k]: { ...(x.days[k] || {}), ...p } } }));
  const setPlaced = (key, fn) => setDb((x) => ({ ...x, placed: { ...x.placed, [key]: typeof fn === 'function' ? fn(x.placed[key] || []) : fn } }));
  const addItem = (key, it) => {
    const item = { id: uid(), x: 50 + (Math.random() * 20 - 10), y: 45 + (Math.random() * 20 - 10), rot: Math.round(Math.random() * 10 - 5), ...it };
    setPlaced(key, (cur) => [...cur, item]);
    setSelected(item.id);
    setMode('touch');
  };
  const visibleKeys = dual ? [pk(0), pk(1)] : [pk(idx)];
  const targetPage = () => (lastPage.current && visibleKeys.includes(lastPage.current) ? lastPage.current : visibleKeys[visibleKeys.length - 1]);

  const commitStroke = (key, st) => {
    hist.current.force = true; // chaque trait = une étape
    setDb((x) => ({ ...x, ink: { ...x.ink, [key]: [...(x.ink[key] || []), st] } }));
    history.current.push(key); lastPage.current = key;
    pendingInk.current.push({ key, st });
    if ((st.tool === 'pen' || st.tool === 'marker') && s0.hwFields !== false) { clearTimeout(fieldTimer.current); fieldTimer.current = setTimeout(() => fieldsRef.current(), FIELD_DELAY); }
    if (st.tool === 'eraser') {
      eraseFields(key, st);
      // la gomme efface aussi les textes convertis qu'elle touche
      const hit = (db.placed[key] || []).filter((it) => {
        if (it.kind !== 'text') return false;
        const lines = (it.text.match(/\n/g) || []).length + 1;
        const hw = it.w / 2 + 1, hh = (((lines * 1.2 * (it.fs || 8)) / 100) * (it.w / 100) * DW) / DH * 50 + 1;
        return st.points.some(([px, py]) => Math.abs(px * 100 - it.x) < hw && Math.abs(py * 100 - it.y) < hh);
      });
      if (hit.length) {
        const ids = new Set(hit.map((i) => i.id));
        setPlaced(key, (cur) => cur.filter((i) => !ids.has(i.id)));
        history.current.push({ erased: hit, key });
      }
    }
  };
  // Gomme sélective : retire les traits de surligneur touchés, ou les ratures (le trait le plus récent à chaque endroit)
  // sans toucher à l'écriture ni au texte en dessous
  const eraseStrokes = (key, er, emode, sz) => {
    const W = sz.w || DW, H = sz.h || DH, rad = er.size / 2;
    const ep = er.points.map(([x, y]) => [x * W, y * H]);
    const segD = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
    const near = (st, [px, py]) => {
      const pts = st.points.map(([x, y]) => [x * W, y * H]), r = rad + (st.size || 2) / 2 + 2;
      if (pts.length === 1) return Math.hypot(px - pts[0][0], py - pts[0][1]) < r;
      for (let i = 1; i < pts.length; i++) if (segD(px, py, pts[i - 1], pts[i]) < r) return true;
      return false;
    };
    const strokes = db.ink[key] || [], kill = new Set();
    if (emode === 'hl') strokes.forEach((st, i) => { if (st.tool === 'highlighter' && ep.some((p) => near(st, p))) kill.add(i); });
    else for (const p of ep) { for (let i = strokes.length - 1; i >= 0; i--) { const st = strokes[i]; if (st.tool === 'eraser' || st.tool === 'highlighter') continue; if (near(st, p)) { kill.add(i); break; } } }
    if (!kill.size) { if (emode === 'hl' || !eraseFields(key, er)) toast(emode === 'hl' ? 'Aucun surlignage touché' : 'Aucun trait touché'); return; }
    hist.current.force = true;
    setDb((x) => ({ ...x, ink: { ...x.ink, [key]: (x.ink[key] || []).filter((st, i) => !(kill.has(i) && st === strokes[i])) } }));
  };
  // Gomme passée sur une ligne déjà convertie en texte (tâche, case de la semaine…) : efface ce texte-là
  const eraseFields = (key, st) => {
    let n = 0;
    const page = document.querySelector(`.page[data-key="${CSS.escape(key)}"]`); if (!page) return 0;
    const pr = page.getBoundingClientRect();
    const pts = st.points.map(([x, y]) => [pr.left + x * pr.width, pr.top + y * pr.height]);
    const fields = [...page.querySelectorAll('.content input, .content textarea')].filter((f) => !f.readOnly && !f.disabled && f.offsetParent && f.value
      && (f.tagName === 'TEXTAREA' ? !f.closest('.notes-in, .sync') : /^(text|search|tel|email|)$/.test(f.getAttribute('type') || '')));
    for (const f of fields) {
      const r = f.getBoundingClientRect();
      const inside = pts.filter(([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
      if (!inside.length) continue;
      if (f.tagName !== 'TEXTAREA') {
        // il faut balayer une bonne partie de la ligne (pas juste l'effleurer)
        const xs = inside.map((q) => q[0]);
        if (Math.max(...xs) - Math.min(...xs) < Math.min(r.width * 0.25, 40 * (r.height / f.offsetHeight || 1))) continue;
        n++;
        // une tâche / un élément de liste : on supprime la ligne entière (son bouton « Supprimer »)
        if (!isAddField(f)) {
          let row = f.parentElement, del = null;
          for (let i = 0; i < 3 && row && !row.classList.contains('content'); i++, row = row.parentElement) {
            if (row.querySelectorAll('input[type=text]:not([inputmode=decimal]), input:not([type]):not([inputmode=decimal]), textarea').length > 1) break;
            del = row.querySelector('button[aria-label="Supprimer"], button.rm'); if (del) break;
          }
          if (del && !/habitude|pièce|catégorie|répétition/i.test(del.getAttribute('aria-label') || '')) { del.click(); continue; }
        }
        setFieldValue(f, '');
        continue;
      }
      const cs = getComputedStyle(f), k = r.height / (f.offsetHeight || r.height);
      const lh = (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25) * k, top = r.top + (parseFloat(cs.paddingTop) || 0) * k - f.scrollTop * k;
      // lignes réelles affichées (retours à la ligne automatiques compris) mesurées avec un clone invisible
      const lines = f.value.split('\n');
      const m = document.createElement('div');
      Object.assign(m.style, { position: 'fixed', visibility: 'hidden', left: '-9999px', top: '0', width: f.clientWidth + 'px', font: cs.font, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, padding: cs.padding, whiteSpace: 'pre-wrap', wordBreak: 'break-word', boxSizing: 'border-box' });
      document.body.appendChild(m);
      let row = 0; const span = [];
      for (const ln of lines) { m.textContent = ln || ' '; const n = Math.max(1, Math.round((m.scrollHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0)) / (lh / k))); span.push([row, row + n]); row += n; }
      m.remove();
      const hit = new Set();
      inside.forEach(([, y]) => { const rr = Math.floor((y - top) / lh); span.forEach(([a, b], i) => { if (rr >= a && rr < b) hit.add(i); }); });
      if (hit.size) { n++; setFieldValue(f, lines.filter((_, i) => !hit.has(i)).join('\n')); }
    }
    if (n) lastFill.current = null;
    return n;
  };
  // Écriture manuscrite -> texte : convertit ce qui a été écrit depuis la dernière conversion
  const pendingInk = useRef([]);
  // Écrire au stylet sur une ligne (tâche, repas, heure, gratitude…) : le texte reconnu va dans le champ
  const fieldTimer = useRef(null), fieldsRef = useRef(() => {});
  const FIELD_DELAY = 350; // ms après le dernier trait
  // ligne « + nouvelle tâche… » : validée seulement quand on a fini d'écrire (sinon « Appeler » puis « maman » = 2 tâches)
  const addPend = useRef(null);
  const armAdd = (f, ms) => { clearTimeout(addPend.current?.t); addPend.current = { f, t: setTimeout(() => { addPend.current = null; submitField(f); }, ms) }; };
  const flushAdd = () => { const a = addPend.current; if (a) { clearTimeout(a.t); addPend.current = null; submitField(a.f); } };
  const lastFill = useRef(null); // dernier texte posé : les mots suivants sur la même ligne s'y ajoutent
  const fieldsRun = useRef(null);
  fieldsRef.current = () => { if (!fieldsRun.current) fieldsRun.current = fillFields().finally(() => { fieldsRun.current = null; }); return fieldsRun.current; };
  const fillFields = async () => {
    const byKey = {};
    pendingInk.current.forEach((p) => { if (p.st.tool === 'pen' || p.st.tool === 'marker') (byKey[p.key] = byKey[p.key] || []).push(p.st); });
    for (const [key, strokes] of Object.entries(byKey)) {
      const page = document.querySelector(`.page[data-key="${CSS.escape(key)}"]`); if (!page) continue;
      const pr = page.getBoundingClientRect();
      const fields = [...page.querySelectorAll('.content input, .content textarea, .placed input, .placed textarea')].filter((f) => (!f.readOnly || f.closest('.placed')) && !f.disabled && f.offsetParent
        && (f.tagName === 'TEXTAREA' ? !f.closest('.notes-in, .sync') : /^(text|search|tel|email|)$/.test(f.getAttribute('type') || '')));
      const groups = new Map();
      const rects = fields.map((el) => ({ el, r: el.getBoundingClientRect() }));
      for (const st of strokes) {
        const xs = st.points.map((q) => q[0]), ys = st.points.map((q) => q[1]);
        const x0 = pr.left + Math.min(...xs) * pr.width, x1 = pr.left + Math.max(...xs) * pr.width;
        const y0 = pr.top + Math.min(...ys) * pr.height, y1 = pr.top + Math.max(...ys) * pr.height;
        const h = Math.max(1, y1 - y0);
        // la ligne qui recouvre le plus le trait (l'écriture dépasse souvent la ligne : majuscules, J, y…)
        let best = null, bestK = 0;
        for (const { el, r } of rects) {
          if (x1 < r.left - 12 || x0 > r.right + 40) continue;
          if (el.tagName === 'TEXTAREA' ? h > 90 : h > Math.max(r.height * 5, 120)) continue; // grand dessin : on n'y touche pas
          const ov = Math.min(y1, r.bottom + 6) - Math.max(y0, r.top - 6);
          const k = ov / Math.min(h, r.height + 12);
          if (k > bestK) { bestK = k; best = el; }
        }
        if (best && bestK >= 0.3) { if (!groups.has(best)) groups.set(best, []); groups.get(best).push(st); }
      }
      // petits traits isolés (points, accents) : rattachés à la ligne de leurs voisins
      for (const st of strokes) {
        if ([...groups.values()].some((g) => g.includes(st))) continue;
        const xs = st.points.map((q) => q[0]), ys = st.points.map((q) => q[1]);
        if ((Math.max(...ys) - Math.min(...ys)) * pr.height > 14 || (Math.max(...xs) - Math.min(...xs)) * pr.width > 14) continue;
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        for (const [el, g] of groups) {
          if (g.some((o) => o.points.some((q) => Math.abs(q[0] - cx) * pr.width < 30 && Math.abs(q[1] - cy) * pr.height < 30))) { g.push(st); break; }
        }
      }
      for (const [f, sts] of groups) {
        try {
          // même case, même hauteur, peu après : c'est la suite de la ligne -> on relit TOUTE la ligne d'un coup
          // (un mot coupé par une pause est ainsi reconnu en entier, et remplace le morceau déjà posé)
          const ys = sts.flatMap((st) => st.points.map((q) => pr.top + q[1] * pr.height)), gy0 = Math.min(...ys), gy1 = Math.max(...ys), gc = (gy0 + gy1) / 2;
          const lf = lastFill.current;
          const same = !!(lf && lf.f === f && f.value === lf.after && Date.now() - lf.t < 8000 && gc > lf.y0 - 6 && gc < lf.y1 + 6);
          const all = same ? [...lf.strokes, ...sts] : sts;
          const r = await strokesToText(all, DW, DH);
          const text = (f.tagName === 'TEXTAREA' ? r.text : r.text.replace(/\n/g, ' ')).trim(); if (!text) continue;
          if (same && f.value !== lf.after) continue; // modifié entre-temps : on ne touche à rien
          const before = same ? lf.before : f.value, sep = f.tagName === 'TEXTAREA' ? '\n' : ' ';
          const val = before ? before.replace(/\s+$/, '') + sep + text : text;
          setFieldValue(f, val);
          lastFill.current = { f, t: Date.now(), y0: same ? Math.min(lf.y0, gy0) : gy0, y1: same ? Math.max(lf.y1, gy1) : gy1, strokes: all, before, after: val };
          if (isAddField(f)) armAdd(f, 1500);
          const used = new Set(sts);
          
          setDb((x) => ({ ...x, ink: { ...x.ink, [key]: (x.ink[key] || []).filter((st) => !used.has(st)) } }));
          pendingInk.current = pendingInk.current.filter((p) => !used.has(p.st));
          history.current = history.current.slice(0, Math.max(0, history.current.length - used.size));
        } catch (e) { toast(e.message || 'Écriture non reconnue'); }
      }
    }
  };
  const [hwBusy, setHwBusy] = useState(false);
  const toText = async () => {
    if (hwBusy) return;
    clearTimeout(fieldTimer.current);
    if (s0.hwFields !== false) { setHwBusy(true); await fieldsRef.current(); flushAdd(); setHwBusy(false); }
    const key = targetPage();
    if (!pendingInk.current.some((p) => p.key === key && (p.st.tool === 'pen' || p.st.tool === 'marker'))) return;
    const mine = pendingInk.current.filter((p) => p.key === key).map((p) => p.st);
    setHwBusy(true);
    try {
      const r = await strokesToText(mine, DW, DH);
      const used = new Set(r.used);
      setDb((x) => ({ ...x, ink: { ...x.ink, [key]: (x.ink[key] || []).filter((st) => !used.has(st)) } }));
      pendingInk.current = pendingInk.current.filter((p) => !used.has(p.st));
      history.current = history.current.slice(0, Math.max(0, history.current.length - used.size));
      // Le texte commence exactement là où l'écriture commençait, sans sortir de la page
      const left = Math.max(0.5, r.x0 * 100 - 0.5);
      const w = Math.max(12, Math.min(99.5 - left, (r.x1 - r.x0) * 100 + 3));
      const fs = Math.max(3, Math.min(30, ((r.lineH * DH * 0.72) / ((w / 100) * DW)) * 100));
      const item = { id: uid(), kind: 'text', text: r.text, x: left + w / 2, y: ((r.y0 + r.y1) / 2) * 100, w, rot: 0, fs, color: r.used[0].color };
      setPlaced(key, (cur) => [...cur, item]);
      history.current.push({ hw: true, key, strokes: r.used, itemId: item.id });
      toast('Converti en texte ✓ (en mode Tactile, touchez-le pour corriger)');
    } catch (e) { toast(e.message || 'Conversion impossible'); }
    setHwBusy(false);
  };
  // en repassant en mode Tactile, l'écriture en attente sur les lignes est convertie tout de suite
  useEffect(() => { if (mode === 'touch' && s0.hwFields !== false) { clearTimeout(fieldTimer.current); fieldsRef.current().then(flushAdd); } }, [mode]);
  const restore = (from, to, label) => {
    const h = hist.current; clearTimeout(fieldTimer.current);
    if (!from.length) { toast(label === 'undo' ? 'Rien à annuler' : 'Rien à rétablir'); return; }
    const snap = from.pop(); to.push(dbRef.current);
    h.skip = true; h.t = 0; setDb(snap); setHistN((n) => n + 1);
    // l'écriture en attente de conversion suit l'état rétabli
    pendingInk.current = pendingInk.current.filter((p) => (snap.ink[p.key] || []).includes(p.st));
    toast(label === 'undo' ? '↶ Annulé' : '↷ Rétabli');
  };
  const undo = () => restore(hist.current.past, hist.current.future, 'undo');
  const redo = () => restore(hist.current.future, hist.current.past, 'redo');
  const clearInk = () => setDb((x) => { const ink = { ...x.ink }; visibleKeys.forEach((k) => delete ink[k]); return { ...x, ink }; });

  const pinMood = (ref) => { setDay(ymd(date), { mood: ref }); toast('Humeur du jour épinglée 📌'); };

  const ctx = {
    db, setDb, date, setDay, setPlaced, addItem, go, nav: step, readImage, saveFile, toast, dual,
    openDrawer: (tab, pin) => setDrawer({ tab, pin }),
    importDb, resetDemo: () => setConfirmReset(true),
    gs, gSync, gOn, cs, listSel, setListSel, setS, turn, startPomo, openProg: (id) => setProgOpen(id || true), openEv: (ref) => { setEvCard(null); setEvSheet(ref); },
  };
  useReminders(db);
  // Rappel de sauvegarde fichier (une fois par jour au plus, si la dernière date de plus de 7 jours)
  useEffect(() => {
    if (!hydrated) return;
    const last = db.settings.lastBackup ? new Date(db.settings.lastBackup) : null, today = ymd(new Date());
    if (!last) { setS({ lastBackup: new Date().toISOString() }); return; } // nouveau carnet : premier rappel dans 7 jours
    if (Date.now() - last > 7 * 864e5 && localStorage.getItem('agenda-digital-bk-nag') !== today) {
      localStorage.setItem('agenda-digital-bk-nag', today);
      if (!gOn && !cs.on) setTimeout(() => toast('💾 Pense à sauvegarder ton carnet (onglet Synchro)'), 2500);
    }
  }, [hydrated]);

  // Page de garde : une fois par mois, à la première ouverture du mois
  const mkey = `${date.getFullYear()}-${date.getMonth() + 1}`;
  useEffect(() => {
    if (!open || view !== 'month' || db.settings.monthCovers === false || (db.settings.mcSeen || {})[mkey]) return;
    setMCover(true); hist.current.skip = true; setS({ mcSeen: { ...(db.settings.mcSeen || {}), [mkey]: 1 } });
  }, [open, view, mkey]);
  const bmDate = dated ? ymd(view === 'week' ? mondayOf(date) : view === 'month' ? new Date(date.getFullYear(), date.getMonth(), 1) : date) : '';
  const bmHere = (db.bookmarks || []).find((b) => b.view === view && (b.date || '') === bmDate);
  const toggleBm = () => {
    if (bmHere) { setDb((x) => ({ ...x, bookmarks: (x.bookmarks || []).filter((b) => b.id !== bmHere.id) })); toast('Marque-page retiré'); return; }
    setDb((x) => ({ ...x, bookmarks: [...(x.bookmarks || []), { id: uid(), view, date: bmDate, color: BM_COLORS[(x.bookmarks || []).length % BM_COLORS.length], name: '' }] }));
    toast('🔖 Marque-page ajouté : retrouvez-le dans le Sommaire');
  };

  const PAGES = {
    day: [DayLeft, DayRight], week: [WeekLeft, WeekRight], month: [MonthLeft, MonthRight],
    vision: [VisionPage, VisionPage], shapes: [ShapesPage, ShapesPage], stickers: [StickersLeft, AvatarMaker], sync: [SyncLeft, SyncRight], budget: [BudgetLeft, BudgetRight], lists: [ListsLeft, ListsRight], notes: [NotesPage, NotesPage], suivis: [SuivisLeft, SuivisRight],
  }[view];

  // Balayage (mode tactile, page unique ou double)
  const sw = useRef(null);
  // Zoom des pages : 2 doigts sur une zone vide = zoom ; 1 doigt = déplacer (si zoomé) ; double-tap = taille normale
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 });
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const bookRef = useRef(null);
  const zg = useRef({ pts: new Map(), base: null, tap: 0 });
  useEffect(() => { setZoom({ s: 1, x: 0, y: 0 }); if (area.current) area.current.scrollTop = 0; }, [view, date, idx, dual, land]);
  const zRebase = () => {
    const g = zg.current, p = [...g.pts.values()], z = zoomRef.current;
    const r = bookRef.current.getBoundingClientRect();
    g.base = { ...z, ox: r.left - z.x, oy: r.top - z.y, p };
    if (p.length >= 2) { g.base.d = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) || 1; g.base.mx = (p[0].x + p[1].x) / 2; g.base.my = (p[0].y + p[1].y) / 2; }
  };
  // mode Stylet avec le doigt / un stylet basique : l'encre garde le 1er doigt pour elle ; on le note quand même
  // (phase de capture) pour qu'un 2e doigt permette de pincer / déplacer la page zoomée
  const zCap = (e) => {
    if (e.pointerType !== 'touch' || mode !== 'pen' || !allowFinger || e.target.closest('.item,.itemtools,.pager')) return;
    const g = zg.current; if (g.pts.size >= 2 || g.pts.has(e.pointerId)) return;
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); zRebase();
    if (g.pts.size === 2) sw.current = null;
  };
  const zDown = (e) => {
    if (e.pointerType !== 'touch' || e.target.closest('.item,.itemtools')) return;
    const g = zg.current; if (g.pts.size >= 2 || g.pts.has(e.pointerId)) return;
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); zRebase();
    if (g.pts.size === 2) sw.current = null;
    if (g.pts.size === 1) {
      // double-tap : zoom ×2,2 à l'endroit touché (pratique sur téléphone), double-tap encore = taille normale
      const now = Date.now(), near = g.tapAt && Math.hypot(e.clientX - g.tapAt[0], e.clientY - g.tapAt[1]) < 40;
      if (now - g.tap < 320 && near) {
        if (zoomRef.current.s > 1) setZoom({ s: 1, x: 0, y: 0 });
        else if (!e.target.closest('input,textarea,button,select,a,label,.item,.itemtools')) {
          const r = bookRef.current.getBoundingClientRect(), k = 2.2;
          setZoom({ s: k, x: -(k - 1) * (e.clientX - r.left), y: -(k - 1) * (e.clientY - r.top) });
        }
        g.tap = 0;
      } else { g.tap = now; g.tapAt = [e.clientX, e.clientY]; }
    }
  };
  const zMove = (e) => {
    const g = zg.current; if (!g.pts.has(e.pointerId) || !g.base) return;
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...g.pts.values()], b = g.base;
    if (p.length >= 2 && b.d) {
      const d = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y), mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
      const s = Math.max(1, Math.min(4, b.s * (d / b.d)));
      // le point sous les doigts reste sous les doigts
      const ux = (b.mx - b.ox - b.x) / b.s, uy = (b.my - b.oy - b.y) / b.s;
      setZoom(s === 1 ? { s: 1, x: 0, y: 0 } : { s, x: mx - b.ox - s * ux, y: my - b.oy - s * uy });
    } else if (p.length === 1 && b.s > 1 && !(mode === 'pen' && allowFinger)) {
      setZoom({ s: b.s, x: b.x + (p[0].x - b.p[0].x), y: b.y + (p[0].y - b.p[0].y) });
    }
  };
  const zUp = (e) => { const g = zg.current; if (!g.pts.delete(e.pointerId)) return; if (g.pts.size) zRebase(); else g.base = null; };
  // Balayage au doigt : événements tactiles (toujours reçus, même si le navigateur fait défiler un élément)
  const ts = useRef(null);
  // la main s'est posée avant le stylet : on oublie le zoom, le balayage ou l'annulation qu'elle avait commencés
  useEffect(() => {
    const f = () => { zg.current.pts.clear(); zg.current.base = null; zg.current.tap = 0; sw.current = null; ts.current = null; tg.current = null; };
    window.addEventListener(PALM_EVENT, f);
    return () => window.removeEventListener(PALM_EVENT, f);
  }, []);
  // premier trait d'un vrai stylet sur cet appareil : « Stylet seul » s'active, sauf si le choix a déjà été fait
  const penFirst = (e) => {
    if (e.pointerType !== 'pen' || mode !== 'pen' || !allowFinger) return;
    try { if (localStorage.getItem(FINGER_KEY)) return; } catch { return; }
    setAllowFinger(false);
    toast('Stylet détecté : ta main n\'écrit plus ✓ (bouton « Stylet seul » pour changer)');
  };
  // Toucher bref à 2 doigts = annuler, à 3 doigts = rétablir (comme sur les applis de dessin)
  const tg = useRef(null);
  const tgStart = (e) => {
    const now = Date.now();
    if (!tg.current || e.touches.length === 1) tg.current = { t0: now, max: 0, moved: false, pos: {} };
    const g = tg.current;
    if (now - g.t0 > 300) { g.moved = true; return; }
    for (const t of e.changedTouches) g.pos[t.identifier] = [t.clientX, t.clientY];
    g.max = Math.max(g.max, e.touches.length);
  };
  const tgMove = (e) => {
    const g = tg.current; if (!g) return;
    for (const t of e.changedTouches) { const p = g.pos[t.identifier]; if (p && Math.hypot(t.clientX - p[0], t.clientY - p[1]) > 14) g.moved = true; }
  };
  const tgEnd = (e) => {
    const g = tg.current; if (!g || e.touches.length) return;
    tg.current = null;
    if (g.moved || g.max < 2 || Date.now() - g.t0 > 450 || zoomRef.current.s > 1) return;
    if (g.max === 2) undo(); else if (g.max === 3) redo();
  };
  const tStart = (e) => {
    if (mode === 'pen' && penDown()) return; // le stylet envoie aussi des événements tactiles : ce n'est pas un balayage
    tgStart(e);
    ts.current = null;
    if (e.touches.length !== 1 || zoomRef.current.s > 1 || (mode === 'pen' && allowFinger)) return;
    const tg = e.target;
    if (tg.closest('.item,.itemtools,select,.crop-box') || (tg === document.activeElement && /INPUT|TEXTAREA/.test(tg.tagName))) return;
    // dans une zone qui défile à l'horizontale (rangée de catégories…), le doigt fait défiler, pas tourner la page
    for (let el = tg; el && el !== e.currentTarget; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return;
    }
    const t = e.touches[0]; ts.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  };
  const tMove = (e) => { tgMove(e); if (e.touches.length > 1) ts.current = null; };
  const tEnd = (e) => {
    tgEnd(e);
    const o = ts.current; ts.current = null; if (!o || e.touches.length || zoomRef.current.s > 1) return;
    const t = e.changedTouches[0], dx = t.clientX - o.x, dy = t.clientY - o.y;
    if (Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * 0.7 && Date.now() - o.t < 900) turn(dx < 0 ? 1 : -1);
  };
  const swDown = (e) => { zDown(e); if (e.pointerType === 'touch' || mode !== 'touch' || zoomRef.current.s > 1 || zg.current.pts.size > 1 || e.target.closest('.item,.itemtools,select') || (e.target === document.activeElement && /INPUT|TEXTAREA/.test(e.target.tagName))) { sw.current = null; return; } sw.current = { x: e.clientX, y: e.clientY, t: Date.now() }; };
  const swUp = (e) => {
    zUp(e);
    const o = sw.current; sw.current = null; if (!o || zoomRef.current.s > 1) return;
    const dx = e.clientX - o.x, dy = e.clientY - o.y;
    if (Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - o.t < 800) turn(dx < 0 ? 1 : -1);
  };

  useEffect(() => {
    const k = (e) => {
      if (!open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const visionBg = view === 'vision' ? ' vbg-' + (s.visionBg || 'liege') : view === 'notes' ? ' paper-' + (notebook[noteI].paper || 'lignes') : '';
  const renderPage = (side) => {
    const P = PAGES[side];
    const key = pk(side);
    return (
      <div key={key} className="pbox" style={{ width: visW, height: pageH }}><div className="pscale" style={{ left: -cutL * pk_, width: DW, height: DH, transform: `scale(${pk_})` }}>
      <div key={key + anim} className={'page ' + (side === 0 ? 'left' : 'right') + visionBg + (s.paper && view !== 'vision' ? ' tex-' + s.paper : '') + (dual ? ' dualp ' : ' single ') + anim}
        style={{ width: DW, height: DH }} data-key={key}
        onPointerDown={(e) => { lastPage.current = key; if (!e.target.closest('.item,.itemtools')) setSelected(null); }}>
        {bmHere && (side === 1 || !dual) && <div className="ribbon" style={{ background: bmHere.color }} title={bmHere.name || 'Marque-page'} />}
        <div className="content"><P ctx={ctx} side={side} /></div>
        <PlacedLayer items={db.placed[key] || []} interactive={mode === 'touch'} selected={selected} setSelected={setSelected}
          onChange={(arr) => setPlaced(key, arr)} onPin={view === 'day' ? pinMood : null} />
        <InkLayer scale={pk_} strokes={db.ink[key]} active={mode === 'pen'} pen={pen} allowFinger={allowFinger} onCommit={(st) => commitStroke(key, st)} onStart={() => { clearTimeout(fieldTimer.current); if (addPend.current) armAdd(addPend.current.f, 4000); }} onErase={(er, m, sz) => eraseStrokes(key, er, m, sz)} />
        {!dual && <div className="holes">{Array.from({ length: Math.floor(DH / 26) }, (_, i) => <i key={i} />)}</div>}
      </div>
      </div></div>
    );
  };

  const cssVars = {
    '--paper': th.paper, '--line': th.line, '--accent': th.accent, '--soft': th.soft, '--deep': th.deep, '--desk': th.desk,
    '--hand': font.css, '--hs': font.scale, '--text': s.dark ? '#f1e6e8' : s.textColor,
  };

  if (locked) return <div className={'app' + (s.dark ? ' dark' : '')} style={cssVars}><LockScreen title={s.title} onUnlock={() => setLocked(false)} /></div>;
  if (loadErr) return (
    <div className={'app' + (s.dark ? ' dark' : '')} style={cssVars}>
      <div style={{ font: '17px/1.5 Inter,sans-serif', padding: 24, color: '#6b5a60', maxWidth: 520 }}>
        <p><b>Ton carnet n'a pas pu être lu sur cet appareil.</b></p>
        <p>Rien n'a été effacé ni remplacé. Ferme les autres fenêtres de l'agenda, puis réessaie.</p>
        <button className="pri" style={{ padding: '12px 18px', margin: '12px 0' }} onClick={() => location.reload()}>Réessayer</button>
        {!window.claude && <p><a href="./secours.html">Ouvrir la page de secours</a></p>}
      </div>
    </div>
  );
  if (!hydrated) return <div className={'app' + (s.dark ? ' dark' : '')} style={cssVars}><p style={{ font: '16px Inter,sans-serif', padding: 24, color: '#6b5a60' }}>Ouverture du carnet…</p></div>;
  const emptyStart = emptyAsk && !window.claude && !weight(db) && (
    <EmptyStart google={googleAvailable() && !!clientId()} busy={gs.busy} step={gs.step} onNew={() => setEmptyAsk(false)}
      onGoogle={async () => { setOpen(true); await gSync(); if (!weight(dbRef.current)) toast('Pas de carnet trouvé sur ce compte Google : essaie un autre compte ou ta sauvegarde'); }}
      onFile={(txt) => { try { const d = JSON.parse(txt); if (!d?.settings || !d.days) throw new Error(); importDb(d); setOpen(true); toast('Carnet importé ✓'); } catch { toast('Ce fichier n\'est pas une sauvegarde du carnet'); } }} />
  );
  if (!open) return <div className={'app' + (s.dark ? ' dark' : '')} style={cssVars}><Cover s={s} setS={setS} avatar={db.avatar} onOpen={() => setOpen(true)} />{emptyStart}{toastMsg && <div className="toast">{toastMsg}</div>}</div>;

  const colors = pen.tool === 'highlighter' ? HL_COLORS : PEN_COLORS;
  const penTools = mode === 'pen' && (
          <>
            <div className="seg tools">
              {TOOLS.map((t) => (
                <button key={t.id} className={pen.tool === t.id ? 'on' : ''} title={t.l} aria-label={t.l}
                  onClick={() => setPen((p) => ({ ...p, tool: t.id, size: t.size, color: t.id === 'highlighter' ? HL_COLORS[0] : (p.tool === 'highlighter' ? PEN_COLORS[0] : p.color) }))}><t.I size={17} /></button>
              ))}
            </div>
            {pen.tool === 'eraser' && (
              <div className="seg emode" role="group" aria-label="Type de gomme">
                {[['', 'Tout'], ['hl', 'Surlignage'], ['stroke', 'Ratures']].map(([m, l]) => <button key={m} className={(pen.emode || '') === m ? 'on' : ''} onClick={() => setPen((p) => ({ ...p, emode: m }))} title={m === 'hl' ? 'Efface seulement le surligneur (pas l\'écriture)' : m === 'stroke' ? 'Efface seulement le trait le plus récent touché (une rature), pas l\'écriture en dessous' : 'Gomme classique'}>{l}</button>)}
              </div>
            )}
            {pen.tool !== 'eraser' && (
              <div className="cols">
                {colors.map((c) => <button key={c} className={pen.color === c ? 'on' : ''} style={{ background: c }} aria-label={`Couleur ${c}`} onClick={() => setPen((p) => ({ ...p, color: c }))} />)}
                <label className="cpick" title="Autre couleur"><input type="color" value={pen.color} onChange={(e) => setPen((p) => ({ ...p, color: e.target.value }))} /></label>
              </div>
            )}
            <input className="size" type="range" min="1" max={pen.tool === 'highlighter' || pen.tool === 'eraser' ? 40 : 12} step="0.5" value={pen.size} onChange={(e) => setPen((p) => ({ ...p, size: +e.target.value }))} aria-label="Épaisseur" />
            <button className="tb" onClick={toText} disabled={hwBusy} title="Convertir mon écriture en texte">{hwBusy ? <RefreshCw size={17} className="spin" /> : <Type size={17} />}<span>Texte</span></button>
            <button className="tb" onClick={clearInk} title="Effacer l'encre des pages visibles"><Trash size={17} /></button>
            <button className={'tb' + (s0.hwFields !== false ? ' on' : '')} onClick={() => { setS({ hwFields: s0.hwFields === false }); toast(s0.hwFields === false ? 'Écrire sur une ligne la remplit en texte ✓' : 'Écriture libre : l\'encre reste dessinée'); }} title="Écrire sur une ligne (tâche, repas, heure…) la remplit en texte"><PenLine size={17} /><span>Lignes → texte</span></button>
            <button className={'tb' + (allowFinger ? ' on' : '')} onClick={() => { setAllowFinger(!allowFinger); toast(allowFinger ? 'Stylet seul : le doigt et la paume n\'écrivent plus ✓' : 'Le doigt écrit aussi ✓'); }} title={allowFinger ? 'Le doigt dessine aussi' : 'Stylet uniquement (le doigt est ignoré)'}><Fingerprint size={17} /><span>{allowFinger ? 'Doigt' : 'Stylet seul'}</span></button>
          </>
  );
  return (
    <div className={'app' + (full === 'immersif' ? ' immersif' : '') + (s.dark ? ' dark' : '')} style={cssVars}>
      <header className="bar scroll">
        <button className="tb" onClick={() => { setOpen(false); setSelected(null); }} title="Fermer le carnet"><BookOpen size={18} /><span>Fermer</span></button>
        <div className="seg" role="group" aria-label="Mode">
          <button className={mode === 'pen' ? 'on' : ''} onClick={() => { setMode('pen'); setSelected(null); }}><PenTool size={16} /><span>Stylet</span></button>
          <button className={mode === 'touch' ? 'on' : ''} onClick={() => setMode('touch')}><Hand size={16} /><span>Tactile</span></button>
        </div>
        <div className="seg undo">
          <button onClick={undo} disabled={!hist.current.past.length} title="Annuler (ou touchez l'écran à 2 doigts)" aria-label="Annuler"><Undo2 size={17} /></button>
          <button onClick={redo} disabled={!hist.current.future.length} title="Rétablir (ou touchez l'écran à 3 doigts)" aria-label="Rétablir"><Redo2 size={17} /></button>
        </div>
        {!narrow && penTools}
        <span className="grow" />
        <InstallButton onDone={() => toast('Agenda installé ✓ Ouvre-le avec son icône sur l\'écran d\'accueil')} />
        <button className="tb" onClick={() => go(dated || view === 'budget' ? view : 'day', homeDate())} title="Aujourd'hui"><CalendarHeart size={17} /><span>Aujourd'hui</span></button>
        {gOn && <button className={'tb gsync' + (!hasToken() && !gs.busy ? ' stale' : '')} onClick={() => gSync()} disabled={gs.busy} title={hasToken() ? 'Synchronisé automatiquement · toucher pour synchroniser maintenant' : 'Toucher pour reconnecter Google : la synchro repart toute seule pendant 1 h'}>{gs.busy ? <RefreshCw size={17} className="spin" /> : <Cloud size={17} />}<span>Synchro</span></button>}
        {cs.on && <button className={'tb csync' + (cs.err ? ' stale' : '')} onClick={() => csRun()} title={cs.err ? 'Pas de connexion : tes modifications sont gardées sur cet appareil et partiront dès le retour du réseau' : 'Enregistré automatiquement dans ton compte Claude et synchronisé avec tes autres appareils · toucher pour vérifier maintenant'}>{cs.busy ? <RefreshCw size={17} className="spin" /> : cs.err ? <CloudOff size={17} /> : <Cloud size={17} />}<span>{cs.busy ? 'Synchro…' : cs.err ? cs.err : 'Enregistré'}</span></button>}
        <button className="tb" onClick={() => setDrawer({ tab: 'energie', pin: false })} title="Stickers"><Sticker size={17} /><span>Stickers</span></button>
        <button className="tb only-narrow" onClick={() => setMoreOpen(true)} title="Plus d'options" aria-label="Plus d'options"><Menu size={18} /></button>
        <button className="tb opt" onClick={() => setTocOpen(true)} title="Sommaire et marque-pages"><BookMarked size={17} /><span>Sommaire</span></button>
        <button className="tb opt" onClick={() => setTplOpen(true)} title="Modèles de page"><LayoutTemplate size={17} /><span>Modèles</span></button>
        <button className="tb opt" onClick={() => setProgOpen(true)} title="Avancement de mes objectifs"><Target size={17} /><span>Objectifs</span></button>
        <button className="tb opt" onClick={() => setSearchOpen(true)} title="Rechercher"><Search size={17} /><span>Chercher</span></button>
        <button className="tb opt" onClick={() => { setSelected(null); setDrawer(null); setTimeout(() => window.print(), 50); }} title="Imprimer ou enregistrer en PDF les pages affichées"><Printer size={17} /><span>PDF</span></button>
        <button className="tb opt" onClick={() => setS({ dark: !s0.dark })} title={s0.dark ? 'Mode clair' : 'Mode sombre'}>{s0.dark ? <Sun size={17} /> : <Moon size={17} />}</button>
        <button className="tb opt" onClick={() => setSettings(true)} title="Personnaliser"><Palette size={17} /><span>Style</span></button>
        <button className="tb opt" onClick={toggleFull} title={full ? 'Quitter le plein écran' : 'Plein écran'}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}<span>{full ? 'Réduire' : 'Plein écran'}</span></button>
      </header>
      {narrow && mode === 'pen' && <div className="bar penrow">{penTools}</div>}
      {full === 'immersif' && (
        <div className="fab">
          <button className={mode === 'pen' ? 'on' : ''} onClick={() => { setMode(mode === 'pen' ? 'touch' : 'pen'); setSelected(null); }} title={mode === 'pen' ? 'Mode tactile' : 'Mode stylet'}>{mode === 'pen' ? <PenTool size={18} /> : <Hand size={18} />}</button>
          <button onClick={undo} title="Annuler"><Undo2 size={18} /></button>
          <button onClick={redo} title="Rétablir"><Redo2 size={18} /></button>
          <button onClick={toggleFull} title="Quitter le plein écran"><Minimize2 size={18} /></button>
        </div>
      )}

      <main ref={area} className={'desk' + (zoom.s > 1 ? ' zoomed' : '') + (narrow ? ' narrow' : '') + (land ? ' land' : '') + (mode === 'pen' ? ' inking' : '')} onPointerDownCapture={(e) => { penFirst(e); zCap(e); }} onPointerDown={swDown} onPointerUp={swUp} onPointerMove={zMove} onPointerCancel={zUp} onTouchStart={tStart} onTouchMove={tMove} onTouchEnd={tEnd}>
        <div ref={bookRef} className={'book' + (narrow ? ' narrow' : '')} style={{ width: dual ? pageW * 2 + SPINE + SIDE_W : visW + SIDE_W + (narrow ? 0 : 14), transform: zoom.s > 1 ? `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` : undefined, transformOrigin: '0 0' }}>
          {!narrow && <nav className="toptabs scroll" style={{ height: TAB_H }}>
            {TABS.map((t) => (
              <button key={t.id} className={(view === t.id ? 'on' : '') + (s0.tabDeco !== false ? ' tdeco tp' + (TABS.indexOf(t) % 4) : '')} style={{ background: t.color }} onClick={() => go(t.id)}>{s0.tabDeco !== false && <span className="ti">{t.ic}</span>}{t.label}</button>
            ))}
          </nav>}
          <div className="spread">
            {!dual && !narrow && <Spiral n={Math.floor(pageH / 26)} />}
            {dual ? <>{renderPage(0)}<div className="spine" style={{ width: SPINE, height: pageH }}><Spiral n={Math.floor(pageH / 26)} /></div>{renderPage(1)}</> : renderPage(idx)}
            {!narrow && <nav className="sidetabs" style={{ height: pageH, width: SIDE_W }}>
              {YEARS.map((y) => (
                <button key={y} className={'yr' + (date.getFullYear() === y ? ' on' : '')} onClick={() => go(view === 'month' || view === 'week' || view === 'day' ? view : 'month', new Date(y, date.getMonth(), Math.min(date.getDate(), 28)))}>
                  {dual ? y : String(y).slice(2)}
                </button>
              ))}
              {MONTHS.map((m, i) => (
                <button key={m} style={{ background: MONTH_COLORS[i] }} className={view === 'month' && date.getMonth() === i ? 'on' : ''}
                  onClick={() => go('month', new Date(date.getFullYear(), i, 1))}>{m}</button>
              ))}
            </nav>}
          </div>
          {!dual && (
            <div className="pager">
              <button onClick={() => turn(-1)} aria-label="Page précédente"><ChevronLeft size={18} /></button>
              {narrow && <button className={'pz' + (zoom.s > 1 ? ' on' : '')} onClick={() => setZoom(zoom.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2, x: -visW / 2, y: 0 })} aria-label="Loupe"><Search size={16} /><b>{zoom.s > 1 ? 'Taille normale' : 'Loupe ×2'}</b></button>}
              <span>{idx === 0 ? 'Page gauche' : 'Page droite'}{narrow ? '' : ' · balayez pour tourner'}</span>
              <button onClick={() => turn(1)} aria-label="Page suivante"><ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      </main>
      {narrow && (
        <nav className="phonenav" onPointerDown={(e) => e.stopPropagation()}>
          {[['day', '☀️', 'Jour'], ['week', '🗓️', 'Semaine'], ['month', '🌙', 'Mois'], ['lists', '✅', 'Listes']].map(([v, ic, l]) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => go(v)}><span>{ic}</span>{l}</button>
          ))}
          <button className={navOpen || !['day', 'week', 'month', 'lists'].includes(view) ? 'on' : ''} onClick={() => setNavOpen(true)}><span>📚</span>Onglets</button>
        </nav>
      )}

      {drawer && (
        <aside className="drawer" onPointerDown={(e) => e.stopPropagation()}>
          <div className="dh"><b>Stickers, humeurs & avatars</b><button onClick={() => setDrawer(null)} aria-label="Fermer"><X size={18} /></button></div>
          {view === 'day' && <p className="dnote">📌 épingle une humeur en haut de la page du jour. Toucher un sticker le colle sur la page.</p>}
          <StickerLibrary ctx={ctx} compact initialTab={drawer.tab}
            onPinMood={view === 'day' ? (ref) => { pinMood(ref); if (drawer.pin) setDrawer(null); } : null}
            onPick={(it) => { addItem(targetPage(), it); toast('Collé sur la page — déplacez-le au doigt'); if (!dual || drawer.pin) setDrawer(null); }} />
        </aside>
      )}

      {settings && (
        <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && setSettings(false)}>
          <div className="sheet">
            <div className="dh"><b>Personnaliser mon carnet</b><button onClick={() => setSettings(false)} aria-label="Fermer"><X size={18} /></button></div>
            <div className="sec">Couverture</div>
            <div className="covers">
              {Object.entries(COVERS).map(([id, c]) => (
                <button key={id} className={s.cover === id ? 'on' : ''} onClick={() => setS({ cover: id, seasonal: false })}><span className="mini"><CoverArt id={id} /></span>{c.name}</button>
              ))}
            </div>
            <label className="row"><span>Titre</span><input value={s.title} onChange={(e) => setS({ title: e.target.value })} /></label>
            <label className="row"><span>Prénom</span><input value={s0.coverName || ''} placeholder="Carnet de…" onChange={(e) => setS({ coverName: e.target.value })} /></label>
            <div className="opts2">
              <button className={s0.coverAvatar ? 'on' : ''} onClick={() => { if (!db.avatar) { toast('Créez d\'abord votre avatar (onglet Stickers & Avatars)'); return; } setS({ coverAvatar: !s0.coverAvatar }); }}>🙂 Mon avatar sur la couverture</button>
            </div>
            <div className="sec">Papier</div>
            <div className="opts2">
              {Object.entries(PAPERS).map(([id, l]) => <button key={id} className={'paper-b tex-' + (id || 'lisse') + ((s0.paper || '') === id ? ' on' : '')} onClick={() => setS({ paper: id })}>{l}</button>)}
            </div>
            <div className="sec">Décor</div>
            <div className="opts2">
              <button className={s0.tabDeco !== false ? 'on' : ''} onClick={() => setS({ tabDeco: s0.tabDeco === false })}>🎀 Intercalaires décorés</button>
              <button className={s0.monthCovers !== false ? 'on' : ''} onClick={() => setS({ monthCovers: s0.monthCovers === false })}>📖 Page de garde chaque mois</button>
              <button className={s0.quote !== false ? 'on' : ''} onClick={() => setS({ quote: s0.quote === false })}>💬 Citation du jour</button>
              <button className={s0.evAsk !== false ? 'on' : ''} onClick={() => setS({ evAsk: s0.evAsk === false })}>📅 Proposer agenda et rappel pour chaque rdv écrit</button>
              <button className={s0.carryOver !== false ? 'on' : ''} onClick={() => setS({ carryOver: s0.carryOver === false })}>↪ Reporter les tâches non faites sur les jours suivants</button>
            </div>
            <div className="sec"><Bell size={14} /> Rappels de rendez-vous</div>
            <div className="opts2">
              {[[0, 'Aucun'], [10, '10 min avant'], [30, '30 min avant'], [60, '1 h avant']].map(([m, l]) => (
                <button key={m} className={(s.remind || 0) === m ? 'on' : ''} onClick={async () => {
                  if (m && 'Notification' in window && Notification.permission !== 'granted') {
                    const p = await Notification.requestPermission();
                    if (p !== 'granted') { toast('Notifications refusées : autorisez-les dans les réglages du navigateur'); return; }
                  }
                  if (m && !('Notification' in window)) { toast('Notifications non disponibles ici (sur iPhone : installez l\'appli sur l\'écran d\'accueil)'); return; }
                  setS({ remind: m }); if (m) toast('Rappels activés ✓');
                }}>{l}</button>
              ))}
            </div>
            <p className="help">Les rappels s'affichent quand l'appli est ouverte ou en arrière-plan. Pour être prévenue à coup sûr, appareil éteint compris, synchronisez avec Google Agenda : il envoie aussi ses propres rappels.</p>
            <div className="sec">Écriture au stylet</div>
            <div className="opts2">
              {[['aucune', 'Trait régulier'], ['douce', 'Pression douce'], ['forte', 'Pression forte']].map(([k, l]) => (
                <button key={k} className={(s0.pressure || 'douce') === k ? 'on' : ''} onClick={() => setS({ pressure: k })}>{l}</button>
              ))}
            </div>
            <div className="opts2">
              <button className={s0.hwFields !== false ? 'on' : ''} onClick={() => setS({ hwFields: s0.hwFields === false })}>✍️ Écrire sur une ligne la remplit en texte</button>
            </div>
            <p className="help">« Trait régulier » ignore la pression du stylet (même épaisseur partout). Le bout gomme du stylet, ou son bouton, efface. Quand vous écrivez au stylet, la main posée sur l'écran est ignorée : pas de trait, de zoom ni de page tournée. Pour que le doigt n'écrive jamais, choisissez « Stylet seul » dans la barre du stylet.</p>
            <div className="sec">Police d'écriture</div>
            <div className="opts2">
              {Object.entries(FONTS).map(([id, f]) => <button key={id} className={s.font === id ? 'on' : ''} style={{ fontFamily: f.css, fontSize: 18 * f.scale }} onClick={() => setS({ font: id })}>{f.name}</button>)}
            </div>
            <div className="sec">Ambiance</div>
            <div className="opts2">
              <button className={s0.dark ? 'on' : ''} onClick={() => setS({ dark: !s0.dark })}>🌙 Mode sombre</button>
              <button className={s0.seasonal ? 'on' : ''} onClick={() => setS({ seasonal: !s0.seasonal })}>🍂 Thèmes de saison</button>
            </div>
            {s0.seasonal && <p className="help">Les couleurs changent avec le mois affiché (hiver lavande, printemps rose, été sauge, automne terracotta) et la couverture avec la saison. Désactivez pour revenir à votre thème.</p>}
            <div className="sec">Thème couleur</div>
            <div className="opts2">
              {Object.entries(THEMES).map(([id, t]) => (
                <button key={id} className={s.theme === id ? 'on' : ''} onClick={() => setS({ theme: id, seasonal: false })}>
                  <span className="dots"><i style={{ background: t.accent }} /><i style={{ background: t.soft }} /><i style={{ background: t.paper }} /></span>{t.name}
                </button>
              ))}
            </div>
            <div className="sec">Couleur du texte saisi</div>
            <div className="cols big">
              {['#4a3b3f', '#2b2430', '#5b6fb5', '#8a4b55', '#4c6b4a', '#8a4a2f', '#5e4c8f'].map((c) => <button key={c} className={s.textColor === c ? 'on' : ''} style={{ background: c }} aria-label={`Texte ${c}`} onClick={() => setS({ textColor: c })} />)}
              <label className="cpick"><input type="color" value={s.textColor} onChange={(e) => setS({ textColor: e.target.value })} aria-label="Couleur libre" /></label>
            </div>
            <div className="sec">Code de verrouillage</div>
            <LockSettings toast={toast} />
          </div>
        </div>
      )}

      {fileModal && (
        <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && setFileModal(null)}>
          <div className="sheet">
            <div className="dh"><b>{fileModal.filename}</b><button onClick={() => setFileModal(null)} aria-label="Fermer"><X size={18} /></button></div>
            <p className="help">Le téléchargement direct n'est pas disponible ici. Copiez le contenu, collez-le dans une note ou un fichier texte nommé <b>{fileModal.filename}</b>.</p>
            <textarea className="paste tall" readOnly value={typeof fileModal.data === 'string' ? fileModal.data : ''} />
            <button className="pri wide" onClick={async () => { try { await navigator.clipboard.writeText(fileModal.data); toast('Copié ✓'); } catch { toast('Copie refusée : sélectionnez le texte'); } }}><Copy size={14} /> Copier</button>
          </div>
        </div>
      )}

      {confirmReset && (
        <div className="modal">
          <div className="sheet small">
            <b>Remplacer tout le carnet ?</b>
            <p className="help">Tes pages actuelles seront remplacées. Exporte-les en JSON avant si besoin.{gOn || cs.on ? ' Tant que la synchro est active, un carnet vierge se remplit à nouveau avec tes pages enregistrées.' : ''}</p>
            <div className="sync-act">
              <button onClick={() => setConfirmReset(false)}>Annuler</button>
              <button onClick={() => { setDb(blank()); setConfirmReset(false); toast('Carnet vierge ✓'); }}>Carnet vierge</button>
              <button className="pri" onClick={() => { setDb(seed()); setConfirmReset(false); toast('Carnet d\'exemple chargé'); }}>Carnet d'exemple</button>
            </div>
          </div>
        </div>
      )}

      {gs.q && (
        <div className="modal">
          <div className="sheet small">
            {gs.q.kind === 'extra' ? (<>
              <b>Synchroniser aussi {gs.q.email} ?</b>
              <p className="help">Google demande un toucher pour chaque compte supplémentaire (environ une fois par heure).</p>
              <div className="sync-act">
                <button onClick={() => answer(false)}>Plus tard</button>
                <button className="pri" onClick={() => answer(true)}>Synchroniser ce compte</button>
              </div>
            </>) : gs.q.kind === 'push' ? (<>
              <b>Envoyer {gs.q.n} rendez-vous du carnet vers Google Agenda ?</b>
              <p className="help">Ce sont les rendez-vous créés dans ce carnet (y compris ceux de l'exemple). Les suivants seront envoyés automatiquement à chaque synchro.</p>
              <div className="sync-act">
                <button onClick={() => answer(false)}>Non, seulement les nouveaux</button>
                <button className="pri" onClick={() => answer(true)}>Oui, tout envoyer</button>
              </div>
            </>) : (<>
              <b>{gs.q.first ? 'Un carnet est déjà enregistré sur Google' : 'Le carnet a changé ici et sur un autre appareil'}</b>
              <p className="help">{gs.q.first ? 'Il vient sans doute de votre autre appareil. Que voulez-vous faire avec le carnet de cet appareil ?' : 'Que voulez-vous garder ?'}</p>
              <div className="sync-act col">
                <button className="pri" onClick={() => answer('merge')}>Fusionner les deux (rien n'est perdu)</button>
                <button onClick={() => answer('remote')}>Prendre la version Google (remplace celle-ci)</button>
                <button onClick={() => answer('local')}>Garder celle de cet appareil</button>
                <button className="ghost" onClick={() => answer(null)}>Annuler</button>
              </div>
            </>)}
          </div>
        </div>
      )}

      {searchOpen && <SearchModal ctx={ctx} onClose={() => setSearchOpen(false)} />}
      {progOpen && <ProgressModal ctx={ctx} edit={typeof progOpen === 'string' ? progOpen : null} onClose={() => setProgOpen(false)} />}
      {navOpen && (
        <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && setNavOpen(false)}>
          <div className="sheet small nav-sheet">
            <div className="dh"><b>📚 Onglets du carnet</b><button onClick={() => setNavOpen(false)} aria-label="Fermer"><X size={18} /></button></div>
            <div className="nav-tabs">
              {TABS.map((t) => <button key={t.id} className={view === t.id ? 'on' : ''} style={{ background: t.color }} onClick={() => { setNavOpen(false); go(t.id); }}><span>{t.ic}</span>{t.label}</button>)}
            </div>
            <div className="sec">Aller au mois</div>
            <div className="nav-years">{YEARS.map((y) => <button key={y} className={date.getFullYear() === y ? 'on' : ''} onClick={() => go(view === 'month' || view === 'week' || view === 'day' ? view : 'month', new Date(y, date.getMonth(), Math.min(date.getDate(), 28)))}>{y}</button>)}</div>
            <div className="nav-months">
              {MONTHS.map((m, i) => <button key={m} style={{ background: MONTH_COLORS[i] }} className={view === 'month' && date.getMonth() === i ? 'on' : ''} onClick={() => { setNavOpen(false); go('month', new Date(date.getFullYear(), i, 1)); }}>{m}</button>)}
            </div>
            <button className="more-it" onClick={() => { setNavOpen(false); go('day', homeDate()); }}>📍 Aujourd'hui</button>
          </div>
        </div>
      )}
      {emptyStart}
      {moreOpen && (
        <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && setMoreOpen(false)}>
          <div className="sheet small more-sheet">
            <div className="dh"><b>Plus d'options</b><button onClick={() => setMoreOpen(false)} aria-label="Fermer"><X size={18} /></button></div>
            {[
              [BookMarked, 'Sommaire & marque-pages', () => setTocOpen(true)],
              [LayoutTemplate, 'Modèles de page', () => setTplOpen(true)],
              [Target, 'Mes objectifs', () => setProgOpen(true)],
              [Search, 'Chercher', () => setSearchOpen(true)],
              [s0.dark ? Sun : Moon, s0.dark ? 'Mode clair' : 'Mode sombre', () => setS({ dark: !s0.dark })],
              [Palette, 'Personnaliser (style, papier, couverture…)', () => setSettings(true)],
              [Printer, 'Imprimer / PDF', () => { setSelected(null); setTimeout(() => window.print(), 80); }],
              [full ? Minimize2 : Maximize2, full ? 'Quitter le plein écran' : 'Plein écran', toggleFull],
              [Share2, 'Partager l\'application', shareApp],
            ].map(([I, l, f]) => <button key={l} className="more-it" onClick={() => { setMoreOpen(false); f(); }}><I size={18} /> {l}</button>)}
            <p className="help">Astuces : en mode Tactile, touchez deux fois la page pour zoomer ; en mode Stylet, utilisez le bouton « Loupe ×2 » sous la page. Pincez à deux doigts pour ajuster ou déplacer la page zoomée.</p>
          </div>
        </div>
      )}
      {evCard && !evSheet && <EvPromptCard ctx={ctx} evRef={evCard} onOpen={() => { setEvSheet(evCard); setEvCard(null); }} onClose={() => setEvCard(null)} />}
      {evSheet && <EventSheet ctx={ctx} evRef={evSheet} onClose={closeEvSheet} />}
      {pomo && <Pomodoro p={pomo} set={setPomo} setDb={setDb} toast={toast} />}
      {mCover && view === 'month' && <MonthCover date={date} font={font.css} onClose={() => setMCover(false)} />}
      {tplOpen && <TemplatesModal ctx={ctx} pageKey={targetPage()} onClose={() => setTplOpen(false)} />}
      {tocOpen && <TocModal ctx={ctx} view={view} date={date} isMarked={!!bmHere} onMark={toggleBm} onMonthCover={() => setMCover(true)} onClose={() => setTocOpen(false)} />}
      {hwTarget && <HandwritePad target={hwTarget} toast={toast} onClose={() => setHwTarget(null)} />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  );
}
