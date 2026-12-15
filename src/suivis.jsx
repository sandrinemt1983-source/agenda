import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Lock, Eye, EyeOff, Star, Copy } from 'lucide-react';
import { MONTHS_LONG, DAYS_LONG } from './data.js';
import { uid, ymd, pad, parseYmd } from './ics.js';
import { BY_ID } from './items.jsx';
import { getL } from './extras.jsx';
import { Pct, weightStats } from './progress.jsx';
import { Gifts, Subs, PhotoJournal, Retro, dailyPhotos, subsOf } from './plus.jsx';
import { yearMoney } from './budget.jsx';

// ---------------- SUIVIS & CARNETS ----------------
export const SECTIONS = [
  { id: 'humeur', e: '🌈', name: "Humeurs de l'année" },
  { id: 'menus', e: '🍽️', name: 'Menus & courses' },
  { id: 'menage', e: '🧽', name: 'Planning ménage' },
  { id: 'culture', e: '📚', name: 'Lectures & films' },
  { id: 'rebours', e: '⏳', name: 'Comptes à rebours' },
  { id: 'anniv', e: '🎂', name: 'Anniversaires' },
  { id: 'cadeaux', e: '🎁', name: 'Idées cadeaux & envies' },
  { id: 'abos', e: '💳', name: 'Abonnements' },
  { id: 'photos', e: '📷', name: 'Journal photo' },
  { id: 'retro', e: '🏆', name: "Rétrospective de l'année" },
  { id: 'coffre', e: '🔐', name: 'Adresses & Wi-Fi' },
];
const secOf = (db) => db.settings.suivi || 'humeur';
const setSec = (ctx, id) => ctx.setDb((x) => ({ ...x, settings: { ...x.settings, suivi: id } }));
const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysUntil = (d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((d - t) / 864e5); };
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Prochaine date d'anniversaire (« MM-DD »)
export const nextBday = (md) => {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const [m, d] = md.split('-').map(Number);
  let n = new Date(t.getFullYear(), m - 1, d); if (n < t) n = new Date(t.getFullYear() + 1, m - 1, d);
  return n;
};
// Anniversaires et comptes à rebours affichés comme des événements « journée »
export function extraEvents(db, key) {
  const md = key.slice(5), y = +key.slice(0, 4), out = [];
  const st = parseYmd(key), en = new Date(st); en.setDate(en.getDate() + 1);
  const ev = (o) => ({ ...o, allDay: true, start: st.toISOString(), end: en.toISOString(), virtual: true });
  (db.birthdays || []).forEach((b) => { if (b.md === md) out.push(ev({ id: 'bd-' + b.id, title: `🎂 ${b.name}${b.year ? ` (${y - b.year} ans)` : ''}` })); });
  (db.countdowns || []).forEach((c) => { if (c.date === key) out.push(ev({ id: 'cd-' + c.id, title: `${c.emoji || '⏳'} ${c.title}` })); });
  return out;
}
// Petites pastilles « J-12 » sur la page du jour
export function CountdownChips({ db }) {
  const list = (db.countdowns || []).map((c) => ({ ...c, n: daysUntil(parseYmd(c.date)) })).filter((c) => c.n >= 0).sort((a, b) => a.n - b.n).slice(0, 2);
  const bd = (db.birthdays || []).map((b) => ({ ...b, n: daysUntil(nextBday(b.md)) })).filter((b) => b.n <= 7).sort((a, b) => a.n - b.n).slice(0, 1);
  if (!list.length && !bd.length) return null;
  return (
    <div className="cd-chips">
      {list.map((c) => <span key={c.id} className="cd-chip">{c.emoji || '⏳'} {c.title} · {c.n ? `J-${c.n}` : "c'est aujourd'hui !"}</span>)}
      {bd.map((b) => <span key={b.id} className="cd-chip bd">🎂 {b.name} · {b.n ? `dans ${b.n} j` : "aujourd'hui !"}</span>)}
    </div>
  );
}

export function SuivisLeft({ ctx }) {
  const cur = secOf(ctx.db);
  return (
    <div className="pg-in suivis lists">
      <div className="pg-head"><div className="ht"><div className="hw-title t">Suivis & carnets</div><div className="s">Tout ce qui se suit au fil des jours</div></div></div>
      <div className="l-cards">
        {SECTIONS.map((s) => (
          <button key={s.id} className={'l-card' + (cur === s.id ? ' on' : '')} onClick={() => { setSec(ctx, s.id); if (!ctx.dual) ctx.turn(1); }}>
            <span className="emo">{s.e}</span><b>{s.name}</b><span className="n">{summary(ctx.db, s.id)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
function summary(db, id) {
  if (id === 'rebours') { const c = (db.countdowns || []).map((x) => daysUntil(parseYmd(x.date))).filter((n) => n >= 0).sort((a, b) => a - b)[0]; return c != null ? `J-${c}` : ''; }
  if (id === 'anniv') { const b = (db.birthdays || []).map((x) => ({ ...x, n: daysUntil(nextBday(x.md)) })).sort((a, c) => a.n - c.n)[0]; return b ? `${b.name} dans ${b.n} j` : ''; }
  if (id === 'culture') return (db.media || []).length ? `${(db.media || []).filter((m) => m.status === 'fini').length} terminés` : '';
  if (id === 'menage') return '';
  if (id === 'coffre') return db.vault ? '🔒' : '';
  if (id === 'cadeaux') { const n = (db.gifts || []).reduce((a, p) => a + p.ideas.filter((i) => !i.done).length, 0); return n ? `${n} idée(s)` : ''; }
  if (id === 'abos') { const l = subsOf(db).filter((x) => !x.end); return l.length ? `${l.length} actif(s)` : ''; }
  if (id === 'photos') { const n = dailyPhotos(db).length; return n ? `${n} photo(s)` : ''; }
  return '';
}

export function SuivisRight({ ctx }) {
  const cur = secOf(ctx.db);
  const S = { humeur: MoodYear, menus: Menus, menage: Chores, culture: Media, rebours: Countdowns, anniv: Birthdays, coffre: Vault, cadeaux: Gifts, abos: Subs, photos: PhotoJournal, retro: RetroS }[cur] || MoodYear;
  const sec = SECTIONS.find((s) => s.id === cur) || SECTIONS[0];
  return (
    <div className="pg-in suivis">
      <div className="lbl">{sec.e} {sec.name}</div>
      <S ctx={ctx} />
    </div>
  );
}

// ---- Humeurs de l'année ----
function MoodYear({ ctx }) {
  const { db, date, go } = ctx;
  const [y, setY] = useState(date.getFullYear());
  const count = {};
  const grid = Array.from({ length: 12 }, (_, m) => Array.from({ length: 31 }, (_, d) => {
    const dt = new Date(y, m, d + 1); if (dt.getMonth() !== m) return null;
    const k = ymd(dt), mood = db.days[k]?.mood && BY_ID[db.days[k].mood];
    if (mood) count[mood.id] = (count[mood.id] || 0) + 1;
    return { k, mood };
  }));
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <>
      <div className="yr-nav">
        <button onClick={() => setY(2026)} className={y === 2026 ? 'on' : ''}>2026</button>
        <button onClick={() => setY(2027)} className={y === 2027 ? 'on' : ''}>2027</button>
      </div>
      <div className="mood-year">
        <div className="my-row head"><span />{Array.from({ length: 31 }, (_, i) => <span key={i}>{(i + 1) % 5 === 0 || i === 0 ? i + 1 : ''}</span>)}</div>
        {grid.map((row, m) => (
          <div key={m} className="my-row"><span className="mn">{MONTHS_LONG[m].slice(0, 3)}</span>
            {row.map((c, i) => (c ? <button key={i} className="my-c" title={c.mood ? `${c.k} · ${c.mood.l}` : c.k} style={c.mood ? { background: c.mood.bg } : null} onClick={() => go('day', parseYmd(c.k))}>{c.mood ? c.mood.e : ''}</button> : <span key={i} />))}
          </div>
        ))}
      </div>
      {top.length ? <div className="my-legend">{top.map(([id, n]) => <span key={id} style={{ background: BY_ID[id].bg }}>{BY_ID[id].e} {BY_ID[id].l} · {n}</span>)}</div>
        : <p className="help">Choisissez l'« Humeur du jour » sur la page Jour : chaque case de l'année prend sa couleur.</p>}
    </>
  );
}

// ---- Menus de la semaine & liste de courses ----
const splitIng = (s) => (s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
export function addToCourses(db, setDb, ings) {
  const cur = getL(db).find((l) => l.id === 'courses') || getL(db).find((l) => norm(l.name) === 'courses');
  const added = new Set(ings.map(norm).filter((t) => !(cur?.items || []).some((i) => !i.done && norm(i.text) === t))).size;
  setDb((x) => {
    const lists = getL(x).map((l) => ({ ...l, items: [...l.items] }));
    let c = lists.find((l) => l.id === 'courses') || lists.find((l) => norm(l.name) === 'courses');
    if (!c) { c = { id: 'courses', name: 'Courses', emoji: '🛒', items: [] }; lists.unshift(c); }
    ings.forEach((t) => { if (!c.items.some((i) => !i.done && norm(i.text) === norm(t))) { c.items.push({ id: uid(), text: t, done: false, from: 'menu' }); } });
    return { ...x, lists };
  });
  return added;
}
function Menus({ ctx }) {
  const { db, setDb, date, toast } = ctx;
  const [mon, setMon] = useState(mondayOf(date));
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const setDay = (k, p) => setDb((x) => ({ ...x, days: { ...x.days, [k]: { ...(x.days[k] || {}), ...p } } }));
  const fill = (ings) => { const n = addToCourses(db, setDb, ings); if (n) toast(`${n} ingrédient(s) ajouté(s) à la liste Courses 🛒`); };
  const all = days.flatMap((d) => { const g = db.days[ymd(d)]?.ing || {}; return [...splitIng(g.l), ...splitIng(g.d)]; });
  return (
    <>
      <div className="yr-nav">
        <button onClick={() => setMon(addDays(mon, -7))} aria-label="Semaine précédente"><ChevronLeft size={14} /></button>
        <b>Semaine du {mon.getDate()} {MONTHS_LONG[mon.getMonth()].toLowerCase()}</b>
        <button onClick={() => setMon(addDays(mon, 7))} aria-label="Semaine suivante"><ChevronRight size={14} /></button>
      </div>
      <div className="menus">
        {days.map((d, i) => {
          const k = ymd(d), dd = db.days[k] || {}, meals = dd.meals || {}, ing = dd.ing || {};
          return (
            <div key={k} className="mday">
              <b>{DAYS_LONG[i]} {d.getDate()}</b>
              {[['l', 'Midi'], ['d', 'Soir']].map(([s, l]) => (
                <div key={s} className="mrow">
                  <span>{l}</span>
                  <input className="hw" placeholder="Plat" value={meals[s] || ''} onChange={(e) => setDay(k, { meals: { ...meals, [s]: e.target.value } })} />
                  <input className="ing" placeholder="Ingrédients (séparés par ,)" value={ing[s] || ''} onChange={(e) => setDay(k, { ing: { ...ing, [s]: e.target.value } })} onBlur={(e) => fill(splitIng(e.target.value))} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <p className="help">Les ingrédients s'ajoutent tout seuls à la liste « Courses » (onglet Listes), sans doublons. Les plats apparaissent aussi dans « Repas » sur la page du jour.</p>
      {all.length > 0 && <button className="pri wide" onClick={() => { const n = addToCourses(db, setDb, all); toast(n ? `${n} ingrédient(s) ajouté(s)` : 'Tout est déjà dans la liste Courses'); }}>🛒 Tout remettre dans la liste Courses</button>}
    </>
  );
}

// ---- Planning ménage ----
const DEFAULT_ROOMS = [
  { id: 'cuisine', name: 'Cuisine', emoji: '🍳', tasks: ['Plan de travail', 'Évier', 'Sol', 'Frigo (trier)'] },
  { id: 'sdb', name: 'Salle de bain', emoji: '🛁', tasks: ['Lavabo & miroir', 'Douche / baignoire', 'WC', 'Serviettes'] },
  { id: 'salon', name: 'Salon', emoji: '🛋️', tasks: ['Poussière', 'Aspirateur', 'Coussins & plaids'] },
  { id: 'chambre', name: 'Chambre', emoji: '🛏️', tasks: ['Changer les draps', 'Aspirateur', 'Rangement'] },
  { id: 'linge', name: 'Linge', emoji: '🧺', tasks: ['Lessive', 'Repassage'] },
].map((r) => ({ ...r, tasks: r.tasks.map((t, i) => ({ id: r.id + i, text: t })) }));
function Chores({ ctx }) {
  const { db, setDb, date } = ctx;
  const [mon, setMon] = useState(mondayOf(date));
  const wk = ymd(mon);
  const ch = db.chores || { rooms: DEFAULT_ROOMS, done: {} };
  const rooms = ch.rooms?.length ? ch.rooms : DEFAULT_ROOMS;
  const done = (ch.done || {})[wk] || {};
  const set = (p) => setDb((x) => { const c = x.chores || { rooms: DEFAULT_ROOMS, done: {} }; return { ...x, chores: { rooms: c.rooms?.length ? c.rooms : DEFAULT_ROOMS, done: c.done || {}, ...p(c) } }; });
  const toggle = (id) => set((c) => ({ done: { ...(c.done || {}), [wk]: { ...((c.done || {})[wk] || {}), [id]: !done[id] } } }));
  const setRooms = (fn) => set((c) => ({ rooms: fn(c.rooms?.length ? c.rooms : DEFAULT_ROOMS) }));
  const total = rooms.reduce((a, r) => a + r.tasks.length, 0), nd = rooms.reduce((a, r) => a + r.tasks.filter((t) => done[t.id]).length, 0);
  return (
    <>
      <div className="yr-nav">
        <button onClick={() => setMon(addDays(mon, -7))} aria-label="Semaine précédente"><ChevronLeft size={14} /></button>
        <b>Semaine du {mon.getDate()} {MONTHS_LONG[mon.getMonth()].toLowerCase()}</b>
        <button onClick={() => setMon(addDays(mon, 7))} aria-label="Semaine suivante"><ChevronRight size={14} /></button>
        <Pct done={nd} total={total} />
      </div>
      <div className="chores">
        {rooms.map((r) => (
          <div key={r.id} className="room">
            <div className="rh"><input className="emo" value={r.emoji} aria-label="Emoji" onChange={(e) => setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, emoji: e.target.value } : x)))} />
              <input className="hw rn" value={r.name} aria-label="Pièce" onChange={(e) => setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))} />
              <Pct done={r.tasks.filter((t) => done[t.id]).length} total={r.tasks.length} />
              <button className="rm" aria-label="Supprimer la pièce" onClick={() => window.confirm(`Supprimer ${r.name} ?`) && setRooms((rs) => rs.filter((x) => x.id !== r.id))}><Trash2 size={12} /></button></div>
            {r.tasks.map((t) => (
              <div key={t.id} className={'todo' + (done[t.id] ? ' done' : '')}>
                <button className="cb" aria-label="Cocher" onClick={() => toggle(t.id)}>{done[t.id] ? '✓' : ''}</button>
                <input className="hw" value={t.text} onChange={(e) => setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, tasks: x.tasks.map((y) => (y.id === t.id ? { ...y, text: e.target.value } : y)) } : x)))} />
                <button className="rm" aria-label="Supprimer" onClick={() => setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, tasks: x.tasks.filter((y) => y.id !== t.id) } : x)))}>×</button>
              </div>
            ))}
            <button className="mini-add" onClick={() => setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, tasks: [...x.tasks, { id: uid(), text: '' }] } : x)))}>+ tâche</button>
          </div>
        ))}
        <button className="mini-add" onClick={() => setRooms((rs) => [...rs, { id: uid(), name: 'Nouvelle pièce', emoji: '🏠', tasks: [] }])}>+ pièce</button>
      </div>
      <p className="help">Les tâches reviennent chaque semaine : les cases se vident d'elles-mêmes le lundi.</p>
    </>
  );
}

// ---- Lectures & films ----
const TYPES = { livre: '📖 Livre', film: '🎬 Film', serie: '📺 Série' };
const STATUS = { envie: 'Envie', encours: 'En cours', fini: 'Terminé' };
function Stars({ n, set }) {
  return <span className="stars">{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} étoile(s)`} onClick={() => set(n === i ? 0 : i)}><Star size={15} fill={i <= n ? '#f2b84b' : 'none'} color={i <= n ? '#e0a03b' : '#c9bfc2'} /></button>)}</span>;
}
function Media({ ctx }) {
  const { db, setDb } = ctx;
  const all = db.media || [];
  const [f, setF] = useState('tout');
  const [nt, setNt] = useState(''); const [ty, setTy] = useState('livre');
  const set = (fn) => setDb((x) => ({ ...x, media: fn(x.media || []) }));
  const add = () => { if (!nt.trim()) return; set((m) => [{ id: uid(), type: ty, title: nt.trim(), by: '', status: 'envie', stars: 0 }, ...m]); setNt(''); };
  const shown = all.filter((m) => f === 'tout' || m.type === f || m.status === f);
  return (
    <>
      <div className="m-add">
        <select value={ty} onChange={(e) => setTy(e.target.value)} aria-label="Type">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="hw" placeholder="Titre…" value={nt} onChange={(e) => setNt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button className="pri" onClick={add} aria-label="Ajouter"><Plus size={14} /></button>
      </div>
      <div className="yr-nav scroll">
        {[['tout', 'Tout'], ...Object.entries(TYPES), ...Object.entries(STATUS)].map(([k, v]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{v}</button>)}
      </div>
      <div className="media">
        {!shown.length && <p className="help">Notez les livres, films et séries à découvrir, puis donnez-leur des étoiles une fois terminés.</p>}
        {shown.map((m) => {
          const up = (p) => set((arr) => arr.map((x) => (x.id === m.id ? { ...x, ...p } : x)));
          return (
            <div key={m.id} className="m-it">
              <span className="ty">{TYPES[m.type].slice(0, 2)}</span>
              <div className="mt">
                <input className="hw" value={m.title} onChange={(e) => up({ title: e.target.value })} aria-label="Titre" />
                <input className="by" placeholder={m.type === 'livre' ? 'Auteur' : 'Réalisateur, plateforme…'} value={m.by || ''} onChange={(e) => up({ by: e.target.value })} />
                <div className="mr">
                  <select value={m.status} onChange={(e) => up({ status: e.target.value })} aria-label="Statut">{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <Stars n={m.stars || 0} set={(stars) => up({ stars })} />
                </div>
              </div>
              <button className="rm" aria-label="Supprimer" onClick={() => window.confirm(`Supprimer « ${m.title} » ?`) && set((arr) => arr.filter((x) => x.id !== m.id))}><Trash2 size={13} /></button>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ---- Comptes à rebours ----
const CD_EMOJI = ['✈️', '🏖️', '🎄', '🎉', '💍', '🎂', '🏠', '🎓', '⭐'];
function Countdowns({ ctx }) {
  const { db, setDb, toast } = ctx;
  const [f, setF] = useState({ title: '', date: '', emoji: '✈️' });
  const set = (fn) => setDb((x) => ({ ...x, countdowns: fn(x.countdowns || []) }));
  const add = () => { if (!f.title.trim() || !f.date) { toast('Indiquez un nom et une date'); return; } set((c) => [...c, { id: uid(), ...f, title: f.title.trim() }]); setF({ title: '', date: '', emoji: f.emoji }); };
  const list = (db.countdowns || []).map((c) => ({ ...c, n: daysUntil(parseYmd(c.date)) })).sort((a, b) => (a.n < 0) - (b.n < 0) || a.n - b.n);
  return (
    <>
      <div className="cd-form">
        <div className="emos">{CD_EMOJI.map((e) => <button key={e} className={f.emoji === e ? 'on' : ''} onClick={() => setF({ ...f, emoji: e })}>{e}</button>)}</div>
        <input className="hw" placeholder="Vacances, mariage, concert…" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Date" />
        <button className="pri" onClick={add}><Plus size={14} /> Ajouter</button>
      </div>
      <div className="cd-list">
        {list.map((c) => (
          <div key={c.id} className={'cd' + (c.n < 0 ? ' past' : '')}>
            <span className="e">{c.emoji}</span>
            <div><b>{c.title}</b><span>{parseYmd(c.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
            <span className="n">{c.n > 0 ? <><b>{c.n}</b> jour{c.n > 1 ? 's' : ''}</> : c.n === 0 ? "Aujourd'hui !" : 'Passé'}</span>
            <button className="rm" aria-label="Supprimer" onClick={() => set((arr) => arr.filter((x) => x.id !== c.id))}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <p className="help">Les deux prochains comptes à rebours s'affichent aussi en haut de la page du jour.</p>
    </>
  );
}

// ---- Anniversaires ----
function Birthdays({ ctx }) {
  const { db, setDb, toast } = ctx;
  const [f, setF] = useState({ name: '', date: '' });
  const set = (fn) => setDb((x) => ({ ...x, birthdays: fn(x.birthdays || []) }));
  const add = () => {
    if (!f.name.trim() || !f.date) { toast('Indiquez un prénom et une date'); return; }
    const [y, m, d] = f.date.split('-');
    set((b) => [...b, { id: uid(), name: f.name.trim(), md: `${m}-${d}`, ...(+y > 1900 && +y < new Date().getFullYear() ? { year: +y } : {}) }]);
    setF({ name: '', date: '' });
  };
  const list = (db.birthdays || []).map((b) => ({ ...b, nx: nextBday(b.md) })).sort((a, b) => a.nx - b.nx);
  return (
    <>
      <div className="cd-form">
        <input className="hw" placeholder="Prénom" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Date de naissance" />
        <button className="pri" onClick={add}><Plus size={14} /> Ajouter</button>
      </div>
      <p className="help">Mettez l'année de naissance si vous la connaissez (l'âge s'affichera), sinon n'importe quelle année. L'anniversaire revient chaque année sur la page du jour et dans le mois.</p>
      <div className="cd-list">
        {list.map((b) => {
          const n = daysUntil(b.nx);
          return (
            <div key={b.id} className="cd">
              <span className="e">🎂</span>
              <div><b>{b.name}</b><span>{b.nx.getDate()} {MONTHS_LONG[b.nx.getMonth()].toLowerCase()}{b.year ? ` · ${b.nx.getFullYear() - b.year} ans` : ''}</span></div>
              <span className="n">{n ? <><b>{n}</b> j</> : "Aujourd'hui !"}</span>
              <button className="rm" aria-label="Supprimer" onClick={() => set((arr) => arr.filter((x) => x.id !== b.id))}><Trash2 size={13} /></button>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ---- Adresses & Wi-Fi, chiffrés avec un code ----
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function deriveKey(code, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, salt, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data))));
  return { v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}
async function open(key, vault) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
function Vault({ ctx }) {
  const { db, setDb, toast } = ctx;
  const [code, setCode] = useState(''); const [code2, setCode2] = useState('');
  const [st, setSt] = useState(null); // { key, salt, data }
  const [show, setShow] = useState({});
  const [tab, setTab] = useState('wifi');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!crypto?.subtle) return <p className="help">Ce navigateur ne permet pas le chiffrement : ouvrez l'agenda depuis l'appli installée (https).</p>;
  const create = async () => {
    if (code.length < 4) { toast('Choisissez un code d\'au moins 4 caractères'); return; }
    if (code !== code2) { toast('Les deux codes ne sont pas identiques'); return; }
    const salt = crypto.getRandomValues(new Uint8Array(16)); const key = await deriveKey(code, salt);
    const data = { wifi: [], contacts: [] };
    const v = await seal(key, salt, data); setDb((x) => ({ ...x, vault: v })); setSt({ key, salt, data }); setCode(''); setCode2('');
  };
  const unlock = async () => {
    try { const salt = unb64(db.vault.salt); const key = await deriveKey(code, salt); const data = await open(key, db.vault); setSt({ key, salt, data }); setCode(''); }
    catch { toast('Code incorrect'); setCode(''); }
  };
  const save = (data) => {
    setSt((s) => ({ ...s, data }));
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => { const v = await seal(st.key, st.salt, data); setDb((x) => ({ ...x, vault: v })); }, 500);
  };
  if (!db.vault) return (
    <div className="vault-lock">
      <Lock size={28} />
      <p>Choisissez un code pour protéger vos adresses et codes Wi-Fi. Ils seront <b>chiffrés</b> avec ce code : illisibles sans lui, même dans la sauvegarde Google Drive ou un fichier exporté.</p>
      <input type="password" inputMode="numeric" placeholder="Code (4 caractères ou plus)" value={code} onChange={(e) => setCode(e.target.value)} />
      <input type="password" inputMode="numeric" placeholder="Confirmer le code" value={code2} onChange={(e) => setCode2(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
      <button className="pri" onClick={create}>Créer mon carnet protégé</button>
      <p className="help">Conseil : utilisez le même code que le verrou de l'agenda. Notez-le bien : sans lui, ces données ne peuvent pas être récupérées.</p>
    </div>
  );
  if (!st) return (
    <div className="vault-lock">
      <Lock size={28} />
      <p>Carnet protégé. Entrez votre code pour l'ouvrir.</p>
      <input type="password" inputMode="numeric" autoFocus placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && unlock()} />
      <button className="pri" onClick={unlock}>Ouvrir</button>
    </div>
  );
  const d = st.data;
  const upd = (k, id, p) => save({ ...d, [k]: d[k].map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const del = (k, id) => window.confirm('Supprimer cette fiche ?') && save({ ...d, [k]: d[k].filter((x) => x.id !== id) });
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copié ✓'); } catch { toast('Copie impossible'); } };
  return (
    <>
      <div className="yr-nav">
        <button className={tab === 'wifi' ? 'on' : ''} onClick={() => setTab('wifi')}>📶 Wi-Fi</button>
        <button className={tab === 'contacts' ? 'on' : ''} onClick={() => setTab('contacts')}>📇 Adresses</button>
        <button onClick={() => setSt(null)}><Lock size={13} /> Verrouiller</button>
      </div>
      {tab === 'wifi' && (
        <div className="vault-list">
          {d.wifi.map((w) => (
            <div key={w.id} className="v-card">
              <input className="hw" placeholder="Lieu (maison, mamie…)" value={w.place || ''} onChange={(e) => upd('wifi', w.id, { place: e.target.value })} />
              <label>Réseau <input value={w.ssid || ''} onChange={(e) => upd('wifi', w.id, { ssid: e.target.value })} /></label>
              <label>Mot de passe <input type={show[w.id] ? 'text' : 'password'} value={w.pass || ''} onChange={(e) => upd('wifi', w.id, { pass: e.target.value })} />
                <button aria-label="Afficher" onClick={() => setShow({ ...show, [w.id]: !show[w.id] })}>{show[w.id] ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                <button aria-label="Copier" onClick={() => copy(w.pass || '')}><Copy size={14} /></button></label>
              <button className="rm" aria-label="Supprimer" onClick={() => del('wifi', w.id)}><Trash2 size={13} /></button>
            </div>
          ))}
          <button className="mini-add" onClick={() => save({ ...d, wifi: [...d.wifi, { id: uid() }] })}>+ réseau Wi-Fi</button>
        </div>
      )}
      {tab === 'contacts' && (
        <div className="vault-list">
          {d.contacts.map((c) => (
            <div key={c.id} className="v-card">
              <input className="hw" placeholder="Nom" value={c.name || ''} onChange={(e) => upd('contacts', c.id, { name: e.target.value })} />
              <label>Téléphone <input type="tel" value={c.tel || ''} onChange={(e) => upd('contacts', c.id, { tel: e.target.value })} />{c.tel && <a href={`tel:${c.tel}`} aria-label="Appeler">📞</a>}</label>
              <label>E-mail <input type="email" value={c.mail || ''} onChange={(e) => upd('contacts', c.id, { mail: e.target.value })} /></label>
              <label>Adresse <textarea rows={2} value={c.addr || ''} onChange={(e) => upd('contacts', c.id, { addr: e.target.value })} /></label>
              <label>Codes, notes <input value={c.note || ''} placeholder="digicode, étage…" onChange={(e) => upd('contacts', c.id, { note: e.target.value })} /></label>
              <button className="rm" aria-label="Supprimer" onClick={() => del('contacts', c.id)}><Trash2 size={13} /></button>
            </div>
          ))}
          <button className="mini-add" onClick={() => save({ ...d, contacts: [...d.contacts, { id: uid() }] })}>+ contact</button>
        </div>
      )}
    </>
  );
}

function RetroS({ ctx }) { return <Retro ctx={ctx} monthTotals={yearMoney} weightStats={weightStats} />; }
