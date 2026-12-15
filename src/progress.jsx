import React, { useState } from 'react';
import { Check, X, Plus, Target } from 'lucide-react';
import { MONTHS_LONG } from './data.js';
import { uid, ymd, pad } from './ics.js';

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
  return rows.filter((r) => r.total);
}

export function ProgressModal({ ctx, onClose }) {
  const rows = collect(ctx.db, ctx.date);
  const groups = [...new Set(rows.map((r) => r.g))];
  const avg = (rs) => (rs.length ? Math.round(rs.reduce((a, r) => a + pctOf(r.done, r.total), 0) / rs.length) : 0);
  const all = avg(groups.map((g) => ({ done: avg(rows.filter((r) => r.g === g)), total: 100 })));
  const open = (r) => { const [v, d, sp, lid] = r.open; if (sp) ctx.setS(sp); if (lid) ctx.setListSel(lid); ctx.go(v, d || undefined); onClose(); };
  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet progress">
        <div className="dh"><b><Target size={16} /> Mes objectifs · vue globale</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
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
      </div>
    </div>
  );
}
