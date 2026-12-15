import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { MONTHS_LONG, FIRST, LAST } from './data.js';
import { uid, ymd, pad } from './ics.js';

// Budget mensuel : db.budget = { cats: [{ id, name, emoji, limit }], tx: [{ id, date, label, cat, amount, type, fixed }] }
export const DEFAULT_CATS = [
  { id: 'logement', name: 'Logement', emoji: '🏠', limit: 0 },
  { id: 'courses', name: 'Courses', emoji: '🛒', limit: 0 },
  { id: 'transport', name: 'Transport', emoji: '🚗', limit: 0 },
  { id: 'sante', name: 'Santé', emoji: '💊', limit: 0 },
  { id: 'loisirs', name: 'Loisirs & sorties', emoji: '🎉', limit: 0 },
  { id: 'shopping', name: 'Shopping & beauté', emoji: '🛍️', limit: 0 },
  { id: 'abonnements', name: 'Abonnements', emoji: '📱', limit: 0 },
  { id: 'epargne', name: 'Épargne', emoji: '🐷', limit: 0 },
  { id: 'divers', name: 'Divers', emoji: '✨', limit: 0 },
];
const getB = (db) => ({ cats: db.budget?.cats?.length ? db.budget.cats : DEFAULT_CATS, tx: db.budget?.tx || [] });
const eur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const num = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

// Opérations du mois + dépenses/revenus fixes recopiés automatiquement chaque mois
function monthTx(b, mk) {
  const own = b.tx.filter((t) => t.date.startsWith(mk));
  const fixed = b.tx.filter((t) => t.fixed && t.date.slice(0, 7) < mk && !(t.until && t.until < mk) && !own.some((o) => o.from === t.id));
  return [...own, ...fixed.map((t) => ({ ...t, id: t.id + '@' + mk, from: t.id, virtual: true, date: `${mk}-${t.date.slice(8, 10)}` }))]
    .sort((a, c) => a.date.localeCompare(c.date));
}

function MonthNav({ ctx }) {
  const d = ctx.date;
  const go = (k) => { const n = new Date(d.getFullYear(), d.getMonth() + k, 1); if (n >= new Date(FIRST.getFullYear(), FIRST.getMonth(), 1) && n <= LAST) ctx.go('budget', n); };
  return (
    <div className="pg-head">
      <button className="nav" onClick={() => go(-1)} aria-label="Mois précédent"><ChevronLeft size={18} /></button>
      <div className="ht"><div className="hw-title t">Budget</div><div className="s">{MONTHS_LONG[d.getMonth()]} {d.getFullYear()}</div></div>
      <button className="nav" onClick={() => go(1)} aria-label="Mois suivant"><ChevronRight size={18} /></button>
    </div>
  );
}

export function BudgetLeft({ ctx }) {
  const { db, setDb } = ctx;
  const b = getB(db), mk = monthKey(ctx.date);
  const tx = monthTx(b, mk);
  const inc = tx.filter((t) => t.type === 'in').reduce((a, t) => a + t.amount, 0);
  const out = tx.filter((t) => t.type !== 'in').reduce((a, t) => a + t.amount, 0);
  const [edit, setEdit] = useState(false);
  const setCats = (cats) => setDb((x) => ({ ...x, budget: { ...getB(x), cats } }));
  return (
    <div className="pg-in budget">
      <MonthNav ctx={ctx} />
      <div className="b-sum">
        <div><span>Revenus</span><b className="pos">{eur(inc)}</b></div>
        <div><span>Dépenses</span><b className="neg">{eur(out)}</b></div>
        <div className={inc - out >= 0 ? 'rest ok' : 'rest ko'}><span>Reste</span><b>{eur(inc - out)}</b></div>
      </div>
      <div className="lbl">Par catégorie {edit ? '' : '· plafond du mois'}</div>
      <div className="b-cats">
        {b.cats.map((c) => {
          const spent = tx.filter((t) => t.type !== 'in' && t.cat === c.id).reduce((a, t) => a + t.amount, 0);
          const pct = c.limit ? Math.min(100, (spent / c.limit) * 100) : 0;
          return (
            <div key={c.id} className="b-cat">
              {edit ? (
                <>
                  <input className="emo" value={c.emoji} onChange={(e) => setCats(b.cats.map((y) => (y.id === c.id ? { ...y, emoji: e.target.value } : y)))} aria-label="Emoji" />
                  <input className="nm" value={c.name} onChange={(e) => setCats(b.cats.map((y) => (y.id === c.id ? { ...y, name: e.target.value } : y)))} aria-label="Nom" />
                  <input className="lim" inputMode="decimal" value={c.limit || ''} placeholder="plafond €" onChange={(e) => setCats(b.cats.map((y) => (y.id === c.id ? { ...y, limit: num(e.target.value) } : y)))} aria-label="Plafond" />
                  <button className="ib" aria-label="Supprimer la catégorie" onClick={() => { if (window.confirm(`Supprimer la catégorie ${c.name} ?`)) setCats(b.cats.filter((y) => y.id !== c.id)); }}><Trash2 size={14} /></button>
                </>
              ) : (
                <>
                  <span className="emo">{c.emoji}</span>
                  <div className="bar-w">
                    <div className="row"><span>{c.name}</span><b className={c.limit && spent > c.limit ? 'neg' : ''}>{eur(spent)}{c.limit ? ` / ${eur(c.limit)}` : ''}</b></div>
                    {c.limit > 0 && <div className="bar"><div style={{ width: pct + '%', background: spent > c.limit ? '#d9534f' : pct > 80 ? '#e0a03b' : 'var(--accent)' }} /></div>}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="sync-act">
        <button onClick={() => setEdit(!edit)}>{edit ? 'Terminé' : 'Modifier catégories et plafonds'}</button>
        {edit && <button onClick={() => setCats([...b.cats, { id: uid(), name: 'Nouvelle catégorie', emoji: '💡', limit: 0 }])}><Plus size={14} /> Catégorie</button>}
      </div>
    </div>
  );
}

export function BudgetRight({ ctx }) {
  const { db, setDb, toast } = ctx;
  const b = getB(db), mk = monthKey(ctx.date);
  const tx = monthTx(b, mk);
  const today = new Date();
  const defDate = monthKey(today) === mk ? ymd(today) : `${mk}-01`;
  const [f, setF] = useState({ label: '', amount: '', cat: b.cats[1]?.id || b.cats[0]?.id, type: 'out', date: defDate, fixed: false });
  const add = () => {
    const amount = Math.abs(num(f.amount));
    if (!amount) { toast('Indiquez un montant'); return; }
    const t = { id: uid(), date: f.date.startsWith(mk) ? f.date : defDate, label: f.label.trim() || (f.type === 'in' ? 'Revenu' : (b.cats.find((c) => c.id === f.cat)?.name || 'Dépense')), cat: f.type === 'in' ? '' : f.cat, amount, type: f.type, ...(f.fixed ? { fixed: true } : {}) };
    setDb((x) => ({ ...x, budget: { ...getB(x), tx: [...getB(x).tx, t] } }));
    setF({ ...f, label: '', amount: '', fixed: false });
  };
  const remove = (t) => {
    if (t.virtual || t.fixed) {
      const base = t.virtual ? t.from : t.id;
      if (!window.confirm('Opération fixe : l\'arrêter à partir de ce mois-ci ? (les mois précédents restent)')) return;
      setDb((x) => ({ ...x, budget: { ...getB(x), tx: getB(x).tx.map((y) => (y.id === base ? (y.date.startsWith(mk) ? null : { ...y, until: prevMonth(mk) }) : y)).filter(Boolean) } }));
      return;
    }
    setDb((x) => ({ ...x, budget: { ...getB(x), tx: getB(x).tx.filter((y) => y.id !== t.id) } }));
  };
  const catOf = (id) => b.cats.find((c) => c.id === id);
  return (
    <div className="pg-in budget">
      <div className="lbl">Nouvelle opération</div>
      <div className="evform b-form">
        <div className="seg">
          <button className={f.type === 'out' ? 'on' : ''} onClick={() => setF({ ...f, type: 'out' })}>Dépense</button>
          <button className={f.type === 'in' ? 'on' : ''} onClick={() => setF({ ...f, type: 'in' })}>Revenu</button>
        </div>
        <input className="hw" placeholder={f.type === 'in' ? 'Salaire, CAF, vente…' : 'Libellé (facultatif)'} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
        <input className="amt" inputMode="decimal" placeholder="Montant €" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
        {f.type === 'out' && <select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })} aria-label="Catégorie">{b.cats.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select>}
        <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Date" />
        <label className="ck"><input type="checkbox" checked={f.fixed} onChange={(e) => setF({ ...f, fixed: e.target.checked })} /> Tous les mois</label>
        <button className="pri" onClick={add}><Plus size={14} /> Ajouter</button>
      </div>
      <div className="evlist">
        {!tx.length && <p className="help">Aucune opération ce mois-ci. Cochez « Tous les mois » pour le loyer, le salaire ou les abonnements : ils reviendront automatiquement.</p>}
        {tx.map((t) => (
          <div key={t.id} className="evi">
            <div className="d"><b>{+t.date.slice(8, 10)}</b><span>{MONTHS_LONG[+t.date.slice(5, 7) - 1].slice(0, 4)}</span></div>
            <div className="t"><b>{t.type === 'in' ? '💶' : catOf(t.cat)?.emoji || '•'} {t.label}</b><span>{t.type === 'in' ? 'Revenu' : catOf(t.cat)?.name || ''}{t.fixed || t.virtual ? ' · tous les mois' : ''}</span></div>
            <b className={t.type === 'in' ? 'pos' : 'neg'}>{t.type === 'in' ? '+' : '−'}{eur(t.amount)}</b>
            <button className="ib" aria-label="Supprimer" onClick={() => remove(t)}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
const prevMonth = (mk) => { const [y, m] = mk.split('-').map(Number); const d = new Date(y, m - 2, 1); return monthKey(d); };
