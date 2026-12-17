import React, { useState, useEffect, useMemo } from 'react';
import { expandOn } from './recur.js';
import { Plus, Trash2, Check, RotateCcw, Search, X, Pencil } from 'lucide-react';
import { uid, parseYmd } from './ics.js';
import { MONTHS_LONG } from './data.js';

// ---------------- LISTES ----------------
// db.lists = [{ id, name, emoji, prices?, items: [{ id, text, done, price?, note? }] }]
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

const toNum = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace('€', '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const euro = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const fmtPrice = (n) => (n ? (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace('.', ',') : '');
// Champ prix : garde le texte tapé (« 12, » puis « 12,5 ») et n'enregistre le nombre qu'à la fin.
export function PriceInput({ value, onChange, className = 'gift-price', ...rest }) {
  const [t, setT] = useState(null);
  return (
    <input className={className} inputMode="decimal" placeholder="€" aria-label="Prix" {...rest}
      value={t ?? fmtPrice(value)}
      onFocus={() => setT(fmtPrice(value))}
      onChange={(e) => { setT(e.target.value); onChange(toNum(e.target.value)); }}
      onBlur={() => setT(null)} />
  );
}
const wantsPrices = (l) => l.prices ?? /cadeau|no[eë]l|envie|achat/i.test(l.name || '');

export function ListsRight({ ctx }) {
  const { db, setDb, listSel, setListSel } = ctx;
  const lists = getL(db);
  const l = lists.find((x) => x.id === listSel) || lists[0];
  const [txt, setTxt] = useState('');
  const [np, setNp] = useState('');
  const [edit, setEdit] = useState(null);
  if (!l) return <div className="pg-in" />;
  const upd = (fn) => setDb((x) => ({ ...x, lists: getL(x).map((y) => (y.id === l.id ? fn(y) : y)) }));
  const patch = (iid, q) => upd((y) => ({ ...y, items: y.items.map((z) => (z.id === iid ? { ...z, ...q } : z)) }));
  const showP = wantsPrices(l);
  const add = () => {
    const parts = txt.split(/\n|;/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    const pr = parts.length === 1 ? toNum(np) : 0;
    upd((y) => ({ ...y, items: [...y.items, ...parts.map((t) => ({ id: uid(), text: t, done: false, ...(pr ? { price: pr } : {}) }))] })); setTxt(''); setNp('');
  };
  const todo = l.items.filter((i) => !i.done), done = l.items.filter((i) => i.done);
  const sum = (a) => a.reduce((s, i) => s + (i.price || 0), 0);
  const total = sum(l.items), rest = sum(todo);
  // appelé comme fonction (pas <Row/>) pour que le champ garde le focus pendant la saisie
  const row = (i) => (
    <div key={i.id} className={'l-row' + (edit === i.id ? ' editing' : '')}>
      <div className={'l-item' + (i.done ? ' done' : '')}>
        <button className="box" aria-label={i.done ? 'Décocher' : 'Cocher'} onClick={() => patch(i.id, { done: !i.done })}>{i.done && <Check size={14} />}</button>
        <input className="hw" value={i.text} onChange={(e) => patch(i.id, { text: e.target.value })} aria-label="Texte" />
        {showP && <PriceInput className="l-price" value={i.price} onChange={(v) => patch(i.id, { price: v })} />}
        <button className="ib" aria-label="Modifier" title="Modifier" onClick={() => setEdit(edit === i.id ? null : i.id)}><Pencil size={14} /></button>
        <button className="ib" aria-label="Supprimer" onClick={() => { if (edit === i.id) setEdit(null); upd((y) => ({ ...y, items: y.items.filter((z) => z.id !== i.id) })); }}><Trash2 size={14} /></button>
      </div>
      {i.note && edit !== i.id && <div className="l-note">{i.note}</div>}
      {edit === i.id && (
        <div className="l-edit">
          <label>Intitulé<input autoFocus value={i.text} onChange={(e) => patch(i.id, { text: e.target.value })} /></label>
          <label>Prix<PriceInput className="" value={i.price} onChange={(v) => patch(i.id, { price: v })} /></label>
          <label>Note (magasin, taille, lien…)<input value={i.note || ''} onChange={(e) => patch(i.id, { note: e.target.value })} /></label>
          <button className="pri" onClick={() => setEdit(null)}><Check size={14} /> OK</button>
        </div>
      )}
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
        {showP && <input className="l-price" inputMode="decimal" placeholder="€" aria-label="Prix" value={np} onChange={(e) => setNp(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />}
        <button className="pri" onClick={add}><Plus size={14} /> Ajouter</button>
      </div>
      {showP && total > 0 && <div className="l-total">Total : <b>{euro(total)}</b>{done.length > 0 && <> · reste : <b>{euro(rest)}</b></>}</div>}
      <div className="l-items">
        {todo.map(row)}
        {done.length > 0 && <div className="lbl small">Fait ({done.length})</div>}
        {done.map(row)}
      </div>
      <div className="sync-act">
        {done.length > 0 && <button onClick={() => upd((y) => ({ ...y, items: y.items.map((z) => ({ ...z, done: false })) }))}><RotateCcw size={14} /> Tout décocher</button>}
        {done.length > 0 && <button onClick={() => upd((y) => ({ ...y, items: y.items.filter((z) => !z.done) }))}>Retirer les cochés</button>}
        <button onClick={() => upd((y) => ({ ...y, prices: !showP }))}>€ {showP ? 'Masquer les prix' : 'Afficher les prix'}</button>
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
