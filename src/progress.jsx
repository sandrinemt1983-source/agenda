import React, { useState } from 'react';
import { Check, X, Plus, Target, Trash2 } from 'lucide-react';
import { MONTHS_LONG } from './data.js';
import { uid, ymd, pad, parseYmd } from './ics.js';

// ---------------- POURCENTAGES D'AVANCEMENT ----------------
export const pctOf = (done, total) => (total ? Math.round((done / total) * 100) : 0);
export function Pct({ done, total, label }) {
  if (!total) return null;
  const p = pctOf(done, total);
  return (
    <span className={'pct' + (p === 100 ? ' full' : '')} title={`${done} sur ${total}`}>
      <span className="pbar"><i style={{ width: p + '%' }} /></span>{label ? `${label} ` : ''}{p} %
    </span>
  );
}

// Objectifs du mois en cases à cocher (reprend l'ancien texte ligne par ligne)
export const monthGoalItems = (notes) => notes.goalItems || (notes.goals || '').split('\n').map((t) => t.replace(/^[-•*\s]+/, '').trim()).filter(Boolean).map((text, i) => ({ id: 'g' + i, text, done: false }));
export function MonthGoals({ notes, setN }) {
  const items = monthGoalItems(notes);
  const [nt, setNt] = useState('');
  const set = (arr) => setN({ goalItems: arr, goals: arr.map((x) => x.text).join('\n') });
  const add = () => { if (!nt.trim()) return; set([...items, ...nt.split(';').map((t) => t.trim()).filter(Boolean).map((text) => ({ id: uid(), text, done: false }))]); setNt(''); };
  return (
    <div className="todos mgoal-list">
      {items.map((t) => (
        <div key={t.id} className={'todo' + (t.done ? ' done' : '')}>
          <button className="cb" aria-label="Cocher l'objectif" onClick={() => set(items.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}>{t.done && <Check size={12} strokeWidth={3} />}</button>
          <input className="hw" value={t.text} onChange={(e) => set(items.map((x) => (x.id === t.id ? { ...x, text: e.target.value } : x)))} aria-label="Objectif" />
          <button className="rm" aria-label="Supprimer l'objectif" onClick={() => set(items.filter((x) => x.id !== t.id))}><X size={12} /></button>
        </div>
      ))}
      <div className="todo add">
        <span className="cb"><Plus size={12} /></span>
        <input className="hw" placeholder="Ajouter un objectif…" value={nt} onChange={(e) => setNt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      </div>
    </div>
  );
}

// Étapes d'un objectif (vision board) : le pourcentage suit les cases cochées
export const goalPct = (it) => (it.steps?.length ? pctOf(it.steps.filter((s) => s.done).length, it.steps.length) : it.progress || 0);

// ---------------- VUE GLOBALE ----------------
function collect(db, date) {
  const y = date.getFullYear(), m = date.getMonth();
  const mk = `${y}-${pad(m + 1)}`, today = ymd(new Date());
  const rows = [];
  // objectifs du mois
  const goals = monthGoalItems((db.monthNotes || {})[mk] || {});
  rows.push({ g: 'Objectifs du mois', label: `${MONTHS_LONG[m]} ${y}`, done: goals.filter((x) => x.done).length, total: goals.length, open: ['month', date] });
  // to-do du mois (jours)
  let td = 0, tt = 0;
  Object.entries(db.days || {}).forEach(([k, d]) => { if (k.startsWith(mk) && d.todos) { tt += d.todos.length; td += d.todos.filter((x) => x.done).length; } });
  rows.push({ g: 'To-do', label: `Tâches de ${MONTHS_LONG[m].toLowerCase()}`, done: td, total: tt, open: ['day', date] });
  // habitudes du mois (jusqu'à aujourd'hui)
  const nDays = new Date(y, m + 1, 0).getDate();
  const keys = Array.from({ length: nDays }, (_, i) => `${mk}-${pad(i + 1)}`).filter((k) => k <= today);
  (db.habits || []).forEach((h) => rows.push({ g: 'Habitudes du mois', label: h.name, done: keys.filter((k) => h.checks?.[k]).length, total: keys.length, open: ['month', date] }));
  // objectifs des vision boards
  const boards = db.boards?.length ? db.boards : [{ id: '', name: 'Mon vision board' }];
  boards.forEach((b) => [0, 1].forEach((s) => (db.placed[`vision:${b.id}:${s}`] || []).filter((it) => it.kind === 'goal').forEach((it) => {
    const p = goalPct(it);
    rows.push({ g: 'Vision boards', label: `${it.title || 'Objectif'} · ${b.name}`, done: p, total: 100, pctOnly: true, open: ['vision', null, { visionCur: b.id }] });
  })));
  // listes
  (db.lists || []).forEach((l) => rows.push({ g: 'Listes', label: `${l.emoji || ''} ${l.name}`, done: l.items.filter((i) => i.done).length, total: l.items.length, open: ['lists', null, null, l.id] }));
  const w = weightStats(db.weight);
  if (w && w.pct != null) rows.push({ g: 'Poids', label: `${fmtKg(w.cur)} → objectif ${fmtKg(w.goal)}`, done: w.pct, total: 100, pctOnly: true, open: null });
  return rows.filter((r) => r.total);
}

// ---------------- SUIVI DU POIDS ----------------
const kgNum = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n > 20 && n < 400 ? Math.round(n * 10) / 10 : null; };
const fmtKg = (n) => (n == null ? '—' : `${String(n).replace('.', ',')} kg`);
export function weightStats(w) {
  if (!w || !w.start || !w.goal) return null;
  const log = [...(w.log || [])].sort((a, b) => a.date.localeCompare(b.date));
  const cur = log.length ? log[log.length - 1].kg : w.start;
  const span = w.start - w.goal;
  const pct = span ? Math.max(0, Math.min(100, Math.round(((w.start - cur) / span) * 100))) : 100;
  const prev = log.length > 1 ? log[log.length - 2].kg : w.start;
  const lastDate = log.length ? log[log.length - 1].date : null;
  return { log, cur, goal: w.goal, start: w.start, pct, diff: Math.round((cur - prev) * 10) / 10, lost: Math.round((w.start - cur) * 10) / 10, left: Math.round((cur - w.goal) * 10) / 10, lastDate };
}
function WeightChart({ w, st }) {
  const pts = [{ date: w.startDate || (st.log[0]?.date) || ymd(new Date()), kg: w.start }, ...st.log];
  if (pts.length < 2) return null;
  const t0 = +new Date(pts[0].date), t1 = Math.max(+new Date(pts[pts.length - 1].date), t0 + 864e5);
  const vals = [...pts.map((p) => p.kg), w.goal], lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
  const X = (d) => 8 + ((+new Date(d) - t0) / (t1 - t0)) * 284, Y = (kg) => 8 + ((hi - kg) / (hi - lo)) * 104;
  return (
    <svg viewBox="0 0 300 120" className="w-chart" role="img" aria-label="Courbe du poids">
      <line x1="8" x2="292" y1={Y(w.goal)} y2={Y(w.goal)} stroke="#5fb27a" strokeDasharray="4 3" />
      <text x="290" y={Y(w.goal) - 3} textAnchor="end" fontSize="8" fill="#3f8a55">objectif {fmtKg(w.goal)}</text>
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" points={pts.map((p) => `${X(p.date)},${Y(p.kg)}`).join(' ')} />
      {pts.map((p, i) => <circle key={i} cx={X(p.date)} cy={Y(p.kg)} r="2.6" fill="#fff" stroke="var(--accent)" strokeWidth="1.5" />)}
    </svg>
  );
}
function Weight({ ctx }) {
  const { db, setDb, toast } = ctx;
  const w = db.weight || {};
  const st = weightStats(w);
  const [kg, setKg] = useState(''); const [d, setD] = useState(ymd(new Date()));
  const setW = (p) => setDb((x) => ({ ...x, weight: { ...(x.weight || {}), ...p } }));
  const add = () => {
    const n = kgNum(kg); if (n == null) { toast('Indiquez un poids en kg (ex. 68,4)'); return; }
    setDb((x) => { const ww = x.weight || {}; const log = (ww.log || []).filter((e) => e.date !== d); return { ...x, weight: { ...ww, log: [...log, { id: uid(), date: d, kg: n }] } }; });
    setKg(''); setD(ymd(new Date())); toast('Pesée enregistrée ✓');
  };
  const daysSince = st?.lastDate ? Math.floor((Date.now() - +new Date(st.lastDate)) / 864e5) : null;
  return (
    <div className="weight">
      <div className="w-set">
        <label>Poids de départ<input inputMode="decimal" defaultValue={w.start ? String(w.start).replace('.', ',') : ''} placeholder="kg" onBlur={(e) => setW({ start: kgNum(e.target.value), startDate: w.startDate || ymd(new Date()) })} /></label>
        <label>Objectif<input inputMode="decimal" defaultValue={w.goal ? String(w.goal).replace('.', ',') : ''} placeholder="kg" onBlur={(e) => setW({ goal: kgNum(e.target.value) })} /></label>
        <label>Depuis le<input type="date" value={w.startDate || ''} onChange={(e) => setW({ startDate: e.target.value })} /></label>
      </div>
      {!st && <p className="help">Indiquez votre poids de départ et votre objectif, puis notez une pesée chaque semaine.</p>}
      {st && (
        <>
          <div className="p-all">
            <div className="p-ring" style={{ '--p': st.pct }}><span>{st.pct} %</span></div>
            <div>
              <b>{st.lost >= 0 ? `${fmtKg(st.lost)} de perdus` : `${fmtKg(-st.lost)} de pris`}</b>
              <p className="help">Actuel : {fmtKg(st.cur)} · encore {st.left > 0 ? fmtKg(st.left) : '0 kg'} avant l'objectif{st.log.length > 1 ? ` · dernière semaine : ${st.diff > 0 ? '+' : ''}${String(st.diff).replace('.', ',')} kg` : ''}</p>
              {st.left <= 0 && <p className="w-win">🎉 Objectif atteint !</p>}
            </div>
          </div>
          {daysSince != null && daysSince >= 7 && <p className="w-due">⚖️ C'est l'heure de la pesée de la semaine.</p>}
          <WeightChart w={w} st={st} />
        </>
      )}
      <div className="w-add">
        <input type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Date de la pesée" />
        <input inputMode="decimal" placeholder="Poids (kg)" value={kg} onChange={(e) => setKg(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Poids" />
        <button className="pri" onClick={add}><Plus size={14} /> Pesée</button>
      </div>
      <div className="w-log">
        {[...(st?.log || [])].reverse().map((e, i, arr) => {
          const prev = arr[i + 1]?.kg ?? w.start, df = Math.round((e.kg - prev) * 10) / 10;
          return (
            <div key={e.id} className="w-row">
              <span>{parseYmd(e.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <b>{fmtKg(e.kg)}</b>
              <span className={df > 0 ? 'neg' : 'pos'}>{df ? `${df > 0 ? '+' : ''}${String(df).replace('.', ',')}` : '='}</span>
              <button className="rm" aria-label="Supprimer la pesée" onClick={() => window.confirm('Supprimer cette pesée ?') && setDb((x) => ({ ...x, weight: { ...x.weight, log: x.weight.log.filter((y) => y.id !== e.id) } }))}><Trash2 size={13} /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProgressModal({ ctx, onClose }) {
  const rows = collect(ctx.db, ctx.date);
  const groups = [...new Set(rows.map((r) => r.g))];
  const avg = (rs) => (rs.length ? Math.round(rs.reduce((a, r) => a + pctOf(r.done, r.total), 0) / rs.length) : 0);
  const all = avg(groups.map((g) => ({ done: avg(rows.filter((r) => r.g === g)), total: 100 })));
  const [tab, setTab] = useState(ctx.db.settings.progTab || 'global');
  const pickTab = (t) => { setTab(t); ctx.setS({ progTab: t }); };
  const open = (r) => { if (!r.open) { pickTab('poids'); return; } const [v, d, sp, lid] = r.open; if (sp) ctx.setS(sp); if (lid) ctx.setListSel(lid); ctx.go(v, d || undefined); onClose(); };
  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet progress">
        <div className="dh"><b><Target size={16} /> Mes objectifs</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
        <div className="seg p-tabs"><button className={tab === 'global' ? 'on' : ''} onClick={() => pickTab('global')}>Vue globale</button><button className={tab === 'poids' ? 'on' : ''} onClick={() => pickTab('poids')}>⚖️ Poids</button></div>
        {tab === 'poids' ? <Weight ctx={ctx} /> : <>
        {!rows.length && <p className="help">Cochez des objectifs du mois, des tâches, des habitudes ou les étapes de vos objectifs du vision board : leur avancement apparaîtra ici.</p>}
        {rows.length > 0 && (
          <div className="p-all">
            <div className="p-ring" style={{ '--p': all }}><span>{all} %</span></div>
            <div>
              <b>Avancement global</b>
              <p className="help">Moyenne de tous vos suivis pour {MONTHS_LONG[ctx.date.getMonth()].toLowerCase()} {ctx.date.getFullYear()}.</p>
            </div>
          </div>
        )}
        <div className="p-list">
          {groups.map((g) => {
            const rs = rows.filter((r) => r.g === g);
            return (
              <div key={g} className="p-grp">
                <div className="p-h"><b>{g}</b><Pct done={avg(rs)} total={100} /></div>
                {rs.map((r, i) => (
                  <button key={i} className="p-row" onClick={() => open(r)}>
                    <span className="l">{r.label}</span>
                    <span className="n">{r.pctOnly ? '' : `${r.done}/${r.total}`}</span>
                    <Pct done={r.done} total={r.total} />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        </>}
      </div>
    </div>
  );
}
