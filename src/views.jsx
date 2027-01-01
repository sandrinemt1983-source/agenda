import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, X, Check, Droplet, Upload, Download, CalendarPlus, Copy, Trash2,
  Image as ImageIcon, Target, StickyNote, Sparkles, Shapes as ShapesIcon, Smile, RefreshCw, FileJson, Shuffle, Share2, Tablet, Smartphone, Monitor, Cloud,
  Pencil,
} from 'lucide-react';
import { WEATHER, DAYS_LONG, DAYS_SHORT, MONTHS_LONG, ALL_CATS, AVATAR_PRESETS, AVATAR_OPTIONS, PHOTO_KEYS, PHOTO_FILTERS, SHAPE_FILLS, SHAPE_KINDS } from './data.js';
import { ymd, parseYmd, uid, parseICS, buildICS, googleLink, pad } from './ics.js';
import { BY_ID, MoodSticker, Badge } from './items.jsx';
import { readG, writeG, clientId, googleAvailable, disconnect, extras, addAccount, removeAccount } from './gsync.js';
import { GOOGLE_CLIENT_ID } from './config.js';
import { Avatar } from './avatar.jsx';
import { DOODLES } from './doodles.js';
import { Doodle, DOODLE_COLORS } from './items.jsx';
import { Deco, DECOS, DECO_COLORS, decoItem } from './deco.jsx';
import { PostIt, POSTIT_COLORS, POSTIT_SHAPES, postitItem } from './postit.jsx';
import { BoardBar, boardsOf } from './boards.jsx';
import { Pct, MonthGoals, monthGoalItems } from './progress.jsx';
import { extraEvents, CountdownChips } from './suivis.jsx';
import { clearSchedSource } from './schedsync.js';
import { expandOn, RRULES, rruleLabel, isPreset } from './recur.js';
import { shownEvents, evColor, CalFilter, CalManager, calsOf, REMINDS, remindLabel, EvLinks, mapsLink, isUrl, QuoteOfDay, recurOn, recurLabel, FREQS, moveTodos, WeekStrip, SubChips, stickerSpec, resolveSpec, pushRecent, toggleFav, specKey, RecurCustom, carriedTodos, patchTodo, originLabel } from './plus.jsx';
import { ItemBody } from './items.jsx';

// couleur de l'agenda (Personnel, Travail…)
const evStyle = (db, e) => { const c = evColor(db, e); return c ? { '--evc': c } : undefined; };
const fmtTime = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}h${pad(d.getMinutes())}`; };
export const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function eventsOn(events, key) {
  const day = parseYmd(key), next = addDays(day, 1);
  return expandOn(events, day)
    .filter((e) => { const s = new Date(e.start), en = new Date(e.end || e.start); return e.allDay ? (s < next && en > day) : (s >= day && s < next); })
    .sort((a, b) => new Date(a.start) - new Date(b.start));
}

function Head({ big, title, sub, onPrev, onNext }) {
  return (
    <div className="pg-head">
      {onPrev && <button className="nav" onClick={onPrev} aria-label="Précédent"><ChevronLeft size={18} /></button>}
      {big && <div className="big hw-title">{big}</div>}
      <div className="ht">
        <div className="hw-title t">{title}</div>
        {sub && <div className="s">{sub}</div>}
      </div>
      {onNext && <button className="nav" onClick={onNext} aria-label="Suivant"><ChevronRight size={18} /></button>}
    </div>
  );
}
const Label = ({ children }) => <div className="lbl">{children}</div>;

// ---------------- JOUR ----------------
export function DayLeft({ ctx }) {
  const { db, date, setDay, nav, openDrawer } = ctx;
  const k = ymd(date), d = db.days[k] || {};
  const evs = eventsOn([...shownEvents(db), ...extraEvents(db, k)], k);
  const mood = d.mood && BY_ID[d.mood];
  const linked = {}; db.events.forEach((e) => { if (e.sched && e.sched.startsWith(`p|${k}|`)) linked[+e.sched.split('|')[2]] = e; });
  return (
    <div className="pg-in">
      <Head big={date.getDate()} title={DAYS_LONG[(date.getDay() + 6) % 7]} sub={`${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`} onPrev={() => nav(-1)} onNext={() => nav(1)} />
      <div className="mood-row">
        <button className="mood-slot" onClick={() => openDrawer('energie', true)} aria-label="Choisir l'humeur du jour">
          {mood ? <MoodSticker m={mood} /> : <span className="ph"><Smile size={16} /> Humeur du jour</span>}
        </button>
        {/* météo + citation/prélèvement dans la même hauteur que l'humeur : rien ne bouge plus bas (l'écriture reste en place) */}
        <div className="wcol">
          <div className="weather">
            {WEATHER.map((w) => (
              <button key={w.id} className={d.weather === w.id ? 'on' : ''} title={w.l} aria-label={w.l} onClick={() => setDay(k, { weather: d.weather === w.id ? null : w.id })}>{w.e}</button>
            ))}
          </div>
          <SubChips db={db} date={date} />
          <QuoteOfDay ctx={ctx} />
        </div>
      </div>
      <CountdownChips db={db} />
      <div className="lbl-row"><Label>Planning</Label><CalFilter ctx={ctx} /></div>
      {evs.filter((e) => e.allDay).map((e) => <div key={e.id} className="ev allday" style={evStyle(db, e)}>{e.title}<EvLinks e={e} /></div>)}
      <div className="plan">
        {Array.from({ length: 17 }, (_, i) => i + 6).map((h) => {
          const hev = evs.filter((e) => !e.allDay && new Date(e.start).getHours() === h && !(e.sched || '').startsWith('p|'));
          return (
            <div className="prow" key={h}>
              <span className="hr">{pad(h)}h</span>
              {hev.map((e) => <span key={e.id} className="ev" style={evStyle(db, e)} title={[e.location, e.remind != null ? '🔔 ' + remindLabel(e.remind) : ''].filter(Boolean).join(' · ')}>{fmtTime(e.start)} {e.title}</span>)}
              <input className="hw" value={(d.schedule || {})[h] || ''} onChange={(ev) => setDay(k, { schedule: { ...(d.schedule || {}), [h]: ev.target.value } })} aria-label={`${h}h`} style={linked[h] && evColor(db, linked[h]) ? { borderLeft: `3px solid ${evColor(db, linked[h])}`, paddingLeft: 4 } : undefined} />
              {linked[h] && <button className="ev-opt" onClick={() => ctx.openEv({ id: linked[h].id, sched: linked[h].sched })} title="Agenda, rappel, adresse, visio" aria-label={`Détails du rendez-vous de ${h}h`}>{linked[h].remind != null ? '🔔' : '⚙︎'}</button>}
              {linked[h] && <EvLinks e={linked[h]} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DayRight({ ctx }) {
  const { db, date, setDay, setDb, toast } = ctx;
  const k = ymd(date), d = db.days[k] || {};
  const top3 = d.top3 || ['', '', ''];
  const todos = d.todos || [];
  const recs = recurOn(db, k), recDone = d.recDone || {};
  const carried = carriedTodos(db, k);
  const meals = d.meals || {};
  const [nt, setNt] = useState('');
  const [menu, setMenu] = useState(null);
  const photo = useRef(null);
  const addTodo = () => { if (!nt.trim()) return; setDay(k, { todos: [...todos, { id: uid(), text: nt.trim(), done: false }] }); setNt(''); };
  const left = todos.filter((t) => !t.done);
  const isPast = k < ymd(new Date());
  const makeRecur = (t, freq) => {
    setDb((x) => ({ ...x, recur: [...(x.recur || []), { id: uid(), text: t.text, freq, start: k }], days: { ...x.days, [k]: { ...(x.days[k] || {}), todos: (x.days[k]?.todos || []).filter((y) => y.id !== t.id), recDone: t.done ? { ...(x.days[k]?.recDone || {}) } : x.days[k]?.recDone } } }));
    setMenu(null); toast(`🔁 ${FREQS[freq]} ✓`);
  };
  const addPhoto = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    const src = await ctx.readImage(f, 700, 'image/jpeg');
    ctx.setPlaced(`day:${k}:1`, (cur) => [...cur, { id: uid(), kind: 'polaroid', src, caption: '', style: 'polaroid', w: 36, x: 72, y: 74, rot: 4, daily: true }]);
    toast('📷 Photo du jour collée (en bas de la page) · retrouvez-la dans Suivis › Journal photo');
  };
  return (
    <div className="pg-in">
      <div className="lbl-row"><Label>Top 3 priorités</Label><WeekStrip ctx={ctx} eventsOn={eventsOn} extraEvents={extraEvents} /></div>
      <div className="top3">
        {top3.map((t, i) => (
          <div key={i} className="t3"><span className="n">{i + 1}</span>
            <input className="hw" value={t} onChange={(e) => { const n = [...top3]; n[i] = e.target.value; setDay(k, { top3: n }); }} aria-label={`Priorité ${i + 1}`} /></div>
        ))}
      </div>
      <Label>To-do list <Pct done={todos.filter((x) => x.done).length + recs.filter((r) => recDone[r.id]).length} total={todos.length + recs.length + carried.length} />
        {left.length > 0 && <button className="lbl-btn" onClick={() => moveTodos(setDb, k, left.map((t) => t.id), toast)} title="Reporter les tâches non faites à demain">↪ {isPast ? 'Reporter' : 'À demain'} ({left.length})</button>}
      </Label>
      <div className="todos">
        {recs.map((r) => (
          <div key={'r' + r.id} className={'todo rec' + (recDone[r.id] ? ' done' : '')}>
            <button className="cb" aria-label="Cocher" onClick={() => setDay(k, { recDone: { ...recDone, [r.id]: !recDone[r.id] } })}>{recDone[r.id] && <Check size={12} strokeWidth={3} />}</button>
            <input className="hw" value={r.text} onChange={(e) => setDb((x) => ({ ...x, recur: x.recur.map((y) => (y.id === r.id ? { ...y, text: e.target.value } : y)) }))} aria-label="Tâche récurrente" />
            <span className="tag rec" title={recurLabel(r)}>🔁</span>
            <button className="rm" aria-label="Arrêter la répétition" onClick={() => {
              if (!window.confirm(`« ${r.text} » (${recurLabel(r).toLowerCase()})\nArrêter cette tâche à partir de ce jour ? Les jours passés restent cochés.`)) return;
              setDb((x) => ({ ...x, recur: k <= r.start ? x.recur.filter((y) => y.id !== r.id) : x.recur.map((y) => (y.id === r.id ? { ...y, end: k } : y)) }));
            }}><X size={12} /></button>
          </div>
        ))}
        {todos.map((t) => (
          <React.Fragment key={t.id}>
            <div className={'todo' + (t.done ? ' done' : '')}>
              <button className="cb" aria-label="Cocher" onClick={() => setDay(k, { todos: todos.map((x) => x.id === t.id ? { ...x, done: !x.done } : x) })}>{t.done && <Check size={12} strokeWidth={3} />}</button>
              <input className="hw" value={t.text} onChange={(e) => setDay(k, { todos: todos.map((x) => x.id === t.id ? { ...x, text: e.target.value } : x) })} />
              {t.pomos ? <span className="tag pomo-n" title="Pomodoros faits">🍅{t.pomos}</span> : null}
              {t.from && <span className="tag from" title={`Reportée du ${t.from}`}>↪</span>}
              {t.tag && <span className={'tag ' + t.tag}>{t.tag}</span>}
              <button className="more" aria-label="Plus d'options" onClick={() => setMenu(menu === t.id ? null : t.id)}>⋯</button>
              <button className="rm" aria-label="Supprimer" onClick={() => setDay(k, { todos: todos.filter((x) => x.id !== t.id) })}><X size={12} /></button>
            </div>
            {menu === t.id && (
              <div className="todo-menu">
                {!t.done && <button onClick={() => { setMenu(null); moveTodos(setDb, k, [t.id], toast); }}>↪ Demain</button>}
                {!t.done && ctx.startPomo && <button onClick={() => { setMenu(null); ctx.startPomo(k, t); }}>⏱ Pomodoro 25 min</button>}
                {Object.entries(FREQS).map(([f, l]) => <button key={f} onClick={() => makeRecur(t, f)}>🔁 {f === 'semaine' ? `Chaque ${DAYS_LONG[(date.getDay() + 6) % 7].toLowerCase()}` : f === 'mois' ? `Le ${date.getDate()} du mois` : l}</button>)}
              </div>
            )}
          </React.Fragment>
        ))}
        {carried.map((t) => (
          <div key={'c' + t.id} className="todo carry">
            <button className="cb" aria-label="Cocher" onClick={() => { patchTodo(setDb, t.origin, t.id, { done: true, doneOn: k }); toast('Tâche faite ✓'); }} />
            <input className="hw" value={t.text} onChange={(e) => patchTodo(setDb, t.origin, t.id, { text: e.target.value })} aria-label="Tâche reportée" />
            <span className="tag from" title={`Pas encore faite : notée le ${originLabel(t.origin)}`}>↪ {originLabel(t.origin)}</span>
            <button className="rm" aria-label="Ne plus reporter" title="Ne plus reporter cette tâche (elle reste sur son jour)" onClick={() => { patchTodo(setDb, t.origin, t.id, { noCarry: true }); toast('Elle ne sera plus reportée'); }}><X size={12} /></button>
          </div>
        ))}
        <div className="todo add">
          <button className="cb" onClick={addTodo} aria-label="Ajouter"><Plus size={12} /></button>
          <input className="hw" value={nt} placeholder="Nouvelle tâche…" onChange={(e) => setNt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTodo()} />
        </div>
      </div>
      <Label>Repas & hydratation</Label>
      <div className="meals">
        {[['b', 'Petit-déj'], ['l', 'Déjeuner'], ['d', 'Dîner'], ['s', 'Snack']].map(([id, l]) => (
          <label key={id}><span>{l}</span><input className="hw" value={meals[id] || ''} onChange={(e) => setDay(k, { meals: { ...meals, [id]: e.target.value } })} /></label>
        ))}
      </div>
      <div className="water">
        {Array.from({ length: 8 }, (_, i) => (
          <button key={i} className={i < (d.water || 0) ? 'on' : ''} aria-label={`Verre ${i + 1}`} onClick={() => setDay(k, { water: (d.water || 0) === i + 1 ? i : i + 1 })}><Droplet size={14} /></button>
        ))}
        <span>{d.water || 0}/8 verres</span>
      </div>
      <Label>3 gratitudes</Label>
      <div className="grat">
        {[0, 1, 2].map((i) => (
          <label key={i}><span>🌸</span><input className="hw" value={(d.grat || [])[i] || ''} placeholder={i === 0 ? 'Aujourd\'hui, je suis reconnaissante pour…' : ''} onChange={(e) => { const g = [...(d.grat || ['', '', ''])]; g[i] = e.target.value; setDay(k, { grat: g }); }} aria-label={`Gratitude ${i + 1}`} /></label>
        ))}
      </div>
      <Label>Bilan du soir <button className="lbl-btn" onClick={() => photo.current.click()}>📷 Photo du jour</button></Label>
      <textarea className="hw review lined" value={d.review || ''} placeholder="Ce qui s'est bien passé, ce que je retiens…" onChange={(e) => setDay(k, { review: e.target.value })} />
      <input ref={photo} type="file" accept="image/*" hidden onChange={addPhoto} />
    </div>
  );
}

// ---------------- SEMAINE ----------------
function WeekBox({ ctx, day }) {
  const { db, go } = ctx;
  const k = ymd(day), evs = eventsOn([...shownEvents(db), ...extraEvents(db, k)], k), d = db.days[k] || {};
  const isToday = k === ymd(new Date());
  return (
    <div className={'wbox' + (isToday ? ' today' : '')}>
      <button className="wh" onClick={() => go('day', day)}>
        <b>{DAYS_LONG[(day.getDay() + 6) % 7]}</b> <span>{day.getDate()}</span>
        {d.mood && BY_ID[d.mood] && <span className="me">{BY_ID[d.mood].e}</span>}
      </button>
      <div className="wev">{evs.filter((e) => !(e.sched || '').startsWith('w|')).slice(0, 3).map((e) => <div key={e.id} className="ev" style={evStyle(db, e)}>{e.allDay ? '' : fmtTime(e.start) + ' '}{e.title}</div>)}</div>
      <textarea className="hw" value={(db.weekNotes || {})[k] || ''} onChange={(e) => ctx.setDb((x) => ({ ...x, weekNotes: { ...x.weekNotes, [k]: e.target.value } }))} aria-label={`Notes ${k}`} />
    </div>
  );
}

export function WeekLeft({ ctx }) {
  const mon = mondayOf(ctx.date), sun = addDays(mon, 6);
  return (
    <div className="pg-in">
      <Head title="Ma semaine" sub={`du ${mon.getDate()} ${MONTHS_LONG[mon.getMonth()].toLowerCase()} au ${sun.getDate()} ${MONTHS_LONG[sun.getMonth()].toLowerCase()}`} onPrev={() => ctx.nav(-1)} onNext={() => ctx.nav(1)} />
      <div className="wgrid">{[0, 1, 2, 3].map((i) => <WeekBox key={i} ctx={ctx} day={addDays(mon, i)} />)}</div>
    </div>
  );
}

function HabitTable({ ctx, days, letters }) {
  const { db, setDb } = ctx;
  const [nh, setNh] = useState('');
  const toggle = (hid, k) => setDb((x) => ({ ...x, habits: x.habits.map((h) => h.id === hid ? { ...h, checks: { ...h.checks, [k]: !h.checks[k] } } : h) }));
  const add = () => { if (!nh.trim()) return; setDb((x) => ({ ...x, habits: [...x.habits, { id: uid(), name: nh.trim(), checks: {} }] })); setNh(''); };
  const dense = days.length > 7;
  return (
    <div className={'habits' + (dense ? ' dense' : '')}>
      <div className="hrow head" style={{ gridTemplateColumns: `${dense ? '17cqw' : 'minmax(0,4fr)'} repeat(${days.length}, minmax(0,1fr))` }}>
        <span />
        {days.map((d) => <span key={ymd(d)}>{letters ? DAYS_SHORT[(d.getDay() + 6) % 7] : ''}{dense && <i>{d.getDate()}</i>}</span>)}
      </div>
      {db.habits.map((h) => (
        <div className="hrow" key={h.id} style={{ gridTemplateColumns: `${dense ? '17cqw' : 'minmax(0,4fr)'} repeat(${days.length}, minmax(0,1fr))` }}>
          <span className="hn">
            {dense ? <button className="hw hname" aria-label={`Modifier l'habitude ${h.name}`} onClick={() => ctx.openProg(h.id)}>{h.name}</button>
              : <input className="hw" value={h.name} onChange={(e) => setDb((x) => ({ ...x, habits: x.habits.map((y) => y.id === h.id ? { ...y, name: e.target.value } : y) }))} />}
            {(() => { const t = ymd(new Date()), ks = days.map(ymd).filter((k) => k <= t); return ks.length ? <small className="hp">{Math.round((ks.filter((k) => h.checks[k]).length / ks.length) * 100)}%</small> : null; })()}
            <button className="ed" aria-label={`Modifier ou supprimer l'habitude ${h.name}`} onClick={() => ctx.openProg(h.id)}><Pencil size={dense ? 11 : 13} /></button>
          </span>
          {days.map((d) => { const k = ymd(d); return <button key={k} className={'hc' + (h.checks[k] ? ' on' : '')} aria-label={`${h.name} ${k}`} onClick={() => toggle(h.id, k)} />; })}
        </div>
      ))}
      <div className="hadd"><input className="hw" placeholder="+ Nouvelle habitude" value={nh} onChange={(e) => setNh(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><button onClick={add} aria-label="Ajouter"><Plus size={14} /></button></div>
    </div>
  );
}

export function WeekRight({ ctx }) {
  const mon = mondayOf(ctx.date);
  return (
    <div className="pg-in">
      <div className="wgrid three">{[4, 5, 6].map((i) => <WeekBox key={i} ctx={ctx} day={addDays(mon, i)} />)}</div>
      <Label>Suivi d'habitudes</Label>
      <HabitTable ctx={ctx} days={Array.from({ length: 7 }, (_, i) => addDays(mon, i))} letters />
    </div>
  );
}

// ---------------- MOIS ----------------
export function MonthLeft({ ctx }) {
  const { date, db, go } = ctx;
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = mondayOf(first);
  const today = ymd(new Date());
  return (
    <div className="pg-in">
      <Head title={MONTHS_LONG[date.getMonth()]} sub={String(date.getFullYear())} onPrev={() => ctx.nav(-1)} onNext={() => ctx.nav(1)} />
      <div className="mgrid">
        {DAYS_SHORT.map((l, i) => <div key={i} className="mh">{l}</div>)}
        {Array.from({ length: 42 }, (_, i) => {
          const d = addDays(start, i), k = ymd(d), evs = eventsOn([...shownEvents(db), ...extraEvents(db, k)], k), m = db.days[k]?.mood && BY_ID[db.days[k].mood];
          return (
            <button key={k} className={'mc' + (d.getMonth() !== date.getMonth() ? ' out' : '') + (k === today ? ' today' : '')} onClick={() => go('day', d)}>
              <span className="dn">{d.getDate()}</span>{m && <span className="me">{m.e}</span>}
              {evs.slice(0, 2).map((e) => <span key={e.id} className="mev" style={evStyle(db, e)}>{e.title}</span>)}
              {evs.length > 2 && <span className="more">+{evs.length - 2}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonthRight({ ctx }) {
  const { date, db, setDb } = ctx;
  const mk = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  const n = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const notes = (db.monthNotes || {})[mk] || {};
  const setN = (p) => setDb((x) => ({ ...x, monthNotes: { ...x.monthNotes, [mk]: { ...((x.monthNotes || {})[mk] || {}), ...p } } }));
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0), today = new Date();
  const [mt, setMt] = useState(today >= new Date(last.getFullYear(), last.getMonth(), last.getDate() - 4) && today <= last ? 'bilan' : 'notes');
  return (
    <div className="pg-in">
      <Label>Suivi d'habitudes du mois</Label>
      <HabitTable ctx={ctx} days={Array.from({ length: n }, (_, i) => new Date(date.getFullYear(), date.getMonth(), i + 1))} letters />
      <Label>Objectifs du mois <Pct done={monthGoalItems(notes).filter((x) => x.done).length} total={monthGoalItems(notes).length} /></Label>
      <MonthGoals notes={notes} setN={setN} onEdit={ctx.openProg} />
      <div className="mtabs">
        {[['notes', 'Notes'], ['bilan', 'Bilan du mois']].map(([t, l]) => <button key={t} className={'lbl' + (mt === t ? ' on' : '')} onClick={() => setMt(t)}>{l}</button>)}
      </div>
      {mt === 'notes' ? <textarea className="hw lined mnotes" value={notes.notes || ''} onChange={(e) => setN({ notes: e.target.value })} aria-label="Notes du mois" /> : (
        <div className="mbilan">
          <label><span>✨ Ce qui a marché</span><textarea className="hw lined" value={notes.ok || ''} onChange={(e) => setN({ ok: e.target.value })} /></label>
          <label><span>🌱 Ce que je garde pour le mois prochain</span><textarea className="hw lined" value={notes.keep || ''} onChange={(e) => setN({ keep: e.target.value })} /></label>
          <div className="mstars"><span>Mon mois en étoiles</span>{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} étoile(s)`} onClick={() => setN({ stars: notes.stars === i ? 0 : i })}>{i <= (notes.stars || 0) ? '★' : '☆'}</button>)}</div>
        </div>
      )}
    </div>
  );
}

// ---------------- VISION BOARD ----------------
export function VisionPage({ ctx, side }) {
  const { db, setDb, addItem, readImage } = ctx;
  const bid = boardsOf(db).some((b) => b.id === db.settings.visionCur) ? db.settings.visionCur : boardsOf(db)[0].id;
  const pk = `vision:${bid}:${side}`;
  const file = useRef(null);
  const [style, setStyle] = useState('polaroid');
  const pick = (s) => { setStyle(s); file.current.click(); };
  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const src = await readImage(f, 700, 'image/jpeg');
    addItem(pk, { kind: 'polaroid', src, caption: '', style, w: 40 });
  };
  return (
    <div className="pg-in vision-in">
      {side === 0 && <Head title="Vision Board" sub="Mes rêves, mes objectifs" />}
      {side === 0 && <BoardBar ctx={ctx} />}
      <div className="vtools">
        <button onClick={() => pick('polaroid')}><ImageIcon size={14} /> Polaroïd</button>
        <button onClick={() => pick('washi')}><ImageIcon size={14} /> Washi</button>
        <button onClick={() => addItem(pk, { kind: 'goal', title: 'Nouvel objectif', progress: 0, w: 46 })}><Target size={14} /> Objectif</button>
        <button onClick={() => addItem(pk, { kind: 'note', text: 'Mon intention…', fill: '#fde2e4', w: 40 })}><StickyNote size={14} /> Note</button>
        <button onClick={() => ctx.openDrawer('deco')}>📎 Trombones & washi</button>
        {side === 1 && (
          <select value={db.settings.visionBg} aria-label="Fond du vision board" onChange={(e) => setDb((x) => ({ ...x, settings: { ...x.settings, visionBg: e.target.value } }))}>
            <option value="liege">Fond liège</option><option value="points">Grille pointillée</option><option value="creme">Crème</option>
          </select>
        )}
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    </div>
  );
}

// ---------------- FORMES & BLOCS ----------------
const Y = (y) => 30 + y * 0.6; // garde le haut de page libre pour les outils
const TEMPLATES = {
  'Mindmap nuages': () => [
    { shape: 'nuage', x: 50, y: Y(50), w: 46, ar: 0.7, fill: '#dfe7fd', text: 'Idée centrale' },
    ...[[24, 8], [76, 8], [24, 98], [76, 98]].map(([x, y], i) => ({ shape: 'nuage', x, y: Y(y), w: 32, ar: 0.7, fill: SHAPE_FILLS[i], text: '' })),
  ],
  Hexagones: () => [[30, 8], [70, 8], [50, 52], [30, 98], [70, 98]].map(([x, y], i) => ({ shape: 'hexagone', x, y: Y(y), w: 34, ar: 0.88, fill: SHAPE_FILLS[i + 1], text: '' })),
  'Cadres pastel': () => [[50, 12, 80], [27, 80, 40], [73, 80, 40]].map(([x, y, w], i) => ({ shape: 'cadre', x, y: Y(y), w, ar: w > 50 ? 0.42 : 0.9, fill: SHAPE_FILLS[i + 2], text: '', border: i ? 'dashed' : 'solid' })),
  Bulles: () => [[30, 6], [70, 36], [30, 66], [70, 98]].map(([x, y], i) => ({ shape: 'bulle', x, y: Y(y), w: 42, ar: 0.6, fill: SHAPE_FILLS[i], text: '' })),
  Rubans: () => [4, 34, 66, 98].map((y, i) => ({ shape: 'ruban', x: 50, y: Y(y), w: 84, ar: 0.26, fill: SHAPE_FILLS[i + 3], text: '' })),
};

export function ShapesPage({ ctx, side }) {
  const { addItem, setPlaced } = ctx;
  const pk = `shapes::${side}`;
  const [kind, setKind] = useState('nuage');
  const [fill, setFill] = useState(SHAPE_FILLS[0]);
  const [border, setBorder] = useState('solid');
  const applyT = (name) => setPlaced(pk, (cur) => [...cur, ...TEMPLATES[name]().map((s) => ({ id: uid(), kind: 'shape', border: 'solid', rot: 0, ...s }))]);
  return (
    <div className="pg-in">
      {side === 0 && <Head title="Formes & Blocs" sub="Écrivez au clavier ou au stylet dans chaque forme" />}
      <div className="stools">
        <span className="sl"><Sparkles size={13} /> Modèles</span>
        {Object.keys(TEMPLATES).map((t) => <button key={t} onClick={() => applyT(t)}>{t}</button>)}
      </div>
      <div className="stools">
        <span className="sl"><Sparkles size={13} /> Doodles</span>
        <button onClick={() => addItem(pk, { kind: 'text', text: 'Mon texte', fs: 10, w: 40, color: '#2b2430' })}>T Texte</button>
        {DOODLES.map((d) => (
          <button key={d.id} className="doodle-btn" title={d.name} aria-label={d.name} onClick={() => addItem(pk, { kind: 'doodle', ref: d.id, color: DOODLE_COLORS[0], w: 30 })}>
            <Doodle id={d.id} color="currentColor" />
          </button>
        ))}
      </div>
      <div className="stools">
        <span className="sl"><ShapesIcon size={13} /> Forme</span>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type de forme">{SHAPE_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        {SHAPE_FILLS.map((c) => <button key={c} className={'sw' + (fill === c ? ' on' : '')} style={{ background: c }} aria-label={`Couleur ${c}`} onClick={() => setFill(c)} />)}
        <select value={border} onChange={(e) => setBorder(e.target.value)} aria-label="Bordure"><option value="solid">continue</option><option value="dashed">pointillée</option></select>
        <button className="pri" onClick={() => addItem(pk, { kind: 'shape', shape: kind, fill, border, text: '', w: 40, ar: kind === 'ruban' ? 0.3 : 0.75 })}><Plus size={14} /> Insérer</button>
      </div>
    </div>
  );
}

// ---------------- STICKERS & AVATARS ----------------
export function StickerLibrary({ ctx, compact, onPick, onPinMood, initialTab = 'energie' }) {
  const { db, setDb, readImage } = ctx;
  const [tab, setTab] = useState(initialTab);
  const pick = (it) => { pushRecent(setDb, stickerSpec(db, it)); onPick(it); };
  const favKeys = new Set((db.stickerFav || []).map(specKey));
  const specCell = (sp, i) => {
    const it = resolveSpec(db, sp); if (!it) return null;
    const fav = favKeys.has(specKey(sp));
    return (
      <div key={tab + i} className="lib-cell">
        <button className={'lib-it spec ' + it.kind} onClick={() => pick(it)}><div className="spec-in"><ItemBody it={{ ...it, id: 'lib' + i }} editable={false} onPatch={() => {}} /></div></button>
        <button className="pin" aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => toggleFav(setDb, sp)}>{fav ? '★' : '☆'}</button>
      </div>
    );
  };
  const file = useRef(null);
  const tabs = [{ id: 'fav', name: '★ Favoris' }, { id: 'recent', name: '🕘 Récents' }, ...ALL_CATS.map((c) => ({ id: c.id, name: c.name })), { id: 'postit', name: 'Post-it' }, { id: 'deco', name: 'Trombones & Washi' }, { id: 'doodles', name: 'Doodles' }, { id: 'avatars', name: 'Avatars' }, { id: 'canva', name: 'Mes stickers Canva' }];
  const importPng = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    const added = [];
    for (const f of files) added.push({ id: uid(), src: await readImage(f, 600, 'image/webp') });
    setDb((x) => ({ ...x, custom: [...(x.custom || []), ...added] }));
    setTab('canva');
  };
  const cat = ALL_CATS.find((c) => c.id === tab);
  const tabsRef = useRef(null);
  useEffect(() => { const el = tabsRef.current?.querySelector(`[data-tab="${tab}"]`); const box = tabsRef.current; if (el && box) box.scrollLeft = el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2; }, [tab]);
  return (
    <div className={'lib' + (compact ? ' compact' : '')}>
      <div className="lib-tabs scroll" ref={tabsRef}>
        {tabs.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} data-tab={t.id} onClick={() => setTab(t.id)}>{t.name}</button>)}
      </div>
      <button className="import" onClick={() => file.current.click()}><Upload size={15} /> Importer mes stickers Canva (PNG)</button>
      <input ref={file} type="file" accept="image/png,image/*" multiple hidden onChange={importPng} />
      <div className="lib-grid">
        {tab === 'recent' && (db.stickerRecent || []).map(specCell)}
        {tab === 'recent' && !(db.stickerRecent || []).length && <p className="hint">Les stickers que vous collez s'affichent ici. Touchez ☆ pour en garder un dans vos favoris.</p>}
        {tab === 'fav' && (db.stickerFav || []).map(specCell)}
        {tab === 'fav' && !(db.stickerFav || []).length && <p className="hint">Pas encore de favoris : dans « Récents », touchez ☆ sur un sticker pour l'ajouter ici.</p>}
        {cat && cat.items.map((it) => (
          <div key={it.id} className="lib-cell">
            <button className="lib-it" onClick={() => pick(it.t ? { kind: 'badge', ref: it.id, w: 30 } : { kind: 'mood', ref: it.id, w: 24 })}>
              {it.t ? <Badge b={it} /> : <MoodSticker m={it} />}
            </button>
            {onPinMood && !it.t && <button className="pin" aria-label={`Épingler ${it.l} en humeur du jour`} onClick={() => onPinMood(it.id)}>📌</button>}
          </div>
        ))}
        {tab === 'postit' && POSTIT_SHAPES.flatMap((sh) => POSTIT_COLORS.slice(0, 6).map((c) => (
          <button key={sh.id + c} className="lib-it pi-cell" title={sh.name} aria-label={`Post-it ${sh.name}`} onClick={() => pick(postitItem(sh.id, c))}><PostIt it={{ shape: sh.id, fill: c }} editable={false} onText={() => {}} /></button>
        )))}
        {tab === 'deco' && DECOS.map((d) => (
          <button key={d.id} className="lib-it deco-cell" title={d.name} aria-label={d.name} onClick={() => pick(decoItem(d))}><Deco id={d.id} uid={'lib-' + d.id} /></button>
        ))}
        {tab === 'deco' && DECOS.filter((d) => d.id.startsWith('washi') || d.id.startsWith('trombone')).flatMap((d) => DECO_COLORS.filter((c) => c !== d.color).slice(0, 3).map((c) => (
          <button key={d.id + c} className="lib-it deco-cell" title={d.name} aria-label={d.name} onClick={() => pick(decoItem(d, c))}><Deco id={d.id} color={c} uid={'lib-' + d.id + c.slice(1)} /></button>
        )))}
        {tab === 'doodles' && DOODLES.map((d) => DOODLE_COLORS.slice(0, 2).map((c) => (
          <button key={d.id + c} className="lib-it" title={d.name} onClick={() => pick({ kind: 'doodle', ref: d.id, color: c, w: 30 })}><Doodle id={d.id} color={c} /></button>
        )))}
        {tab === 'avatars' && db.avatar?.photo && (
          <button className="lib-it av" onClick={() => pick({ kind: 'avatar', cfg: { ...db.avatar }, label: 'Moi', w: 22 })}>
            <Avatar cfg={db.avatar} /><span>Mon avatar</span>
          </button>
        )}
        {tab === 'avatars' && db.avatar?.photo && AVATAR_PRESETS.filter((a) => a.name !== 'Mon look').map((a) => {
          const c = { photo: db.avatar.photo, filter: db.avatar.filter || 0, bg: a.cfg.bg, expr: a.cfg.expr, glasses: a.cfg.glasses, extra: a.cfg.extra };
          return (
            <button key={'moi-' + a.name} className="lib-it av" onClick={() => pick({ kind: 'avatar', cfg: c, label: a.name, w: 22 })}>
              <Avatar cfg={c} /><span>Moi · {a.name}</span>
            </button>
          );
        })}
        {tab === 'avatars' && AVATAR_PRESETS.map((a) => (
          <button key={a.name} className="lib-it av" onClick={() => pick({ kind: 'avatar', cfg: a.cfg, label: a.name, w: 22 })}>
            <Avatar cfg={a.cfg} /><span>{a.name}</span>
          </button>
        ))}
        {tab === 'canva' && (db.custom || []).map((c) => (
          <div key={c.id} className="lib-cell">
            <button className="lib-it img" onClick={() => pick({ kind: 'image', src: c.src, w: 28 })}><img src={c.src} alt="Sticker importé" /></button>
            <button className="pin" aria-label="Supprimer de la bibliothèque" onClick={() => { if (window.confirm('Supprimer ce sticker de votre bibliothèque ?\nCeux déjà collés sur les pages restent en place.')) setDb((x) => ({ ...x, custom: x.custom.filter((y) => y.id !== c.id) })); }}><Trash2 size={13} /></button>
          </div>
        ))}
        {tab === 'canva' && !(db.custom || []).length && <p className="hint">Exportez votre planche Canva en PNG, puis importez-la ici : chaque image devient un sticker réutilisable.</p>}
        {tab === 'canva' && (db.custom || []).length > 0 && <p className="hint">{db.custom.length} sticker(s) enregistré(s) dans l'agenda. Touchez la corbeille pour en supprimer un.</p>}
      </div>
    </div>
  );
}

export function StickersLeft({ ctx }) {
  return (
    <div className="pg-in">
      <Head title="Stickers & Avatars" sub="Touchez un élément pour le coller sur la page de droite" />
      <StickerLibrary ctx={ctx} onPick={(it) => ctx.addItem('stickers::1', { ...it, x: 15 + Math.random() * 70, y: 80 + Math.random() * 10 })} />
    </div>
  );
}

const OPT_LABELS = { skin: 'Peau', hair: 'Coiffure', hairColor: 'Cheveux', eyeColor: 'Yeux', glasses: 'Lunettes', outfit: 'Tenue', expr: 'Expression', extra: 'Accessoire', jewel: 'Bijoux', bg: 'Fond', filter: 'Filtre' };

// Recadrage rond d'une photo : glisser pour placer, curseur pour zoomer -> JPEG 400x400
function PhotoCrop({ src, onDone, onCancel }) {
  const [img, setImg] = useState(null);
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef(null);
  const B = 260;
  React.useEffect(() => { const i = new Image(); i.onload = () => setImg(i); i.src = src; }, [src]);
  if (!img) return null;
  const base = B / Math.min(img.width, img.height), s = base * z;
  const w = img.width * s, h = img.height * s;
  const clamp = (p) => ({ x: Math.min(0, Math.max(B - w, p.x)), y: Math.min(0, Math.max(B - h, p.y)) });
  const p = clamp(pos.x === 0 && pos.y === 0 && !drag.started ? { x: (B - w) / 2, y: (B - h) * 0.15 } : pos);
  const done = () => {
    const c = document.createElement('canvas'); c.width = c.height = 400;
    const k = 400 / B;
    c.getContext('2d').drawImage(img, p.x * k, p.y * k, w * k, h * k);
    onDone(c.toDataURL('image/jpeg', 0.85));
  };
  return (
    <div className="modal">
      <div className="sheet small crop">
        <b>Placer ma photo</b>
        <div className="crop-box" style={{ width: B, height: B }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - p.x, y: e.clientY - p.y }; drag.started = true; }}
          onPointerMove={(e) => { if (drag.current) setPos(clamp({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })); }}
          onPointerUp={() => { drag.current = null; }}>
          <img src={src} alt="" draggable={false} style={{ width: w, height: h, transform: `translate(${p.x}px, ${p.y}px)` }} />
          <div className="crop-ring" /><div className="crop-eyes" />
        </div>
        <label className="help">Zoom <input type="range" min="1" max="4" step="0.01" value={z} onChange={(e) => { const nz = +e.target.value; const cx = B / 2 - p.x, cy = B / 2 - p.y, r = nz / z; drag.started = true; setPos(clamp({ x: B / 2 - cx * r, y: B / 2 - cy * r })); setZ(nz); }} /></label>
        <p className="help">Glissez la photo pour centrer le visage et placez les yeux sur la ligne pointillée (pour les lunettes).</p>
        <div className="sync-act">
          <button onClick={onCancel}>Annuler</button>
          <button className="pri" onClick={done}>Utiliser cette photo</button>
        </div>
      </div>
    </div>
  );
}
export function AvatarMaker({ ctx }) {
  const { db, setDb, addItem, date } = ctx;
  const cfg = db.avatar;
  const set = (k, v) => setDb((x) => ({ ...x, avatar: { ...x.avatar, [k]: v } }));
  const rand = () => setDb((x) => ({ ...x, avatar: Object.fromEntries(Object.entries(AVATAR_OPTIONS).map(([k, arr]) => [k, Math.floor(Math.random() * arr.length)])) }));
  const photoIn = useRef(null);
  const [raw, setRaw] = useState(null);
  const pickPhoto = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setRaw(await ctx.readImage(f, 1400, 'image/jpeg')); };
  return (
    <div className="pg-in maker-pg">
      <Label>Créateur d'avatar</Label>
      <div className="maker-act">
        <button className="pri" onClick={() => photoIn.current.click()}><ImageIcon size={14} /> {cfg.photo ? 'Changer ma photo' : 'Importer mon avatar (photo)'}</button>
        {cfg.photo && <button onClick={() => set('photo', undefined)}><X size={14} /> Revenir au dessin</button>}
        {!cfg.photo && db.myLook && <button onClick={() => setDb((x) => ({ ...x, avatar: { ...x.myLook } }))}><Smile size={14} /> Mon look</button>}
        {!cfg.photo && <button onClick={() => { setDb((x) => ({ ...x, myLook: { ...x.avatar } })); ctx.toast('Enregistré comme « Mon look » ✓'); }}>★ Garder comme mon look</button>}
      </div>
      <input ref={photoIn} type="file" accept="image/*" hidden onChange={pickPhoto} />
      {raw && <PhotoCrop src={raw} onCancel={() => setRaw(null)} onDone={(d) => { setDb((x) => ({ ...x, avatar: { ...x.avatar, photo: d, glasses: 0, extra: 0 } })); setRaw(null); ctx.toast('Avatar enregistré ✓'); }} />}
      <div className="maker">
        <div className="prev"><Avatar cfg={cfg} /></div>
        <div className="opts">
          {(cfg.photo ? PHOTO_KEYS.map((k) => [k, k === 'filter' ? Object.keys(PHOTO_FILTERS) : AVATAR_OPTIONS[k]]) : Object.entries(AVATAR_OPTIONS)).map(([k, arr]) => (
            <div key={k} className="opt">
              <span>{OPT_LABELS[k]}</span>
              <div>
                {arr.map((v, i) => (k === 'skin' || k === 'hairColor' || k === 'eyeColor' || k === 'bg')
                  ? <button key={i} className={'sw' + (cfg[k] === i ? ' on' : '')} style={{ background: v }} aria-label={`${OPT_LABELS[k]} ${i + 1}`} onClick={() => set(k, i)} />
                  : <button key={i} className={'chip' + ((cfg[k] ?? (k === 'filter' ? 0 : -1)) === i ? ' on' : '')} onClick={() => set(k, cfg.photo && k === 'expr' && cfg.expr === i ? undefined : i)}>{v}</button>)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="maker-act">
        <button onClick={rand}><Shuffle size={14} /> Au hasard</button>
        <button className="pri" onClick={() => addItem('stickers::1', { kind: 'avatar', cfg: { ...cfg }, w: 22, x: 15 + Math.random() * 70, y: 84 })}><Plus size={14} /> Coller ici</button>
        <button className="pri" onClick={() => { addItem(`day:${ymd(date)}:0`, { kind: 'avatar', cfg: { ...cfg }, w: 20, x: 82, y: 12 }); ctx.toast('Avatar ajouté à la page du jour'); }}><CalendarPlus size={14} /> Page du jour</button>
      </div>
      <div className="lbl small">Ma planche (déplacez librement)</div>
    </div>
  );
}

// ---------------- SYNCHRO ----------------
// Partage natif (feuille de partage Android / iPhone) : Gmail, Drive, Agenda…
export async function shareFile(filename, text, type, toast) {
  try {
    const file = new File([text], filename, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return true; }
  toast('Partage non disponible ici : utilisez Exporter');
  return false;
}
const canShareFiles = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.ics', { type: 'text/calendar' })] })); } catch { return false; } };

export function SyncLeft({ ctx }) {
  const { db, setDb, saveFile, toast } = ctx;
  const file = useRef(null);
  const blank = { id: null, title: '', date: ymd(ctx.date), start: '09:00', end: '10:00', allDay: false, location: '', acct: '', ecal: db.settings.lastCal || calsOf(db)[0].id, remind: '', url: '', rrule: '' };
  const [f, setF] = useState(blank);
  const tm = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const edit = (e) => { setF({ id: e.id, title: e.title, date: ymd(new Date(e.start)), start: tm(e.start), end: tm(e.end || e.start), allDay: !!e.allDay, location: e.location || '', acct: e.acct || '', ecal: e.ecal || '', remind: e.remind != null ? String(e.remind) : '', url: e.url || '', rrule: e.rrule || '' }); };
  const accts = googleAvailable() && readG().connected ? extras() : [];
  const upcoming = [...db.events].filter((e) => e.rrule || new Date(e.end || e.start) >= new Date(Date.now() - 864e5)).sort((a, b) => new Date(a.start) - new Date(b.start)).slice(0, 40);
  const onIcs = async (e) => {
    const fl = e.target.files?.[0]; e.target.value = '';
    if (!fl) return;
    const evs = parseICS(await fl.text());
    setDb((x) => { const ids = new Set(x.events.map((y) => y.id)); return { ...x, events: [...x.events, ...evs.filter((y) => !ids.has(y.id))] }; });
    toast(`${evs.length} événement(s) importé(s)`);
  };
  const add = () => {
    if (!f.title.trim()) return;
    const [y, m, d] = f.date.split('-').map(Number);
    const [sh, sm] = f.start.split(':').map(Number), [eh, em] = f.end.split(':').map(Number);
    const s = f.allDay ? new Date(y, m - 1, d) : new Date(y, m - 1, d, sh, sm);
    const en = f.allDay ? new Date(y, m - 1, d + 1) : new Date(y, m - 1, d, eh, em);
    if (f.url && !isUrl(f.url)) { toast('Lien de visio : collez l\'adresse complète (https://…)'); return; }
    const fields = { title: f.title.trim(), start: s.toISOString(), end: (en > s ? en : new Date(+s + 36e5)).toISOString(), allDay: f.allDay, location: f.location.trim(), ecal: f.ecal, url: f.url.trim(), remind: f.remind === '' ? null : +f.remind, rrule: f.rrule };
    if (f.id) {
      setDb((x) => ({ ...x, events: x.events.map((e) => (e.id === f.id ? { ...e, ...fields, ...(e.gid && !e.acct ? { dirty: true } : {}) } : e)) }));
      toast('Rendez-vous modifié ✓');
    } else {
      setDb((x) => ({ ...x, settings: { ...x.settings, lastCal: f.ecal }, events: [...x.events, { id: uid(), ...fields, desc: '', source: 'carnet', ...(f.acct ? { acct: f.acct } : {}) }] }));
      toast(f.remind !== '' ? `Événement ajouté · 🔔 ${remindLabel(f.remind)}` : 'Événement ajouté');
    }
    setF({ ...blank, ecal: f.ecal, date: f.date });
  };
  return (
    <div className="pg-in sync">
      <Head title="Synchro Agenda" sub="Google Agenda · Tablette Android · iPhone · Ordinateur (.ics)" />
      <GoogleBox ctx={ctx} />
      <div className="sync-act">
        <button onClick={() => file.current.click()}><Upload size={14} /> Importer un .ics</button>
        <button className="pri" onClick={() => saveFile('mon-agenda.ics', buildICS(db.events))}><Download size={14} /> Exporter tout en .ics</button>
        {canShareFiles() && <button onClick={() => shareFile('mon-agenda.ics', buildICS(db.events), 'text/calendar', toast)}><Share2 size={14} /> Partager (.ics)</button>}
      </div>
      <input ref={file} type="file" accept=".ics,text/calendar" hidden onChange={onIcs} />
      <div className="evform">
        <input className="hw" placeholder="Nouvel événement" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Date" />
        {!f.allDay && <><input type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} aria-label="Début" /><input type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} aria-label="Fin" /></>}
        {accts.length > 0 && (
          <select value={f.acct} onChange={(e) => setF({ ...f, acct: e.target.value })} aria-label="Compte Google">
            <option value="">{readG().mainEmail || 'Compte principal'}</option>
            {accts.map((em) => <option key={em} value={em}>{em}</option>)}
          </select>
        )}
        <label className="ck"><input type="checkbox" checked={f.allDay} onChange={(e) => setF({ ...f, allDay: e.target.checked })} /> Journée</label>
        <select value={f.ecal} onChange={(e) => setF({ ...f, ecal: e.target.value })} aria-label="Agenda" style={{ borderLeft: `6px solid ${calsOf(db).find((c) => c.id === f.ecal)?.color || '#ccc'}` }}>
          <option value="">Sans agenda</option>
          {calsOf(db).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={f.rcust || !isPreset(f.rrule) ? '__c' : f.rrule} onChange={(e) => setF({ ...f, rcust: e.target.value === '__c', rrule: e.target.value === '__c' ? (f.rrule || 'FREQ=MONTHLY;INTERVAL=3') : e.target.value })} aria-label="Répéter">{RRULES.map(([v, l]) => <option key={v} value={v}>🔁 {l}</option>)}<option value="__c">🔁 Personnaliser…</option></select>
        {(f.rcust || !isPreset(f.rrule)) && <RecurCustom inline value={f.rrule} start={f.date || f.start} allDay={f.allDay} onChange={(v) => setF({ ...f, rrule: v })} />}
        <select value={f.remind} onChange={(e) => setF({ ...f, remind: e.target.value })} aria-label="Rappel">{REMINDS.map(([v, l]) => <option key={v} value={v}>🔔 {l}</option>)}</select>
        <input className="hw" placeholder="📍 Adresse (ouvre le GPS)" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} aria-label="Adresse" />
        <input className="hw" type="url" placeholder="🎥 Lien visio (Meet, Zoom, Teams…)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} aria-label="Lien visio" />
        <button className="pri" onClick={add}>{f.id ? <><Check size={14} /> Enregistrer</> : <><Plus size={14} /> Ajouter</>}</button>
        {f.id && <button onClick={() => setF(blank)}>Annuler</button>}
      </div>
      <div className="lbl">Mes agendas</div>
      <CalManager ctx={ctx} />
      <div className="evlist">
        {upcoming.map((e) => (
          <div key={e.id} className="evi">
            <div className="d"><b>{new Date(e.start).getDate()}</b><span>{MONTHS_LONG[new Date(e.start).getMonth()].slice(0, 4)}</span></div>
            <button className="t ev-edit" onClick={() => edit(e)} title="Modifier (agenda, rappel, adresse, visio)"><b>{evColor(db, e) && <i className="cdot sm" style={{ background: evColor(db, e) }} />}{e.title}</b><span>{e.allDay ? 'Toute la journée' : `${fmtTime(e.start)} – ${fmtTime(e.end)}`}{e.rrule ? ` · 🔁 ${rruleLabel(e.rrule, e.start).toLowerCase()}` : ''}{e.remind != null ? ` · 🔔 ${remindLabel(e.remind)}` : ''}{e.location ? ` · ${e.location}` : ''}{e.source === 'ics' ? ' · importé' : e.source === 'google' ? ` · ${e.cal || 'Google'}` : ''}</span></button>
            {e.location && <a className="ib" href={mapsLink(e.location)} target="_blank" rel="noopener noreferrer" title="Itinéraire (GPS)" aria-label="Itinéraire">📍</a>}
            {isUrl(e.url) && <a className="ib" href={e.url.trim()} target="_blank" rel="noopener noreferrer" title="Rejoindre la visio" aria-label="Rejoindre la visio">🎥</a>}
            <a className="ib" href={googleLink(e)} target="_blank" rel="noopener noreferrer" title="Ajouter à Google Agenda" aria-label="Ajouter à Google Agenda"><CalendarPlus size={15} /></a>
            <button className="ib" title="Fichier .ics (iPhone)" aria-label="Fichier .ics pour iPhone" onClick={() => saveFile(`${e.title.replace(/[^\w\- ]+/g, '').trim() || 'evenement'}.ics`, buildICS([e]))}><Download size={15} /></button>
            <button className="ib" aria-label="Supprimer" onClick={() => setDb((x) => ({ ...(e.sched ? clearSchedSource(x, e.sched) : x), events: x.events.filter((y) => y.id !== e.id), gDel: e.gid ? [...(x.gDel || []), e.acct ? `acct:${e.acct}|${e.gid}` : e.calId ? `${e.calId}|${e.gid}` : e.gid] : x.gDel }))}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

const isAndroid = () => /Android/i.test(navigator.userAgent);
const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const HELP = {
  tablette: [
    ['Ajouter 1 événement', "touchez l'icône calendrier à côté de l'événement : l'appli Google Agenda (ou la page Google Agenda) s'ouvre avec l'événement prérempli, il suffit d'Enregistrer."],
    ['Envoyer tout le carnet', "touchez « Partager (.ics) » puis choisissez Gmail (envoyez-le-vous) ou Drive. Dans Gmail, ouvrez la pièce jointe et choisissez « Ajouter à l'agenda »."],
    ['Importer tout le fichier dans Google Agenda', "dans Chrome, ouvrez calendar.google.com, menu ⋮ › cochez « Version pour ordinateur », puis ⚙ Paramètres › Importer et exporter › Importer : choisissez mon-agenda.ics dans Téléchargements. (L'appli Google Agenda d'Android ne sait pas importer de fichier .ics.)"],
    ['Récupérer vos rendez-vous Google', "même page en version ordinateur › Exporter : un .zip arrive dans Téléchargements. Ouvrez-le avec l'appli Fichiers (Extraire), puis ici « Importer un .ics » et choisissez le fichier .ics extrait."],
    ['Vers l\'iPhone', "« Exporter JSON » sur la tablette, envoyez le fichier par mail, Drive ou Quick Share, puis « Importer JSON » sur l'iPhone. Même chose dans l'autre sens."],
  ],
  iphone: [
    ['Ajouter 1 événement', "l'icône calendrier ouvre Google Agenda ; la flèche ↓ crée un .ics que Calendrier iPhone propose d'ajouter."],
    ['Envoyer tout le carnet', "« Exporter tout en .ics » (ou Partager) puis « Ajouter tout » dans Calendrier."],
    ['Récupérer vos rendez-vous iCloud', "sur iCloud.com › Calendrier, partagez le calendrier en public et téléchargez le .ics, puis « Importer un .ics » ici."],
    ['Vers la tablette', "« Exporter JSON », envoyez le fichier (mail, Drive), puis « Importer JSON » sur la tablette."],
  ],
  ordinateur: [
    ['Google Agenda', "Paramètres › Importation et exportation › Exporter, puis « Importer un .ics » ici. Dans l'autre sens : Importer, et choisissez mon-agenda.ics."],
    ['Outlook / Apple Calendrier', "ouvrez simplement le fichier mon-agenda.ics exporté."],
  ],
};
function SyncHelp() {
  const [dev, setDev] = useState(() => (isAndroid() ? 'tablette' : isIOS() ? 'iphone' : 'ordinateur'));
  const tabs = [['tablette', 'Tablette Android', Tablet], ['iphone', 'iPhone', Smartphone], ['ordinateur', 'Ordinateur', Monitor]];
  return (
    <div className="synchelp">
      <div className="devtabs">
        {tabs.map(([id, l, I]) => <button key={id} className={dev === id ? 'on' : ''} onClick={() => setDev(id)}><I size={14} /> {l}</button>)}
      </div>
      <ol className="help steps">
        {HELP[dev].map(([t, d]) => <li key={t}><b>{t} :</b> {d}</li>)}
      </ol>
    </div>
  );
}

function GoogleBox({ ctx }) {
  const { gs, gSync, toast } = ctx;
  const [id, setId] = useState(clientId());
  const [, force] = useState(0);
  if (!googleAvailable()) return ctx.cs?.on
    ? <p className="help">☁️ <b>Synchro automatique active</b> : chaque modification est enregistrée toute seule dans ton compte Claude et arrive sur tes autres appareils ouverts dans Claude (téléphone, tablette) en quelques secondes. Aucune connexion à refaire.{ctx.cs.last ? ` Dernier enregistrement : ${new Date(ctx.cs.last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` : ''}</p>
    : <p className="help">La synchro Google fonctionne sur le site installé (adresse github.io). Ici, connecte-toi à Claude pour que le carnet s'enregistre et se synchronise tout seul.</p>;
  const g = readG();
  const last = g.lastSync ? new Date(g.lastSync).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : null;
  return (
    <div className="gbox">
      <p className="help">Un seul bouton synchronise vos rendez-vous avec <b>Google Agenda</b> et tout le carnet (notes, encre, stickers) entre tes appareils (tablette, téléphone, ordinateur), via ton compte Google.</p>
      {!GOOGLE_CLIENT_ID && (
        <label className="help">Identifiant client Google (réglage unique)
          <input value={id} placeholder="xxxx.apps.googleusercontent.com" onChange={(e) => setId(e.target.value)} onBlur={() => { writeG({ clientId: id.trim() }); force((n) => n + 1); }} />
        </label>
      )}
      <div className="sync-act">
        <button className="pri" disabled={gs.busy || !id.trim()} onClick={() => { writeG({ clientId: id.trim() }); gSync(); }}>
          {gs.busy ? <RefreshCw size={14} className="spin" /> : <Cloud size={14} />} {g.connected ? 'Synchroniser maintenant' : 'Se connecter à Google et synchroniser'}
        </button>
        {g.connected && <button onClick={() => { disconnect(); force((n) => n + 1); toast('Déconnecté de Google'); }}>Se déconnecter</button>}
      </div>
      {g.connected && (
        <div className="accts">
          {g.mainEmail && <p className="help">Compte principal : <b>{g.mainEmail}</b></p>}
          {extras().map((em) => (
            <p key={em} className="help">Autre compte : <b>{em}</b> <button className="ghost" onClick={() => { if (window.confirm(`Retirer ${em} ? Ses rendez-vous restent dans Google Agenda.`)) { removeAccount(em); ctx.setDb((x) => ({ ...x, events: x.events.filter((e) => e.acct !== em || !e.gid) })); force((n) => n + 1); } }}>Retirer</button></p>
          ))}
          <button disabled={gs.busy} onClick={async () => { try { const em = await addAccount(); toast(`${em} ajouté ✓`); force((n) => n + 1); gSync(); } catch (e) { toast(e.message); } }}><Plus size={14} /> Ajouter un autre compte Google</button>
          <div className="sync-act"><button className={ctx.db.settings.taskCal ? 'pri' : ''} aria-pressed={!!ctx.db.settings.taskCal} onClick={() => { const on = !ctx.db.settings.taskCal; ctx.setS({ taskCal: on }); toast(on ? 'Tes tâches du jour iront dans le widget ✓' : 'Tes tâches ne vont plus dans le widget'); }}><Check size={14} /> Tâches du jour dans le widget : {ctx.db.settings.taskCal ? 'oui' : 'non'}</button></div>
          <p className="help">Une seule ligne « Tâches 2/5 », avec le nom des tâches, est tenue à jour en haut de la journée dans ton Google Agenda. Le widget la lit.</p>
        </div>
      )}
      <p className="help">{gs.busy ? gs.step : last ? `Dernière synchro : ${last}` : 'Pas encore synchronisé sur cet appareil.'}</p>
    </div>
  );
}

export function SyncRight({ ctx }) {
  const { db, setDb, saveFile, toast, resetDemo } = ctx;
  const file = useRef(null);
  const [paste, setPaste] = useState('');
  const load = (txt) => {
    try {
      const d = JSON.parse(txt);
      if (!d || !d.settings || !d.days) throw new Error('format');
      ctx.importDb(d); toast('Carnet importé ✓'); setPaste('');
    } catch { toast('Fichier JSON non reconnu'); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(JSON.stringify(db)); toast('Carnet copié dans le presse-papiers'); } catch { toast('Copie refusée par le navigateur'); } };
  return (
    <div className="pg-in sync">
      <div className="lbl">Sauvegarde du carnet</div>
      <p className="help">Tout est enregistré automatiquement sur cet appareil. Pour une copie de secours, enregistrez un fichier sur la tablette (dossier Téléchargements) : « Importer JSON » le remet en place si besoin.</p>
      <button className="pri wide" onClick={() => { saveFile(`mon-carnet-${ymd(new Date())}.json`, JSON.stringify(db)); setDb((x) => ({ ...x, settings: { ...x.settings, lastBackup: new Date().toISOString() } })); toast('Copie enregistrée dans Téléchargements ✓'); }}>💾 Sauvegarder sur cet appareil</button>
      <p className="help">{db.settings.lastBackup ? `Dernière sauvegarde fichier : ${new Date(db.settings.lastBackup).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Aucune sauvegarde fichier pour le moment.'}</p>
      <div className="sync-act">
        <button className="pri" onClick={() => saveFile('mon-carnet.json', JSON.stringify(db))}><FileJson size={14} /> Exporter JSON</button>
        {canShareFiles() && <button onClick={() => shareFile('mon-carnet.json', JSON.stringify(db), 'application/json', toast)}><Share2 size={14} /> Partager</button>}
        <button onClick={copy}><Copy size={14} /> Copier</button>
        <button onClick={() => file.current.click()}><Upload size={14} /> Importer JSON</button>
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(await f.text()); }} />
      <textarea className="paste" placeholder="…ou collez ici le contenu JSON du carnet" value={paste} onChange={(e) => setPaste(e.target.value)} />
      {paste && <button className="pri wide" onClick={() => load(paste)}>Charger ce carnet</button>}
      <div className="lbl">Mode d'emploi</div>
      <SyncHelp />
      <button className="ghost" onClick={resetDemo}><RefreshCw size={14} /> Carnet vierge ou carnet d'exemple…</button>
      <p className="help" style={{ opacity: 0.6 }}>Version de l'appli : {typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'}</p>
    </div>
  );
}
