import React, { useEffect, useRef, useState } from 'react';
import { X, Plus, Trash2, Play, Pause, Square, SkipForward, Bookmark, ChevronDown, ChevronUp } from 'lucide-react';
import { MONTHS_LONG, DAYS_SHORT, DAYS_LONG, TABS, YEARS } from './data.js';
import { uid, ymd, pad, parseYmd } from './ics.js';
import { BY_ID } from './items.jsx';
import { RRULES, rruleLabel, UNITS, rrParts, buildRrule, isPreset } from './recur.js';

const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const eur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const num = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ---------------- CITATION / AFFIRMATION DU JOUR ----------------
export const QUOTES = [
  'Je mérite la douceur que je donne aux autres.', 'Un petit pas chaque jour, c\'est déjà avancer.', 'Je choisis la paix plutôt que la perfection.',
  'Aujourd\'hui, je fais de mon mieux, et c\'est suffisant.', 'Ce que je cultive grandit.', 'Je respire, je ralentis, je savoure.',
  'J\'ai le droit de dire non pour dire oui à moi.', 'Les belles choses prennent du temps.', 'Je suis fière du chemin parcouru.',
  'Mon calme est ma force.', 'Je crée la vie qui me ressemble.', 'Chaque matin est une page blanche.',
  'Je m\'autorise à briller.', 'La gratitude transforme ce que j\'ai en assez.', 'Je fais confiance au timing de ma vie.',
  'Prendre soin de moi n\'est pas un luxe.', 'Je célèbre mes petites victoires.', 'Je suis capable de grandes choses.',
  'Le bonheur se cache dans les détails.', 'Je laisse partir ce que je ne contrôle pas.', 'Ma valeur ne dépend pas de ma productivité.',
  'Je suis exactement là où je dois être.', 'Aujourd\'hui, je choisis la joie.', 'Je transforme mes rêves en plans.',
  'La constance bat l\'intensité.', 'Je m\'entoure de ce qui m\'élève.', 'Ralentir, c\'est aussi avancer.',
  'J\'ose, j\'apprends, je grandis.', 'Je mérite de me reposer.', 'Mon énergie est précieuse : je la protège.',
  'Je suis la meilleure version d\'aujourd\'hui.', 'Fais-le avec amour ou ne le fais pas.', 'Une chose à la fois.',
  'Je m\'écoute et je me respecte.', 'Tout ce dont j\'ai besoin est déjà en moi.', 'Je sème aujourd\'hui ce que je récolterai demain.',
  'Le progrès, pas la perfection.', 'Je rayonne de l\'intérieur.', 'Ma vie est pleine de possibilités.',
  'Je choisis de voir le beau.', 'Je suis douce avec moi-même.', 'Les difficultés me rendent plus forte.',
  'Je mérite l\'abondance.', 'Je prends ma place.', 'Mon sourire change ma journée.',
  'Je suis reconnaissante pour ce corps qui me porte.', 'Ce jour est un cadeau.', 'J\'accueille le changement avec confiance.',
  'Je suis assez.', 'Mes rêves sont valables.', 'Petit à petit, l\'oiseau fait son nid.',
  'Je garde ce qui me fait du bien.', 'Je suis l\'autrice de mon histoire.', 'Chaque effort compte.',
  'Je m\'offre du temps rien qu\'à moi.', 'Je suis en paix avec mon rythme.', 'J\'avance avec le cœur léger.',
  'Je crois en moi.', 'Je cultive la patience et la bienveillance.', 'Demain est une nouvelle chance, aujourd\'hui aussi.',
];
export const quoteOf = (date) => {
  const start = new Date(date.getFullYear(), 0, 1), n = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 864e5);
  return QUOTES[(n + date.getFullYear() * 7) % QUOTES.length];
};
export function QuoteOfDay({ ctx }) {
  if (ctx.db.settings.quote === false || subsOn(ctx.db, ymd(ctx.date)).length) return null;
  return <div className="qotd">« {quoteOf(ctx.date)} »</div>;
}

// ---------------- TÂCHES RÉCURRENTES ----------------
export const FREQS = { jour: 'Tous les jours', ouvres: 'Du lundi au vendredi', semaine: 'Chaque semaine', mois: 'Chaque mois' };
export function recurOn(db, k) {
  const d = parseYmd(k), dow = (d.getDay() + 6) % 7;
  return (db.recur || []).filter((r) => {
    if (k < r.start || (r.end && k >= r.end)) return false;
    if (r.freq === 'jour') return true;
    if (r.freq === 'ouvres') return dow < 5;
    const s = parseYmd(r.start);
    if (r.freq === 'semaine') return (s.getDay() + 6) % 7 === dow;
    if (r.freq === 'mois') { const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return d.getDate() === Math.min(s.getDate(), last); }
    return false;
  });
}
export const recurLabel = (r) => (r.freq === 'semaine' ? `Chaque ${DAYS_LONG[(parseYmd(r.start).getDay() + 6) % 7].toLowerCase()}` : r.freq === 'mois' ? `Le ${parseYmd(r.start).getDate()} de chaque mois` : FREQS[r.freq]);
// toutes les tâches d'un jour (normales + récurrentes), pour les pourcentages
export function dayTasks(db, k) {
  const d = db.days[k] || {};
  return [...(d.todos || []), ...recurOn(db, k).map((r) => ({ id: 'r:' + r.id, text: r.text, done: !!(d.recDone || {})[r.id], rec: r }))];
}

// ---------------- REPORT DES TÂCHES ----------------
// Report automatique : les tâches non cochées des jours précédents (30 jours max) s'affichent sur les jours suivants,
// jusqu'à aujourd'hui. Rien n'est copié : la tâche reste dans son jour d'origine (pas de doublon entre appareils).
export function carriedTodos(db, k) {
  if (db.settings.carryOver === false) return [];
  const today = ymd(new Date()); if (k > today) return [];
  const min = ymd(addDays(parseYmd(k), -30)), out = [];
  for (const [d, day] of Object.entries(db.days || {})) {
    if (d >= k || d < min) continue;
    for (const t of day.todos || []) if (!t.done && !t.noCarry && (t.text || '').trim()) out.push({ ...t, origin: d });
  }
  return out.sort((a, b) => (a.origin < b.origin ? -1 : a.origin > b.origin ? 1 : 0));
}
export const patchTodo = (setDb, d, id, p) => setDb((x) => ({ ...x, days: { ...x.days, [d]: { ...(x.days[d] || {}), todos: (x.days[d]?.todos || []).map((t) => (t.id === id ? { ...t, ...p } : t)) } } }));
const JC = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export const originLabel = (d) => { const x = parseYmd(d); return `${JC[x.getDay()]} ${x.getDate()}`; };

export function moveTodos(setDb, k, ids, toast) {
  const nk = ymd(addDays(parseYmd(k), 1));
  setDb((x) => {
    const src = x.days[k] || {}, dst = x.days[nk] || {};
    const moving = (src.todos || []).filter((t) => ids.includes(t.id));
    if (!moving.length) return x;
    return { ...x, days: { ...x.days, [k]: { ...src, todos: (src.todos || []).filter((t) => !ids.includes(t.id)) }, [nk]: { ...dst, todos: [...(dst.todos || []), ...moving.map((t) => ({ ...t, from: t.from || k }))] } } };
  });
  toast(ids.length > 1 ? `${ids.length} tâches reportées à demain ✓` : 'Tâche reportée à demain ✓');
}

// ---------------- BLOC « CETTE SEMAINE » ----------------
export function WeekStrip({ ctx, eventsOn, extraEvents }) {
  const { db, date, go, setS } = ctx;
  const open = !!db.settings.weekStripOpen;
  const mon = mondayOf(date), today = ymd(new Date()), cur = ymd(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)).map((d) => {
    const k = ymd(d), evs = eventsOn([...shownEvents(db), ...extraEvents(db, k)], k), tasks = dayTasks(db, k);
    return { d, k, evs, left: tasks.filter((t) => !t.done).length };
  });
  return (
    <div className={'wstrip' + (open ? ' open' : '')}>
      <div className="ws-row">
        {days.map(({ d, k, evs, left }, i) => (
          <button key={k} className={'ws-d' + (k === cur ? ' cur' : '') + (k === today ? ' today' : '')} onClick={() => go('day', d)} title={`${evs.length} rendez-vous · ${left} tâche(s) à faire`}>
            <i>{DAYS_SHORT[i]}</i><b>{d.getDate()}</b>
            <span className="dots">{evs.slice(0, 3).map((e) => <s key={e.id} />)}{left ? <u /> : null}</span>
          </button>
        ))}
        <button className="ws-x" onClick={() => setS({ weekStripOpen: !open })} aria-label={open ? 'Réduire' : 'Voir le détail'}>{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
      </div>
      {open && (
        <div className="ws-list">
          {days.filter((x) => x.evs.length || x.left).map(({ d, k, evs, left }) => (
            <button key={k} onClick={() => go('day', d)}><b>{DAYS_LONG[(d.getDay() + 6) % 7].slice(0, 3)} {d.getDate()}</b>
              <span>{evs.map((e) => (e.allDay ? '' : `${pad(new Date(e.start).getHours())}h${pad(new Date(e.start).getMinutes())} `) + e.title).join(' · ')}{left ? `${evs.length ? ' · ' : ''}${left} tâche(s)` : ''}</span></button>
          ))}
          {!days.some((x) => x.evs.length || x.left) && <p className="help">Rien de prévu cette semaine pour l'instant.</p>}
        </div>
      )}
    </div>
  );
}

// ---------------- ABONNEMENTS ----------------
export const subsOf = (db) => db.budget?.subs || [];
export function subActive(s, mk) {
  if (s.start && mk < s.start) return false;
  if (s.end && mk > s.end) return false;
  return s.freq !== 'an' || +mk.slice(5, 7) === (s.month || 1);
}
export function subsOn(db, k) {
  const mk = k.slice(0, 7), dd = +k.slice(8, 10), last = new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate();
  return subsOf(db).filter((s) => subActive(s, mk) && Math.min(s.day || 1, last) === dd);
}
export function SubChips({ db, date }) {
  const subs = subsOn(db, ymd(date));
  if (!subs.length) return null;
  return <div className="sub-line">{subs.map((s) => `💳 ${s.name} ${eur(s.amount)}`).join(' · ')} prélevé</div>;
}
export function Subs({ ctx }) {
  const { db, setDb, toast } = ctx;
  const subs = subsOf(db);
  const now = new Date();
  const [f, setF] = useState({ name: '', amount: '', freq: 'mois', day: now.getDate(), month: now.getMonth() + 1 });
  const setSubs = (fn) => setDb((x) => ({ ...x, budget: { ...(x.budget || {}), subs: fn(x.budget?.subs || []) } }));
  const add = () => {
    const amount = num(f.amount); if (!f.name.trim() || !amount) { toast('Nom et montant, s\'il vous plaît'); return; }
    const mk = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    setSubs((l) => [...l, { id: uid(), name: f.name.trim(), amount, freq: f.freq, day: Math.max(1, Math.min(31, +f.day || 1)), month: +f.month || 1, start: mk < '2026-01' ? '2026-01' : mk }]);
    setF({ ...f, name: '', amount: '' }); toast('Abonnement ajouté : il apparaît dans le Budget et le jour du prélèvement ✓');
  };
  const monthly = subs.filter((s) => !s.end).reduce((a, s) => a + (s.freq === 'an' ? s.amount / 12 : s.amount), 0);
  return (
    <>
      <div className="evform b-form">
        <input className="hw" placeholder="Netflix, salle de sport, box…" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Nom de l'abonnement" />
        <input className="amt" inputMode="decimal" placeholder="Montant €" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} aria-label="Montant" />
        <div className="seg">
          <button className={f.freq === 'mois' ? 'on' : ''} onClick={() => setF({ ...f, freq: 'mois' })}>Mensuel</button>
          <button className={f.freq === 'an' ? 'on' : ''} onClick={() => setF({ ...f, freq: 'an' })}>Annuel</button>
        </div>
        <label className="ck">Prélevé le <input type="number" min="1" max="31" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} style={{ width: 52 }} aria-label="Jour du prélèvement" /></label>
        {f.freq === 'an' && <select value={f.month} onChange={(e) => setF({ ...f, month: +e.target.value })} aria-label="Mois">{MONTHS_LONG.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>}
        <button className="pri" onClick={add}><Plus size={14} /> Ajouter</button>
      </div>
      <div className="sub-total">Total : <b>{eur(monthly)}</b> / mois · <b>{eur(monthly * 12)}</b> / an</div>
      <div className="evlist">
        {!subs.length && <p className="help">Ajoutez vos abonnements : ils sont comptés chaque mois dans le Budget (catégorie Abonnements) et un rappel 💳 s'affiche sur la page du jour du prélèvement.</p>}
        {subs.map((s) => (
          <div key={s.id} className={'evi' + (s.end ? ' off' : '')}>
            <div className="d"><b>{s.day}</b><span>{s.freq === 'an' ? MONTHS_LONG[(s.month || 1) - 1].slice(0, 4) : 'mois'}</span></div>
            <div className="t"><b>📱 {s.name}</b><span>{s.freq === 'an' ? 'Annuel' : 'Mensuel'}{s.end ? ` · arrêté (${s.end})` : ''}</span></div>
            <b className="neg">−{eur(s.amount)}</b>
            <button className="ib" aria-label="Arrêter ou supprimer" onClick={() => {
              const mk = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
              if (s.end || (s.start || '') >= mk) { if (window.confirm(`Supprimer ${s.name} ?`)) setSubs((l) => l.filter((y) => y.id !== s.id)); return; }
              if (window.confirm(`Résilié ? ${s.name} ne sera plus compté à partir du mois prochain (les mois passés restent dans le budget).`)) setSubs((l) => l.map((y) => (y.id === s.id ? { ...y, end: mk } : y)));
            }}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </>
  );
}

// ---------------- IDÉES CADEAUX & LISTES D'ENVIES ----------------
export function Gifts({ ctx }) {
  const { db, setDb } = ctx;
  const people = db.gifts?.length ? db.gifts : [{ id: 'moi', name: 'Mes envies 💝', ideas: [] }];
  const [cur, setCur] = useState(people[0].id);
  const [nn, setNn] = useState(''), [ni, setNi] = useState(''), [np, setNp] = useState('');
  const p = people.find((x) => x.id === cur) || people[0];
  const save = (fn) => setDb((x) => ({ ...x, gifts: fn(x.gifts?.length ? x.gifts : people) }));
  const bdayNames = (db.birthdays || []).map((b) => b.name).filter((n) => !people.some((x) => norm(x.name) === norm(n)));
  const addPerson = (name) => { if (!name.trim()) return; const id = uid(); save((l) => [...l, { id, name: name.trim(), ideas: [] }]); setCur(id); setNn(''); };
  const addIdea = () => { if (!ni.trim()) return; save((l) => l.map((x) => (x.id === p.id ? { ...x, ideas: [...x.ideas, { id: uid(), text: ni.trim(), price: num(np) || 0, done: false }] } : x))); setNi(''); setNp(''); };
  const patch = (iid, q) => save((l) => l.map((x) => (x.id === p.id ? { ...x, ideas: x.ideas.map((i) => (i.id === iid ? { ...i, ...q } : i)) } : x)));
  const bd = (db.birthdays || []).find((b) => norm(b.name) === norm(p.name));
  const budget = p.ideas.filter((i) => !i.done).reduce((a, i) => a + (i.price || 0), 0);
  return (
    <>
      <div className="gift-people scroll">
        {people.map((x) => <button key={x.id} className={x.id === p.id ? 'on' : ''} onClick={() => setCur(x.id)}>{x.name}{x.ideas.length ? ` · ${x.ideas.length}` : ''}</button>)}
      </div>
      <div className="add-row">
        <input className="hw" placeholder="Ajouter une personne…" value={nn} onChange={(e) => setNn(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addPerson(nn)} />
        <button onClick={() => addPerson(nn)} aria-label="Ajouter la personne"><Plus size={14} /></button>
      </div>
      {bdayNames.length > 0 && <div className="chips">{bdayNames.slice(0, 8).map((n) => <button key={n} onClick={() => addPerson(n)}>🎂 {n}</button>)}</div>}
      <div className="lbl">{p.name}{bd ? ` · anniversaire le ${+bd.md.slice(3, 5)} ${MONTHS_LONG[+bd.md.slice(0, 2) - 1]}` : ''}</div>
      <div className="todos">
        {p.ideas.map((i) => (
          <div key={i.id} className={'todo' + (i.done ? ' done' : '')}>
            <button className="cb" aria-label="Offert" title="Offert / reçu" onClick={() => patch(i.id, { done: !i.done })}>{i.done ? '🎁' : ''}</button>
            <input className="hw" value={i.text} onChange={(e) => patch(i.id, { text: e.target.value })} />
            <input className="gift-price" inputMode="decimal" value={i.price || ''} placeholder="€" onChange={(e) => patch(i.id, { price: num(e.target.value) })} aria-label="Prix" />
            <button className="rm" aria-label="Supprimer" onClick={() => save((l) => l.map((x) => (x.id === p.id ? { ...x, ideas: x.ideas.filter((y) => y.id !== i.id) } : x)))}><X size={12} /></button>
          </div>
        ))}
        <div className="todo add">
          <button className="cb" onClick={addIdea} aria-label="Ajouter"><Plus size={12} /></button>
          <input className="hw" value={ni} placeholder="Nouvelle idée cadeau…" onChange={(e) => setNi(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addIdea()} />
          <input className="gift-price" inputMode="decimal" value={np} placeholder="€" onChange={(e) => setNp(e.target.value)} aria-label="Prix" />
        </div>
      </div>
      {budget > 0 && <p className="help">Idées restantes : environ {eur(budget)}.</p>}
      {p.id !== 'moi' && <button className="lnk danger" onClick={() => { if (window.confirm(`Supprimer ${p.name} et ses idées ?`)) { save((l) => l.filter((x) => x.id !== p.id)); setCur(people[0].id); } }}>Supprimer {p.name}</button>}
    </>
  );
}

// ---------------- JOURNAL PHOTO ----------------
export function dailyPhotos(db) {
  const out = [];
  for (const [key, items] of Object.entries(db.placed || {})) {
    if (!key.startsWith('day:')) continue;
    for (const it of items) if (it.daily && it.src) out.push({ k: key.split(':')[1], it });
  }
  return out.sort((a, b) => b.k.localeCompare(a.k));
}
export function PhotoJournal({ ctx }) {
  const { db, go } = ctx;
  const ph = dailyPhotos(db);
  const byMonth = {};
  ph.forEach((p) => { (byMonth[p.k.slice(0, 7)] = byMonth[p.k.slice(0, 7)] || []).push(p); });
  return (
    <>
      {!ph.length && <p className="help">Sur la page Jour, touchez « 📷 Photo du jour » (à côté de « Bilan du soir ») : la photo est collée en polaroïd et elle arrive ici, jour après jour.</p>}
      {Object.entries(byMonth).map(([mk, list]) => (
        <div key={mk}>
          <div className="lbl">{MONTHS_LONG[+mk.slice(5) - 1]} {mk.slice(0, 4)} · {list.length}</div>
          <div className="pj-grid">
            {list.map(({ k, it }) => (
              <button key={it.id} className="pj" onClick={() => go('day', parseYmd(k))} title={it.caption || k}>
                <img src={it.src} alt={it.caption || 'Photo du jour'} /><span>{+k.slice(8)} {it.caption ? '· ' + it.caption : ''}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

// ---------------- RÉTROSPECTIVE DE L'ANNÉE ----------------
export function Retro({ ctx, monthTotals, weightStats }) {
  const { db, date, go } = ctx;
  const [y, setY] = useState(date.getFullYear());
  const yk = String(y);
  const days = Object.entries(db.days || {}).filter(([k]) => k.startsWith(yk));
  const moods = {}; let tDone = 0, tAll = 0, grat = [], water = 0, pomos = 0;
  for (const [k, d] of days) {
    if (d.mood && BY_ID[d.mood]) moods[d.mood] = (moods[d.mood] || 0) + 1;
    const ts = dayTasks(db, k); tAll += ts.length; tDone += ts.filter((t) => t.done).length;
    (d.grat || []).forEach((g) => g && grat.push({ k, g }));
    water += d.water || 0;
    (d.todos || []).forEach((t) => { pomos += t.pomos || 0; });
  }
  const topMoods = Object.entries(moods).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const stars = Array.from({ length: 12 }, (_, m) => ({ m, s: (db.monthNotes || {})[`${y}-${m + 1}`]?.stars || 0 })).filter((x) => x.s);
  const best = stars.filter((x) => x.s === Math.max(...stars.map((z) => z.s)));
  const media = (db.media || []).filter((m) => m.status === 'fini' && (m.end || m.date || '').startsWith(yk));
  const mediaAll = (db.media || []).filter((m) => m.status === 'fini');
  const money = monthTotals(db, y);
  const w = db.weight?.log?.length ? weightStats(db.weight) : null;
  const wy = (db.weight?.log || []).filter((l) => l.date.startsWith(yk)).sort((a, b) => a.date.localeCompare(b.date));
  const photos = dailyPhotos(db).filter((p) => p.k.startsWith(yk)).length;
  const evs = (db.events || []).filter((e) => String(e.start).startsWith(yk) && !String(e.id).startsWith('ferie-')).length;
  const pick = grat.length ? [grat[0], grat[Math.floor(grat.length / 2)], grat[grat.length - 1]].filter((v, i, a) => a.indexOf(v) === i) : [];
  const Card = ({ e, n, l }) => <div className="rt-card"><span>{e}</span><b>{n}</b><i>{l}</i></div>;
  return (
    <>
      <div className="yr-nav">{YEARS.map((yy) => <button key={yy} className={y === yy ? 'on' : ''} onClick={() => setY(yy)}>{yy}</button>)}</div>
      <div className="rt-grid">
        <Card e="✅" n={`${tDone}/${tAll}`} l="tâches faites" />
        <Card e="📅" n={evs} l="rendez-vous" />
        <Card e="🌸" n={grat.length} l="gratitudes" />
        <Card e="💧" n={water} l="verres d'eau" />
        <Card e="📷" n={photos} l="photos du jour" />
        <Card e="⏱" n={pomos} l="pomodoros" />
        <Card e="📚" n={media.length || mediaAll.length} l={media.length ? 'livres & films finis' : 'livres & films finis (total)'} />
        <Card e="💶" n={eur(money.inc - money.out)} l="épargné (revenus − dépenses)" />
      </div>
      {topMoods.length > 0 && <>
        <div className="lbl">Mes humeurs de l'année</div>
        <div className="my-legend">{topMoods.map(([id, n]) => <span key={id} style={{ background: BY_ID[id].bg }}>{BY_ID[id].e} {BY_ID[id].l} · {n} j</span>)}</div>
      </>}
      {best.length > 0 && <p className="rt-line">⭐ Mois le{best.length > 1 ? 's' : ''} mieux noté{best.length > 1 ? 's' : ''} : <b>{best.map((b) => MONTHS_LONG[b.m]).join(', ')}</b> ({best[0].s}/5)</p>}
      {wy.length > 1 && <p className="rt-line">⚖️ Poids : {wy[0].kg} kg → {wy[wy.length - 1].kg} kg ({(wy[wy.length - 1].kg - wy[0].kg > 0 ? '+' : '') + (wy[wy.length - 1].kg - wy[0].kg).toFixed(1)} kg){w && w.goal ? ` · objectif ${w.goal} kg` : ''}</p>}
      {money.out > 0 && <p className="rt-line">💸 Dépenses : <b>{eur(money.out)}</b> · revenus : <b>{eur(money.inc)}</b>{money.topCat ? ` · 1er poste : ${money.topCat}` : ''}</p>}
      {pick.length > 0 && <>
        <div className="lbl">Quelques gratitudes</div>
        {pick.map((p) => <button key={p.k + p.g} className="rt-grat" onClick={() => go('day', parseYmd(p.k))}>🌸 « {p.g} » <i>{+p.k.slice(8)} {MONTHS_LONG[+p.k.slice(5, 7) - 1].toLowerCase()}</i></button>)}
      </>}
      {!days.length && <p className="help">L'année {y} est encore vierge : la rétrospective se remplit toute seule au fil des jours (humeurs, tâches, gratitudes, budget, lectures…).</p>}
    </>
  );
}

// ---------------- POMODORO ----------------
const PKEY = 'agenda-digital-pomo';
const readP = () => { try { return JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch { return null; } };
const writeP = (p) => { try { if (p) localStorage.setItem(PKEY, JSON.stringify(p)); else localStorage.removeItem(PKEY); } catch { /* */ } };
const WORK = 25 * 60e3, BREAK = 5 * 60e3;
function beep() {
  try {
    const A = window.AudioContext || window.webkitAudioContext; const a = new A();
    [0, 0.35, 0.7].forEach((t) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.0001, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, a.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.3); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.32); });
    setTimeout(() => a.close(), 1500);
  } catch { /* */ }
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch { /* */ }
}
function notify(t) { try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Pomodoro', { body: t, tag: 'pomo' }); } catch { /* */ } }
export function usePomodoro() {
  const [p, setP] = useState(readP);
  const set = (v) => { writeP(v); setP(v); };
  const start = (k, t) => {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    set({ k, id: t.id, text: t.text, phase: 'work', end: Date.now() + WORK, left: null, count: 0 });
  };
  return [p, set, start];
}
export function Pomodoro({ p, set, setDb, toast }) {
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  const remain = p.left != null ? p.left : Math.max(0, p.end - Date.now());
  useEffect(() => {
    if (p.left != null || remain > 0) return;
    beep();
    if (p.phase === 'work') {
      setDb((x) => { const d = x.days[p.k]; if (!d?.todos?.some((t) => t.id === p.id)) return x; return { ...x, days: { ...x.days, [p.k]: { ...d, todos: d.todos.map((t) => (t.id === p.id ? { ...t, pomos: (t.pomos || 0) + 1 } : t)) } } }; });
      notify(`Bravo ! Pause de 5 minutes (${p.text})`); toast('🍅 Pomodoro terminé : pause de 5 min');
      set({ ...p, phase: 'pause', end: Date.now() + BREAK, count: p.count + 1 });
    } else { notify('La pause est finie, on s\'y remet ?'); toast('Pause terminée'); set({ ...p, phase: 'work', end: Date.now() + WORK, left: WORK }); }
  });
  const mm = Math.floor(remain / 60e3), ss = Math.floor((remain % 60e3) / 1000);
  const pct = 1 - remain / (p.phase === 'work' ? WORK : BREAK);
  return (
    <div className={'pomo ' + p.phase} onPointerDown={(e) => e.stopPropagation()}>
      <div className="pm-ring" style={{ '--p': pct }}><b>{pad(mm)}:{pad(ss)}</b></div>
      <div className="pm-t"><i>{p.phase === 'work' ? '🍅 Concentration' : '☕ Pause'}{p.count ? ` · ${p.count} fait${p.count > 1 ? 's' : ''}` : ''}</i><span>{p.text}</span></div>
      {p.left != null
        ? <button onClick={() => set({ ...p, end: Date.now() + p.left, left: null })} aria-label="Reprendre"><Play size={15} /></button>
        : <button onClick={() => set({ ...p, left: remain })} aria-label="Pause"><Pause size={15} /></button>}
      <button onClick={() => set({ ...p, left: null, end: Date.now() })} aria-label="Passer"><SkipForward size={15} /></button>
      <button onClick={() => set(null)} aria-label="Arrêter"><Square size={14} /></button>
    </div>
  );
}

// ---------------- PAGES DE GARDE MENSUELLES ----------------
const MC = [
  { e: ['❄️', '⛄', '✨', '🧣', '☕'], q: 'Une nouvelle année, mille nouvelles pages à écrire.', bg: ['#dfe8f6', '#f4f0fb'] },
  { e: ['💗', '🌷', '💌', '🍫', '✨'], q: 'Aime-toi d\'abord, le reste suivra.', bg: ['#fbdde4', '#fff1f3'] },
  { e: ['🌱', '🌼', '🐣', '☔', '🌿'], q: 'Tout ce qui fleurit a d\'abord été patient.', bg: ['#e2f1dc', '#fbf8e7'] },
  { e: ['🌸', '🌷', '🐝', '🦋', '🍃'], q: 'Laisse fleurir ce qui est prêt à éclore.', bg: ['#fde3ec', '#eef7ea'] },
  { e: ['🌺', '🍓', '🌞', '🌼', '🦋'], q: 'Fais de ce mois un bouquet de jolis moments.', bg: ['#ffe7d6', '#fff8e1'] },
  { e: ['☀️', '🍉', '🌻', '🕶️', '🍋'], q: 'Garde ton visage tourné vers le soleil.', bg: ['#fff2c4', '#ffe4d2'] },
  { e: ['🌊', '🐚', '🏖️', '🍦', '⛱️'], q: 'Ralentis : l\'été se savoure.', bg: ['#d4eef3', '#fff6dd'] },
  { e: ['🌴', '🍹', '🌅', '🐠', '☀️'], q: 'Repose-toi, tu reviendras plus forte.', bg: ['#ffe0c7', '#e1f2f1'] },
  { e: ['🍂', '🍎', '📚', '✏️', '🍁'], q: 'Un nouveau départ, une nouvelle énergie.', bg: ['#f6e2c9', '#f8f1e4'] },
  { e: ['🎃', '🍁', '🍄', '🕯️', '🍂'], q: 'Lâcher prise, comme les arbres en automne.', bg: ['#f3d6bf', '#efe3d3'] },
  { e: ['☔', '🍵', '🧶', '🍄', '🕯️'], q: 'Cocooner aussi, c\'est prendre soin de soi.', bg: ['#e6dde6', '#f4ece4'] },
  { e: ['🎄', '⭐', '🎁', '❄️', '🕯️'], q: 'Que la magie de décembre illumine tes jours.', bg: ['#e3eedf', '#fbe7e7'] },
];
export function MonthCover({ date, font, onClose }) {
  const m = date.getMonth(), c = MC[m];
  const pos = [[12, 14, 0], [78, 10, 15], [8, 70, -10], [84, 66, 8], [48, 6, 0], [20, 88, 12], [74, 88, -6], [46, 92, 0]];
  return (
    <div className="mcover" onClick={onClose} style={{ background: `linear-gradient(160deg, ${c.bg[0]}, ${c.bg[1]})` }}>
      {pos.map(([x, y, r], i) => <span key={i} className="mc-e" style={{ left: x + '%', top: y + '%', transform: `rotate(${r}deg)`, fontSize: i < 4 ? '9vmin' : '6vmin' }}>{c.e[i % c.e.length]}</span>)}
      <div className="mc-in">
        <div className="mc-m" style={{ fontFamily: font }}>{MONTHS_LONG[m]}</div>
        <div className="mc-y">{date.getFullYear()}</div>
        <div className="mc-q">« {c.q} »</div>
        <div className="mc-h">Touchez pour ouvrir le mois</div>
      </div>
    </div>
  );
}

// ---------------- MODÈLES DE PAGE ----------------
export function TemplatesModal({ ctx, pageKey, onClose }) {
  const { db, setDb, toast } = ctx;
  const tpls = db.templates || [];
  const [name, setName] = useState('');
  const placed = db.placed[pageKey] || [], ink = db.ink[pageKey] || [];
  const save = () => {
    if (!placed.length && !ink.length) { toast('Cette page est vide : ajoutez des formes, stickers ou dessins, puis enregistrez-la'); return; }
    const t = { id: uid(), name: name.trim() || `Modèle ${tpls.length + 1}`, view: pageKey.split(':')[0], placed: placed.map(({ id, ...r }) => r), ink };
    setDb((x) => ({ ...x, templates: [...(x.templates || []), t] })); setName(''); toast('Modèle enregistré ✓');
  };
  const apply = (t) => {
    setDb((x) => ({ ...x, placed: { ...x.placed, [pageKey]: [...(x.placed[pageKey] || []), ...t.placed.map((it) => ({ ...it, id: uid() }))] }, ink: { ...x.ink, [pageKey]: [...(x.ink[pageKey] || []), ...t.ink] } }));
    toast(`« ${t.name} » appliqué ✓ (↶ pour annuler)`); onClose();
  };
  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet">
        <div className="dh"><b>Modèles de page</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
        <p className="help">Un modèle garde les formes, stickers, post-it et dessins d'une page, pour les recopier sur une autre en un geste (suivi d'habitudes, routine du matin, bullet journal…).</p>
        <div className="sec">Enregistrer la page affichée</div>
        <div className="add-row">
          <input className="hw" value={name} placeholder="Nom du modèle (ex. Routine du matin)" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <button onClick={save}><Plus size={14} /> Enregistrer</button>
        </div>
        <p className="help">{placed.length} élément(s) et {ink.length} trait(s) sur cette page.</p>
        <div className="sec">Mes modèles</div>
        {!tpls.length && <p className="help">Aucun modèle pour l'instant.</p>}
        <div className="tpl-list">
          {tpls.map((t) => (
            <div key={t.id} className="tpl">
              <b>{t.name}</b><span>{t.placed.length} élément(s) · {t.ink.length} trait(s)</span>
              <button className="pri" onClick={() => apply(t)}>Appliquer ici</button>
              <button className="ib" aria-label="Supprimer le modèle" onClick={() => { if (window.confirm(`Supprimer le modèle « ${t.name} » ?`)) setDb((x) => ({ ...x, templates: (x.templates || []).filter((y) => y.id !== t.id) })); }}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------- SOMMAIRE & MARQUE-PAGES ----------------
const VIEW_NAMES = Object.fromEntries(TABS.map((t) => [t.id, t.label]));
export const bmLabel = (b) => {
  if (b.view === 'day') { const d = parseYmd(b.date); return `${DAYS_LONG[(d.getDay() + 6) % 7]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()].toLowerCase()} ${d.getFullYear()}`; }
  if (b.view === 'week') { const d = parseYmd(b.date); return `Semaine du ${d.getDate()} ${MONTHS_LONG[d.getMonth()].toLowerCase()}`; }
  if (b.view === 'month') { const d = parseYmd(b.date); return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`; }
  return VIEW_NAMES[b.view] || b.view;
};
export const BM_COLORS = ['#e46f86', '#f0a35e', '#6aa3d8', '#6cb48a', '#9b7fd1'];
export function TocModal({ ctx, view, date, isMarked, onMark, onMonthCover, onClose }) {
  const { db, setDb, go } = ctx;
  const bms = db.bookmarks || [];
  const nav = (v, d) => { go(v, d); onClose(); };
  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet toc">
        <div className="dh"><b>Sommaire</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
        <button className={'pri bm-add' + (isMarked ? ' on' : '')} onClick={onMark}><Bookmark size={15} /> {isMarked ? 'Retirer le marque-page de cette page' : 'Mettre un marque-page ici'}</button>
        <div className="sec">Marque-pages</div>
        {!bms.length && <p className="help">Aucun marque-page : ouvrez une page puis touchez « Mettre un marque-page ici ». Un ruban apparaît en haut de la page.</p>}
        <div className="bm-list">
          {bms.map((b) => (
            <div key={b.id} className="bm">
              <i style={{ background: b.color }} />
              <button className="bm-go" onClick={() => nav(b.view, b.date ? parseYmd(b.date) : null)}><b>{b.name || bmLabel(b)}</b>{b.name ? <span>{bmLabel(b)}</span> : null}</button>
              <input className="bm-name" value={b.name || ''} placeholder="Nom…" onChange={(e) => setDb((x) => ({ ...x, bookmarks: x.bookmarks.map((y) => (y.id === b.id ? { ...y, name: e.target.value } : y)) }))} aria-label="Nom du marque-page" />
              <button className="ib" aria-label="Retirer" onClick={() => setDb((x) => ({ ...x, bookmarks: x.bookmarks.filter((y) => y.id !== b.id) }))}><X size={14} /></button>
            </div>
          ))}
        </div>
        <div className="sec">Sections</div>
        <div className="toc-secs">
          {TABS.map((t) => <button key={t.id} style={{ background: t.color }} onClick={() => nav(t.id, ['day', 'week', 'month'].includes(t.id) ? date : null)}>{t.ic} {t.label}</button>)}
        </div>
        {YEARS.map((y) => (
          <React.Fragment key={y}>
            <div className="sec">Mois {y}</div>
            <div className="toc-months">
              {MONTHS_LONG.map((m, i) => <button key={m} className={view === 'month' && date.getFullYear() === y && date.getMonth() === i ? 'on' : ''} onClick={() => nav('month', new Date(y, i, 1))}>{m}</button>)}
            </div>
          </React.Fragment>
        ))}
        {view === 'month' && <button className="lnk" onClick={() => { onMonthCover(); onClose(); }}>📖 Revoir la page de garde de {MONTHS_LONG[date.getMonth()].toLowerCase()}</button>}
      </div>
    </div>
  );
}

// ---------------- STICKERS FAVORIS & RÉCENTS ----------------
// on garde une description légère : pas de grosses images en double
export function stickerSpec(db, it) {
  const { x, y, rot, id, ...r } = it;
  if (r.kind === 'image' && r.src) { const c = (db.custom || []).find((z) => z.src === r.src); return c ? { kind: 'image', cid: c.id, w: r.w } : null; }
  if (r.kind === 'polaroid') return null;
  if (r.cfg?.photo) return { ...r, cfg: { ...r.cfg, photo: db.avatar?.photo === r.cfg.photo ? '@me' : undefined } };
  return r;
}
export function resolveSpec(db, s) {
  if (s.kind === 'image' && s.cid) { const c = (db.custom || []).find((z) => z.id === s.cid); return c ? { kind: 'image', src: c.src, w: s.w || 28 } : null; }
  if (s.cfg?.photo === '@me') return db.avatar?.photo ? { ...s, cfg: { ...s.cfg, photo: db.avatar.photo } } : null;
  return s;
}
export const specKey = (s) => JSON.stringify(s);
export function pushRecent(setDb, spec) {
  if (!spec) return;
  const key = specKey(spec);
  setDb((x) => ({ ...x, stickerRecent: [spec, ...(x.stickerRecent || []).filter((s) => specKey(s) !== key)].slice(0, 18) }));
}
export function toggleFav(setDb, spec) {
  const key = specKey(spec);
  setDb((x) => { const f = x.stickerFav || []; return { ...x, stickerFav: f.some((s) => specKey(s) === key) ? f.filter((s) => specKey(s) !== key) : [spec, ...f] }; });
}

// ---------------- TEXTURES DE PAPIER ----------------
export const PAPERS = { '': 'Lisse', kraft: 'Kraft', lin: 'Lin', aquarelle: 'Aquarelle' };

// ---------------- AGENDAS EN COULEUR (Personnel, Travail…) ----------------
export const DEFAULT_CALS = [
  { id: 'perso', name: 'Personnel', color: '#5fae7b' },
  { id: 'travail', name: 'Travail', color: '#5b8fd8' },
  { id: 'famille', name: 'Famille', color: '#e39a4f' },
];
export const CAL_COLORS = ['#5fae7b', '#5b8fd8', '#e39a4f', '#e46f86', '#9b7fd1', '#d4b13a', '#4fb3b8', '#8a7a80'];
// agenda « Santé » : rendez-vous et injections venus du carnet de suivi (via Google Agenda)
export const SANTE_CAL = { id: 'sante', name: 'Santé', color: '#d6336c' };
export const calsOf = (db) => {
  const base = db.cals?.length ? db.cals : DEFAULT_CALS;
  return !base.some((c) => c.id === 'sante') && db.events?.some((e) => e.ecal === 'sante') ? [...base, SANTE_CAL] : base;
};
const hashCol = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return CAL_COLORS[Math.abs(h) % CAL_COLORS.length]; };
// clé de filtre : agenda du carnet, sinon agenda Google partagé (par son nom)
export const calKey = (e) => (e.ecal ? e.ecal : e.cal ? 'g:' + e.cal : '');
export function evColor(db, e) {
  if (e.ecal) return calsOf(db).find((c) => c.id === e.ecal)?.color || '';
  if (e.cal) { const same = calsOf(db).find((c) => norm(c.name) === norm(e.cal)); return same ? same.color : hashCol(e.cal); }
  return '';
}
export function shownEvents(db) {
  const off = db.settings.calOff || [];
  if (!off.length) return db.events;
  return db.events.filter((e) => !off.includes(calKey(e) || 'none'));
}
export function calFilters(db) {
  const g = [...new Set(db.events.filter((e) => e.cal && !e.ecal).map((e) => e.cal))];
  return [...calsOf(db).map((c) => ({ key: c.id, name: c.name, color: c.color })), ...g.map((n) => ({ key: 'g:' + n, name: n, color: evColor(db, { cal: n }) })), { key: 'none', name: 'Sans agenda', color: '#c9b8be' }];
}
export function CalFilter({ ctx }) {
  const { db, setS } = ctx;
  const off = db.settings.calOff || [];
  const list = calFilters(db);
  return (
    <div className="calf" role="group" aria-label="Agendas affichés">
      {list.map((c) => (
        <button key={c.key} className={off.includes(c.key) ? 'off' : ''} onClick={() => setS({ calOff: off.includes(c.key) ? off.filter((k) => k !== c.key) : [...off, c.key] })} title={off.includes(c.key) ? `Afficher ${c.name}` : `Masquer ${c.name}`}>
          <i style={{ background: c.color }} />{c.name}
        </button>
      ))}
    </div>
  );
}
export function CalManager({ ctx }) {
  const { db, setDb, toast } = ctx;
  const cals = calsOf(db);
  const save = (fn) => setDb((x) => ({ ...x, cals: fn(calsOf(x)) }));
  return (
    <div className="calm">
      {cals.map((c) => (
        <div key={c.id} className="calm-r">
          <label className="cdot" style={{ background: c.color }}><input type="color" value={c.color} onChange={(e) => save((l) => l.map((y) => (y.id === c.id ? { ...y, color: e.target.value } : y)))} aria-label={`Couleur ${c.name}`} /></label>
          <input className="hw" value={c.name} onChange={(e) => save((l) => l.map((y) => (y.id === c.id ? { ...y, name: e.target.value } : y)))} aria-label="Nom de l'agenda" />
          <span className="n">{db.events.filter((e) => e.ecal === c.id).length}</span>
          {cals.length > 1 && <button className="ib" aria-label={`Supprimer ${c.name}`} onClick={() => { if (window.confirm(`Supprimer l'agenda « ${c.name} » ? Ses rendez-vous restent, sans couleur.`)) { save((l) => l.filter((y) => y.id !== c.id)); setDb((x) => ({ ...x, events: x.events.map((e) => (e.ecal === c.id ? { ...e, ecal: '', ...(e.gid ? { dirty: true } : {}) } : e)) })); } }}><Trash2 size={14} /></button>}
        </div>
      ))}
      <button className="lnk" onClick={() => { save((l) => [...l, { id: uid(), name: 'Nouvel agenda', color: CAL_COLORS[l.length % CAL_COLORS.length] }]); toast('Agenda ajouté : renommez-le et choisissez sa couleur'); }}><Plus size={13} /> Ajouter un agenda</button>
    </div>
  );
}
export const REMINDS = [['', 'Rappel par défaut'], ['0', 'À l\'heure'], ['10', '10 min avant'], ['15', '15 min avant'], ['30', '30 min avant'], ['60', '1 h avant'], ['120', '2 h avant'], ['1440', '1 jour avant'], ['2880', '2 jours avant'], ['10080', '1 semaine avant']];
export const remindLabel = (m) => (REMINDS.find(([v]) => v === String(m))?.[1] || `${m} min avant`);
export const mapsLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
export const isUrl = (u) => /^https?:\/\/\S+$/i.test((u || '').trim());
export function EvLinks({ e }) {
  return <>
    {e.location && <a className="ev-ln" href={mapsLink(e.location)} target="_blank" rel="noopener noreferrer" title={`Itinéraire : ${e.location}`} onClick={(x) => x.stopPropagation()}>📍</a>}
    {isUrl(e.url) && <a className="ev-ln" href={e.url.trim()} target="_blank" rel="noopener noreferrer" title="Rejoindre la visio" onClick={(x) => x.stopPropagation()}>🎥</a>}
  </>;
}

// ---------------- DÉTAILS D'UN RENDEZ-VOUS ÉCRIT DANS LE PLANNING ----------------
export const findEv = (db, ref) => ref && (db.events.find((e) => e.id === ref.id) || (ref.sched && db.events.find((e) => e.sched === ref.sched)));
export function patchEv(setDb, ref, p) {
  setDb((x) => ({ ...x, events: x.events.map((e) => (e.id === ref.id || (ref.sched && e.sched === ref.sched) ? { ...e, ...p, ...(e.gid && !e.acct ? { dirty: true } : {}) } : e)) }));
}
const hhmm = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}h${pad(d.getMinutes())}`; };
// petite carte qui ne prend pas le clavier : on continue d'écrire, on ouvre les détails si on veut
export function EvPromptCard({ ctx, evRef, onOpen, onClose }) {
  const e = findEv(ctx.db, evRef);
  useEffect(() => { const t = setTimeout(onClose, 15000); return () => clearTimeout(t); }, [evRef]);
  if (!e) return null;
  return (
    <div className="evcard" onPointerDown={(x) => x.stopPropagation()}>
      <span className="ec-t">📅 <b>{e.title}</b> · {e.allDay ? 'journée' : hhmm(e.start)}</span>
      <button className="pri" onClick={onOpen}>Agenda, rappel, répéter…</button>
      <button className="ib" onClick={onClose} aria-label="Plus tard"><X size={15} /></button>
    </div>
  );
}
const DURS = [[30, '30 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h']];
const QUICK_R = [['', 'Aucun'], ['15', '15 min'], ['60', '1 h'], ['1440', '1 jour'], ['2880', '2 jours']];
export function EventSheet({ ctx, evRef, onClose }) {
  const { db, setDb, setS } = ctx;
  const e = findEv(db, evRef);
  const [loc, setLoc] = useState(e?.location || ''), [url, setUrl] = useState(e?.url || '');
  if (!e) return null;
  const set = (p) => patchEv(setDb, evRef, p);
  const dur = Math.round((+new Date(e.end || e.start) - +new Date(e.start)) / 60e3);
  const rem = e.remind != null ? String(e.remind) : '';
  const done = () => {
    const p = {};
    if (loc.trim() !== (e.location || '')) p.location = loc.trim();
    if (url.trim() !== (e.url || '')) { if (url.trim() && !isUrlP(url)) { ctx.toast('Lien de visio : collez l\'adresse complète (https://…)'); return; } p.url = url.trim(); }
    if (Object.keys(p).length) set(p);
    onClose(true);
  };
  return (
    <div className="modal" onPointerDown={(x) => x.target === x.currentTarget && done()}>
      <div className="sheet small evsheet">
        <div className="dh"><b>📅 {e.title}</b><button onClick={done} aria-label="Fermer"><X size={18} /></button></div>
        <p className="help">{DAYS_LONG[(new Date(e.start).getDay() + 6) % 7]} {new Date(e.start).getDate()} {MONTHS_LONG[new Date(e.start).getMonth()].toLowerCase()} · {hhmm(e.start)} – {hhmm(e.end || e.start)}{e.rrule ? ` · 🔁 ${rruleLabel(e.rrule, e.start).toLowerCase()}` : ''}</p>
        <div className="sec">Agenda</div>
        <div className="es-chips">
          {calsOf(db).map((c) => <button key={c.id} className={e.ecal === c.id ? 'on' : ''} style={{ '--c': c.color }} onClick={() => { set({ ecal: e.ecal === c.id ? '' : c.id }); setS({ lastCal: c.id }); }}><i />{c.name}</button>)}
        </div>
        <div className="sec">Rappel</div>
        <div className="es-chips">
          {QUICK_R.map(([v, l]) => <button key={v} className={rem === v ? 'on' : ''} onClick={() => set({ remind: v === '' ? null : +v })}>{v ? '🔔 ' : ''}{l}</button>)}
          <select value={QUICK_R.some(([v]) => v === rem) ? '' : rem} onChange={(x) => x.target.value && set({ remind: +x.target.value })} aria-label="Autre rappel">
            <option value="">Autre…</option>{REMINDS.filter(([v]) => v && !QUICK_R.some(([q]) => q === v)).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="sec">🔁 Répéter</div>
        <div className="es-chips">
          {RRULES.map(([v, l]) => <button key={v} className={(e.rrule || '') === v ? 'on' : ''} onClick={() => set({ rrule: v })}>{v === 'FREQ=WEEKLY' ? `Chaque ${DAYS_LONG[(new Date(e.start).getDay() + 6) % 7].toLowerCase()}` : v === 'FREQ=MONTHLY' ? `Le ${new Date(e.start).getDate()} du mois` : l}</button>)}
        </div>
        <RecurCustom value={e.rrule || ''} start={e.start} allDay={e.allDay} onChange={(v) => set({ rrule: v })} />
        <div className="sec">Durée</div>
        <div className="es-chips">
          {DURS.map(([m, l]) => <button key={m} className={dur === m ? 'on' : ''} onClick={() => set({ end: new Date(+new Date(e.start) + m * 60e3).toISOString() })}>{l}</button>)}
        </div>
        <div className="sec">📍 Adresse</div>
        <input className="es-in" value={loc} placeholder="Adresse du rendez-vous (ouvre le GPS)" onChange={(x) => setLoc(x.target.value)} onBlur={() => loc.trim() !== (e.location || '') && set({ location: loc.trim() })} />
        <div className="sec">🎥 Lien visio</div>
        <input className="es-in" type="url" value={url} placeholder="https://meet.google.com/…  ou Zoom, Teams" onChange={(x) => setUrl(x.target.value)} onBlur={() => url.trim() !== (e.url || '') && (!url.trim() || isUrlP(url)) && set({ url: url.trim() })} />
        <div className="es-foot">
          <button className="lnk" onClick={() => { setS({ evAsk: false }); onClose(true); ctx.toast('Je ne proposerai plus les détails (réactivable dans Style)'); }}>Ne plus me proposer</button>
          <button className="pri" onClick={done}>Terminé</button>
        </div>
      </div>
    </div>
  );
}
const isUrlP = (u) => /^https?:\/\/\S+$/i.test((u || '').trim());

// « Personnaliser » : tous les N jours / semaines / mois / ans, jusqu'à une date facultative
export function RecurCustom({ value, start, allDay, onChange, inline }) {
  const custom = !!value && !isPreset(value);
  const [open, setOpen] = useState(custom || !!inline);
  const [p, setP] = useState(() => (value ? rrParts(value) : { freq: 'MONTHLY', n: 3, until: '' }));
  useEffect(() => { if (value && !isPreset(value)) { setP(rrParts(value)); setOpen(true); } }, [value]);
  const apply = (q) => { const np = { ...p, ...q }; setP(np); onChange(buildRrule(np, allDay)); };
  return (
    <div className={'rc-box' + (inline ? ' inline' : '')}>
      {!inline && <div className="es-chips"><button className={custom || open ? 'on' : ''} onClick={() => { if (open && custom) { setOpen(false); onChange(''); } else { setOpen(true); onChange(buildRrule(p, allDay)); } }}>⚙︎ Personnaliser…</button></div>}
      {open && (
        <div className="rc-row">
          <span>Tous les</span>
          <input type="number" min="1" max="99" inputMode="numeric" value={p.n} onChange={(x) => apply({ n: x.target.value })} aria-label="Intervalle" />
          <select value={p.freq} onChange={(x) => apply({ freq: x.target.value })} aria-label="Unité">{UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <span>jusqu'au</span>
          <input type="date" value={p.until} min={String(start || '').slice(0, 10)} onChange={(x) => apply({ until: x.target.value })} aria-label="Date de fin" />
          {p.until && <button className="rc-x" onClick={() => apply({ until: '' })} aria-label="Sans fin">✕</button>}
          {value && <em>{rruleLabel(value, start || new Date())}</em>}
        </div>
      )}
    </div>
  );
}
