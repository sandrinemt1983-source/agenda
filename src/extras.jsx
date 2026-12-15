import React, { useState, useEffect, useMemo } from 'react';
import { expandOn } from './recur.js';
import { Plus, Trash2, Check, RotateCcw, Search, X } from 'lucide-react';
import { uid, parseYmd } from './ics.js';
import { MONTHS_LONG } from './data.js';

// ---------------- LISTES ----------------
// db.lists = [{ id, name, emoji, items: [{ id, text, done }] }]
export const DEFAULT_LISTS = [
  { id: 'courses', name: 'Courses', emoji: '🛒', items: [] },
  { id: 'afaire', name: 'À faire', emoji: '✅', items: [] },
  { id: 'valise', name: 'Valise', emoji: '🧳', items: [] },
  { id: 'cadeaux', name: 'Idées cadeaux', emoji: '🎁', items: [] },
];
export const getL = (db) => (db.lists && db.lists.length ? db.lists : DEFAULT_LISTS);

export function ListsLeft({ ctx }) {
  const { db, setDb, listSel, setListSel } = ctx;
  const lists = getL(db);
  const [name, setName] = useState('');
  const create = () => {
    if (!name.trim()) return;
    const l = { id: uid(), name: name.trim(), emoji: '📝', items: [] };
    setDb((x) => ({ ...x, lists: [...getL(x), l] })); setListSel(l.id); setName('');
  };
  return (
    <div className="pg-in lists">
      <div className="pg-head"><div className="ht"><div className="hw-title t">Mes listes</div><div className="s">Courses, à faire, valise… à cocher</div></div></div>
      <div className="l-grid">
        {lists.map((l) => {
          const done = l.items.filter((i) => i.done).length;
          return (
            <button key={l.id} className={'l-card' + ((listSel || lists[0].id) === l.id ? ' on' : '')} onClick={() => setListSel(l.id)}>
              <span className="emo">{l.emoji}</span><b>{l.name}</b><span className="n">{l.items.length ? `${done}/${l.items.length}` : 'vide'}</span>
            </button>
          );
        })}
      </div>
      <div className="evform">
        <input className="hw" placeholder="Nouvelle liste (ex. Noël, Ménage…)" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        <button className="pri" onClick={create}><Plus size={14} /> Créer</button>
      </div>
    </div>
  );
}

export function ListsRight({ ctx }) {
  const { db, setDb, listSel, setListSel } = ctx;
  const lists = getL(db);
  const l = lists.find((x) => x.id === listSel) || lists[0];
  const [txt, setTxt] = useState('');
  if (!l) return <div className="pg-in" />;
  const upd = (fn) => setDb((x) => ({ ...x, lists: getL(x).map((y) => (y.id === l.id ? fn(y) : y)) }));
  const add = () => {
    const parts = txt.split(/\n|;/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    upd((y) => ({ ...y, items: [...y.items, ...parts.map((t) => ({ id: uid(), text: t, done: false }))] })); setTxt('');
  };
  const todo = l.items.filter((i) => !i.done), done = l.items.filter((i) => i.done);
  const Row = ({ i }) => (
    <div className={'l-item' + (i.done ? ' done' : '')}>
      <button className="box" aria-label={i.done ? 'Décocher' : 'Cocher'} onClick={() => upd((y) => ({ ...y, items: y.items.map((z) => (z.id === i.id ? { ...z, done: !z.done } : z)) }))}>{i.done && <Check size={14} />}</button>
      <input className="hw" value={i.text} onChange={(e) => upd((y) => ({ ...y, items: y.items.map((z) => (z.id === i.id ? { ...z, text: e.target.value } : z)) }))} />
      <button className="ib" aria-label="Supprimer" onClick={() => upd((y) => ({ ...y, items: y.items.filter((z) => z.id !== i.id) }))}><Trash2 size={14} /></button>
    </div>
  );
  return (
    <div className="pg-in lists">
      <div className="l-title">
        <input className="emo" value={l.emoji} onChange={(e) => upd((y) => ({ ...y, emoji: e.target.value }))} aria-label="Emoji" />
        <input className="hw-title nm" value={l.name} onChange={(e) => upd((y) => ({ ...y, name: e.target.value }))} aria-label="Nom de la liste" />
      </div>
      <div className="evform">
        <input className="hw" placeholder="Ajouter (séparez par ; pour en mettre plusieurs)" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button className="pri" onClick={add}><Plus size={14} /> Ajouter</button>
      </div>
      <div className="l-items">
        {todo.map((i) => <Row key={i.id} i={i} />)}
        {done.length > 0 && <div className="lbl small">Fait ({done.length})</div>}
        {done.map((i) => <Row key={i.id} i={i} />)}
      </div>
      <div className="sync-act">
        {done.length > 0 && <button onClick={() => upd((y) => ({ ...y, items: y.items.map((z) => ({ ...z, done: false })) }))}><RotateCcw size={14} /> Tout décocher</button>}
        {done.length > 0 && <button onClick={() => upd((y) => ({ ...y, items: y.items.filter((z) => !z.done) }))}>Retirer les cochés</button>}
        <button className="ghost" onClick={() => { if (window.confirm(`Supprimer la liste « ${l.name} » ?`)) { setDb((x) => ({ ...x, lists: getL(x).filter((y) => y.id !== l.id) })); setListSel(null); } }}><Trash2 size={14} /> Supprimer la liste</button>
      </div>
    </div>
  );
}

// ---------------- RECHERCHE ----------------
const strings = (o, out = []) => {
  if (typeof o === 'string') { if (o.length < 2000 && !o.startsWith('data:')) out.push(o); }
  else if (Array.isArray(o)) o.forEach((x) => strings(x, out));
  else if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => { if (k !== 'src' && k !== 'photo' && k !== 'points') strings(v, out); });
  return out;
};
const fmtDay = (k) => { const d = parseYmd(k); return `${d.getDate()} ${MONTHS_LONG[d.getMonth()].toLowerCase()} ${d.getFullYear()}`; };
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function buildIndex(db) {
  const R = [];
  const push = (where, label, texts, open) => texts.forEach((t) => R.push({ where, label, text: t, open }));
  Object.entries(db.days || {}).forEach(([k, d]) => push('Jour', fmtDay(k), strings(d), ['day', parseYmd(k)]));
  Object.entries(db.weekNotes || {}).forEach(([k, v]) => push('Semaine', 'semaine du ' + fmtDay(k), strings(v), ['week', parseYmd(k)]));
  Object.entries(db.monthNotes || {}).forEach(([k, v]) => { const [y, m] = k.split('-').map(Number); push('Mois', `${MONTHS_LONG[m - 1]} ${y}`, strings(v), ['month', new Date(y, m - 1, 1)]); });
  (db.events || []).forEach((e) => { const d = new Date(e.start); push('Rendez-vous', `${d.getDate()} ${MONTHS_LONG[d.getMonth()].toLowerCase()} ${d.getFullYear()}`, [e.title, e.location, e.desc].filter(Boolean), ['day', d]); });
  Object.entries(db.placed || {}).forEach(([k, items]) => {
    const [view, period] = k.split(':');
    const texts = (items || []).map((i) => i.text || i.title || i.caption || i.label).filter(Boolean);
    let open = [view], label = { vision: 'Vision Board', shapes: 'Formes & Blocs', stickers: 'Stickers', notes: 'Notes libres' }[view] || view;
    if (view === 'vision') { const b = (db.boards || []).find((x) => x.id === period); if (b) label = 'Vision Board · ' + b.name; open = ['vision', null, null, { visionCur: period }]; }
    if (view === 'notes') { const n = (db.notebook || []).find((x) => x.id === period); label = 'Notes · ' + (n?.title || 'sans titre'); open = ['notes', null, null, { noteCur: period }]; }
    if (view === 'day') { open = ['day', parseYmd(period)]; label = fmtDay(period); }
    else if (view === 'week') { open = ['week', parseYmd(period)]; label = 'semaine du ' + fmtDay(period); }
    else if (view === 'month') { const [y, m] = period.split('-').map(Number); open = ['month', new Date(y, m - 1, 1)]; label = `${MONTHS_LONG[m - 1]} ${y}`; }
    push('Page', label, texts, open);
  });
  (db.notebook || []).forEach((n) => push('Notes', n.title || 'Page de notes', [n.title, ...(n.text || [])].filter(Boolean), ['notes', null, null, { noteCur: n.id }]));
  (db.lists || []).forEach((l) => push('Liste', l.name, [l.name, ...l.items.map((i) => i.text)], ['lists', null, l.id]));
  (db.budget?.tx || []).forEach((t) => push('Budget', t.date.split('-').reverse().join('/'), [t.label], ['budget', parseYmd(t.date)]));
  (db.habits || []).forEach((h) => push('Habitude', h.name, [h.name], ['week', null]));
  return R;
}

export function SearchModal({ ctx, onClose }) {
  const [q, setQ] = useState('');
  const idx = useMemo(() => buildIndex(ctx.db), [ctx.db]);
  const n = norm(q.trim());
  const res = n.length < 2 ? [] : idx.filter((r) => norm(r.text).includes(n)).slice(0, 60);
  const snip = (t) => { const i = norm(t).indexOf(n); const a = Math.max(0, i - 30); return (a ? '…' : '') + t.slice(a, i + n.length + 50) + (i + n.length + 50 < t.length ? '…' : ''); };
  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet search">
        <div className="dh"><b><Search size={16} /> Rechercher dans le carnet</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
        <input autoFocus className="q" placeholder="Un mot, un nom, un rendez-vous…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="s-res">
          {n.length >= 2 && !res.length && <p className="help">Aucun résultat.</p>}
          {res.map((r, i) => (
            <button key={i} className="s-it" onClick={() => { const [v, d, lid, sp] = r.open; if (lid) ctx.setListSel(lid); if (sp) ctx.setS(sp); ctx.go(v, d || undefined); onClose(); }}>
              <span className="w">{r.where} · {r.label}</span><span className="t">{snip(r.text)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------- RAPPELS ----------------
// Notifications avant les rendez-vous, tant que l'appli est ouverte ou en arrière-plan récent.
export function useReminders(db) {
  const mins = db.settings.remind || 0;
  useEffect(() => {
    const any = mins || (db.events || []).some((e) => e.remind != null && e.remind !== '');
    if (!any || !('Notification' in window) || Notification.permission !== 'granted') return undefined;
    const sent = JSON.parse(localStorage.getItem('agenda-digital-rappels') || '{}');
    const tick = async () => {
      const now = Date.now();
      // rendez-vous récurrents : leurs occurrences des 8 prochains jours
      const t0 = new Date(); t0.setHours(0, 0, 0, 0);
      const occ = []; for (let i = 0; i < 8; i++) { const d = new Date(t0); d.setDate(d.getDate() + i); occ.push(...expandOn((db.events || []).filter((x) => x.rrule), d)); }
      for (const e of [...(db.events || []).filter((x) => !x.rrule), ...occ]) {
        if (String(e.id).startsWith('ferie-')) continue;
        const m = e.remind != null && e.remind !== '' ? +e.remind : mins; // rappel propre au rendez-vous, sinon celui des réglages
        if (!m && m !== 0) continue; if (e.allDay && e.remind == null) continue;
        if (e.remind == null && !mins) continue;
        const s = new Date(e.start).getTime(), at = s - m * 60e3;
        const key = e.id + '@' + e.start;
        if (now >= at && now < Math.max(s, at + 90e3) && !sent[key]) {
          sent[key] = now;
          const body = `${e.allDay ? new Date(e.start).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : new Date(e.start).toLocaleString('fr-FR', { weekday: m >= 1440 ? 'long' : undefined, hour: '2-digit', minute: '2-digit' })}${e.location ? ' · 📍 ' + e.location : ''}${e.url ? ' · 🎥 visio' : ''}`;
          try {
            const reg = await navigator.serviceWorker?.getRegistration();
            if (reg) reg.showNotification(e.title, { body, tag: key, icon: 'icon-192.png', badge: 'icon-192.png' });
            else new Notification(e.title, { body, tag: key });
          } catch { /* */ }
        }
      }
      Object.keys(sent).forEach((k) => { if (now - sent[k] > 2 * 864e5) delete sent[k]; });
      localStorage.setItem('agenda-digital-rappels', JSON.stringify(sent));
    };
    tick();
    const t = setInterval(tick, 30e3);
    return () => clearInterval(t);
  }, [db.events, mins]);
}
