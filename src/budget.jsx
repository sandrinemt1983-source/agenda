import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { subActive } from './plus.jsx';
import { ChevronLeft, ChevronRight, Plus, Trash2, X, ImagePlus, Pencil, Check } from 'lucide-react';
import { MONTHS_LONG, FIRST, LAST } from './data.js';
import { uid, ymd, pad } from './ics.js';

// Budget mensuel : db.budget = { cats: [{ id, name, emoji, limit }], tx: [{ id, date, label, cat, amount, type, fixed, until, day, from }] }
// fixed : revient chaque mois jusqu'à « until » (day = jour voulu quand le mois est trop court) ; from : remplace l'opération fixe d'origine pour ce mois-là seulement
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
// Image d'une catégorie : un emoji, ou une petite image perso (c.img, 160 px) qui se synchronise avec le carnet
const CAT_EMOJIS = ['🏠', '🔑', '💡', '🔥', '💧', '📶', '🛒', '🥖', '🍎', '🍽️', '☕', '🍕', '🚗', '⛽', '🚆', '🚌', '🚲', '✈️', '💊', '🩺', '🦷', '👓', '🧴', '💄',
  '💇‍♀️', '🛍️', '👗', '👟', '👜', '💍', '🎁', '🎉', '🎬', '🎮', '📚', '🎨', '🏋️‍♀️', '🧘‍♀️', '🏖️', '🏕️', '📱', '💻', '📺', '🎵', '👶', '🧸', '🎒', '🏫',
  '🐶', '🐱', '🌿', '🪴', '🧹', '🧺', '🛠️', '🛡️', '🏦', '💳', '🐷', '💰', '💶', '📈', '🧾', '📦', '❤️', '⭐', '✨', '🌸', '🎀', '☀️', '🌙', '🍷'];
export function CatIcon({ c, className = 'emo', onClick }) {
  const inner = c.img ? <img src={c.img} alt="" draggable={false} /> : (c.emoji || '•');
  return onClick ? <button type="button" className={className + ' cat-ic'} onClick={onClick} title="Changer l'image">{inner}</button> : <span className={className + ' cat-ic'}>{inner}</span>;
}
function CatPicker({ ctx, cat, onSet, onClose }) {
  const file = useRef(null);
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    try { const img = await ctx.readImage(f, 160, 'image/webp'); onSet({ img }); onClose(); } catch { ctx.toast('Image illisible'); }
  };
  return createPortal(
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet small catpick">
        <div className="dh"><b><CatIcon c={cat} /> {cat.name}</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
        <div className="cp-grid">
          {CAT_EMOJIS.map((e) => <button key={e} className={!cat.img && cat.emoji === e ? 'on' : ''} onClick={() => { onSet({ emoji: e, img: undefined }); onClose(); }}>{e}</button>)}
        </div>
        <div className="cp-act">
          <button className="pri" onClick={() => file.current.click()}><ImagePlus size={15} /> Mon image (photo, sticker…)</button>
          {cat.img && <button onClick={() => { onSet({ img: undefined }); onClose(); }}>Revenir à l'emoji</button>}
          <label className="cp-own">Autre emoji : <input maxLength={4} value={cat.img ? '' : cat.emoji || ''} onChange={(e) => e.target.value && onSet({ emoji: e.target.value, img: undefined })} aria-label="Autre emoji" /></label>
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
      </div>
    </div>, document.querySelector('.app') || document.body);
}

const getB = (db) => ({ ...(db.budget || {}), cats: db.budget?.cats?.length ? db.budget.cats : DEFAULT_CATS, tx: db.budget?.tx || [] });
const eur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const num = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

// Opérations du mois + dépenses/revenus fixes recopiés automatiquement chaque mois
function monthTx(b, mk) {
  const inMonth = b.tx.filter((t) => t.date.startsWith(mk));
  const own = inMonth.filter((t) => !(t.fixed && inMonth.some((o) => o.from === t.id)));
  const fixed = b.tx.filter((t) => t.fixed && t.date.slice(0, 7) < mk && !(t.until && t.until < mk) && !inMonth.some((o) => o.from === t.id));
  const last = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();
  const subCat = b.cats.some((c) => c.id === 'abonnements') ? 'abonnements' : (b.cats.find((c) => /abonn/i.test(c.name))?.id || b.cats[b.cats.length - 1]?.id);
  // abonnements (Suivis › Abonnements) : comptés le jour du prélèvement
  const subs = (b.subs || []).filter((s) => subActive(s, mk)).map((s) => ({ id: 'sub-' + s.id + '@' + mk, sub: s.id, virtual: true, type: 'out', cat: subCat, label: s.name, amount: s.amount, date: `${mk}-${pad(Math.min(s.day || 1, last))}` }));
  return [...own, ...fixed.map((t) => ({ ...t, id: t.id + '@' + mk, from: t.id, virtual: true, date: `${mk}-${pad(Math.min(t.day || +t.date.slice(8, 10), last))}` })), ...subs]
    .sort((a, c) => a.date.localeCompare(c.date));
}
// Modifie une opération affichée dans le mois mk. p = { label, cat, amount, date }
// all (opérations fixes et abonnements) : à partir de ce mois-ci ; sinon, ce mois-ci seulement. Les mois précédents ne changent jamais.
export function editTx(b, t, mk, p, all) {
  const day = +p.date.slice(8, 10);
  if (t.sub) {
    const s = b.subs.find((x) => x.id === t.sub); if (!s) return b;
    const n = { ...s, name: p.label, amount: p.amount, day: p.date === t.date ? s.day : day };
    if (s.start && s.start >= mk) return { ...b, subs: b.subs.map((x) => (x.id === s.id ? n : x)) };
    return { ...b, subs: b.subs.flatMap((x) => (x.id === s.id ? [{ ...s, end: prevMonth(mk) }, { ...n, id: uid(), start: mk }] : [x])) };
  }
  const base = t.fixed && b.tx.find((x) => x.id === (t.virtual ? t.from : t.id));
  if (!base) return { ...b, tx: b.tx.map((x) => (x.id === t.id ? { ...x, ...p } : x)) };
  if (!all) {
    const { fixed, until, day: _, ...one } = base;
    return { ...b, tx: [...b.tx, { ...one, ...p, id: uid(), from: base.id }] };
  }
  const n = { ...base, ...p, day: p.date === t.date ? base.day || +base.date.slice(8, 10) : day };
  if (!t.virtual) return { ...b, tx: b.tx.map((x) => (x.id === base.id ? n : x)) };
  n.id = uid();
  return { ...b, tx: [...b.tx.map((x) => (x.id === base.id ? { ...x, until: prevMonth(mk) } : x.from === base.id && x.date.slice(0, 7) >= mk ? { ...x, from: n.id } : x)), n] };
}
// Totaux d'une année (rétrospective)
export function yearMoney(db, y) {
  const b = getB(db); let inc = 0, out = 0; const cat = {};
  for (let m = 1; m <= 12; m++) for (const t of monthTx(b, `${y}-${pad(m)}`)) { if (t.type === 'in') inc += t.amount; else { out += t.amount; cat[t.cat] = (cat[t.cat] || 0) + t.amount; } }
  const top = Object.entries(cat).sort((a, c) => c[1] - a[1])[0];
  const tc = top && b.cats.find((c) => c.id === top[0]);
  return { inc, out, topCat: tc ? `${tc.emoji} ${tc.name}` : '' };
}

function MonthNav({ ctx, year }) {
  const d = ctx.date;
  const go = (k) => { const n = year ? new Date(d.getFullYear() + k, d.getMonth(), 1) : new Date(d.getFullYear(), d.getMonth() + k, 1); if (n >= new Date(FIRST.getFullYear(), FIRST.getMonth(), 1) && n <= LAST) ctx.go('budget', n); };
  return (
    <div className="pg-head">
      <button className="nav" onClick={() => go(-1)} aria-label={year ? 'Année précédente' : 'Mois précédent'}><ChevronLeft size={18} /></button>
      <div className="ht"><div className="hw-title t">Budget</div><div className="s">{year ? `Année ${d.getFullYear()}` : `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`}</div></div>
      <button className="nav" onClick={() => go(1)} aria-label={year ? 'Année suivante' : 'Mois suivant'}><ChevronRight size={18} /></button>
    </div>
  );
}

function MonthLeftB({ ctx }) {
  const { db, setDb } = ctx;
  const b = getB(db), mk = monthKey(ctx.date);
  const tx = monthTx(b, mk);
  const inc = tx.filter((t) => t.type === 'in').reduce((a, t) => a + t.amount, 0);
  const out = tx.filter((t) => t.type !== 'in').reduce((a, t) => a + t.amount, 0);
  const [edit, setEdit] = useState(false), [picking, setPicking] = useState(null);
  const setCats = (cats) => setDb((x) => ({ ...x, budget: { ...getB(x), cats } }));
  const patchCat = (id, p) => setDb((x) => ({ ...x, budget: { ...getB(x), cats: getB(x).cats.map((y) => (y.id === id ? { ...y, ...p } : y)) } }));
  const pc = picking && b.cats.find((c) => c.id === picking);
  return (
    <div className="pg-in budget">
      <MonthNav ctx={ctx} />
      <ModeSeg ctx={ctx} />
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
                  <CatIcon c={c} onClick={() => setPicking(c.id)} />
                  <input className="nm" value={c.name} onChange={(e) => setCats(b.cats.map((y) => (y.id === c.id ? { ...y, name: e.target.value } : y)))} aria-label="Nom" />
                  <input className="lim" inputMode="decimal" value={c.limit || ''} placeholder="plafond €" onChange={(e) => setCats(b.cats.map((y) => (y.id === c.id ? { ...y, limit: num(e.target.value) } : y)))} aria-label="Plafond" />
                  <button className="ib" aria-label="Supprimer la catégorie" onClick={() => { if (window.confirm(`Supprimer la catégorie ${c.name} ?`)) setCats(b.cats.filter((y) => y.id !== c.id)); }}><Trash2 size={14} /></button>
                </>
              ) : (
                <>
                  <CatIcon c={c} onClick={() => setPicking(c.id)} />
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
      {pc && <CatPicker ctx={ctx} cat={pc} onSet={(p) => patchCat(pc.id, p)} onClose={() => setPicking(null)} />}
    </div>
  );
}

// Panneau « Modifier » sous une opération : rien n'est enregistré avant OK
function TxEdit({ ctx, b, t, mk, onClose }) {
  const [f, setF] = useState({ label: t.label, amount: String(t.amount).replace('.', ','), date: t.date, cat: t.cat });
  const [all, setAll] = useState(false);
  const base = t.fixed && !t.virtual ? t : null;
  // une opération qui revient chaque mois reste dans son mois ; seule sa toute première échéance peut être déplacée
  const free = !t.sub && !t.from && (!t.fixed || (base && !base.until && all));
  const last = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();
  const min = free ? ymd(FIRST) : `${mk}-01`, max = free ? ymd(LAST) : `${mk}-${pad(last)}`;
  const save = () => {
    const amount = Math.abs(num(f.amount));
    if (!amount) { ctx.toast('Indiquez un montant'); return; }
    if (!f.date) { ctx.toast('Indiquez une date'); return; }
    if (f.date < min || f.date > max) { ctx.toast(free ? 'Date en dehors de l\'agenda' : `Choisissez une date en ${MONTHS_LONG[+mk.slice(5, 7) - 1].toLowerCase()}`); return; }
    const p = { label: f.label.trim() || t.label, amount, date: f.date, cat: f.cat };
    ctx.setDb((x) => ({ ...x, budget: editTx(getB(x), t, mk, p, all) }));
    ctx.toast(f.date.startsWith(mk) ? 'Opération modifiée ✓' : `Opération déplacée en ${MONTHS_LONG[+f.date.slice(5, 7) - 1].toLowerCase()} ${f.date.slice(0, 4)} ✓`);
    onClose();
  };
  const ok = (e) => e.key === 'Enter' && save();
  return (
    <div className="l-edit b-edit">
      <label>Montant €<input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} onKeyDown={ok} /></label>
      <label>Date<input type="date" min={min} max={max} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
      <label>Libellé<input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} onKeyDown={ok} /></label>
      {t.type !== 'in' && !t.sub && <label>Catégorie<select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}>{b.cats.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select></label>}
      {t.fixed && (
        <div className="b-scope">
          <button className={all ? '' : 'on'} onClick={() => setAll(false)}>Ce mois-ci seulement</button>
          <button className={all ? 'on' : ''} onClick={() => setAll(true)}>À partir de ce mois-ci</button>
        </div>
      )}
      {t.sub && <p className="help">Abonnement : le changement s'applique à partir de ce mois-ci, les mois précédents ne bougent pas.</p>}
      <div className="b-ok"><button className="pri" onClick={save}><Check size={14} /> OK</button><button onClick={onClose}>Annuler</button></div>
    </div>
  );
}

function MonthRightB({ ctx }) {
  const { db, setDb, toast } = ctx;
  const b = getB(db), mk = monthKey(ctx.date);
  const tx = monthTx(b, mk);
  const today = new Date();
  const defDate = monthKey(today) === mk ? ymd(today) : `${mk}-01`;
  const [f, setF] = useState({ label: '', amount: '', cat: b.cats[1]?.id || b.cats[0]?.id, type: 'out', date: defDate, fixed: false });
  const [edit, setEdit] = useState(null);
  const add = () => {
    const amount = Math.abs(num(f.amount));
    if (!amount) { toast('Indiquez un montant'); return; }
    const t = { id: uid(), date: f.date.startsWith(mk) ? f.date : defDate, label: f.label.trim() || (f.type === 'in' ? 'Revenu' : (b.cats.find((c) => c.id === f.cat)?.name || 'Dépense')), cat: f.type === 'in' ? '' : f.cat, amount, type: f.type, ...(f.fixed ? { fixed: true } : {}) };
    setDb((x) => ({ ...x, budget: { ...getB(x), tx: [...getB(x).tx, t] } }));
    setF({ ...f, label: '', amount: '', fixed: false });
  };
  const remove = (t) => {
    if (t.sub) { ctx.toast('Abonnement : résiliez-le dans Suivis › Abonnements'); return; }
    if (t.virtual || t.fixed) {
      const base = t.virtual ? t.from : t.id;
      if (!window.confirm('Opération fixe : l\'arrêter à partir de ce mois-ci ? (les mois précédents restent)')) return;
      setDb((x) => ({ ...x, budget: { ...getB(x), tx: getB(x).tx.map((y) => (y.id === base ? (y.date.startsWith(mk) ? null : { ...y, until: prevMonth(mk) }) : y.from === base && y.date.slice(0, 7) >= mk ? null : y)).filter(Boolean) } }));
      return;
    }
    setDb((x) => ({ ...x, budget: { ...getB(x), tx: getB(x).tx.filter((y) => y.id !== t.id) } }));
    if (t.from && b.tx.some((y) => y.id === t.from)) toast('Modification de ce mois annulée : le montant habituel est de retour');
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
          <React.Fragment key={t.id}>
          <div className="evi">
            <div className="d"><b>{+t.date.slice(8, 10)}</b><span>{MONTHS_LONG[+t.date.slice(5, 7) - 1].slice(0, 4)}</span></div>
            <div className="t"><b>{t.type === 'in' ? '💶' : catOf(t.cat) ? <CatIcon c={catOf(t.cat)} className="emo-s" /> : '•'} {t.label}</b><span>{t.type === 'in' ? 'Revenu' : catOf(t.cat)?.name || ''}{t.sub ? ' · abonnement' : t.fixed ? ' · tous les mois' : t.from ? ' · modifié ce mois-ci' : ''}</span></div>
            <b className={t.type === 'in' ? 'pos' : 'neg'}>{t.type === 'in' ? '+' : '−'}{eur(t.amount)}</b>
            <button className="ib" aria-label="Modifier l'opération" title="Modifier" onClick={() => setEdit(edit === t.id ? null : t.id)}><Pencil size={15} /></button>
            <button className="ib" aria-label="Supprimer l'opération" onClick={() => remove(t)}><Trash2 size={15} /></button>
          </div>
          {edit === t.id && <TxEdit ctx={ctx} b={b} t={t} mk={mk} onClose={() => setEdit(null)} />}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
const prevMonth = (mk) => { const [y, m] = mk.split('-').map(Number); const d = new Date(y, m - 2, 1); return monthKey(d); };

// ---------------- PRÉVISIONNEL & BILAN DE L'ANNÉE ----------------
const MODES = [['mois', 'Mois'], ['prev', 'Prévisionnel'], ['annee', "Bilan de l'année"]];
const modeOf = (db) => db.settings.budgetView || 'mois';
function ModeSeg({ ctx }) {
  const m = modeOf(ctx.db);
  return (
    <div className="seg b-mode">
      {MODES.map(([k, l]) => <button key={k} className={m === k ? 'on' : ''} onClick={() => ctx.setDb((x) => ({ ...x, settings: { ...x.settings, budgetView: k } }))}>{l}</button>)}
    </div>
  );
}
export function BudgetLeft({ ctx }) { const m = modeOf(ctx.db); return m === 'prev' ? <PlanLeft ctx={ctx} /> : m === 'annee' ? <YearLeft ctx={ctx} /> : <MonthLeftB ctx={ctx} />; }
export function BudgetRight({ ctx }) { const m = modeOf(ctx.db); return m === 'prev' ? <PlanRight ctx={ctx} /> : m === 'annee' ? <YearRight ctx={ctx} /> : <MonthRightB ctx={ctx} />; }

// Chiffres de chaque mois de l'année (les opérations fixes comptent dans chaque mois)
function yearData(b, y) {
  const now = new Date();
  const done = y < now.getFullYear() ? 12 : y > now.getFullYear() ? 0 : now.getMonth() + 1; // mois écoulés (mois en cours inclus)
  const months = Array.from({ length: 12 }, (_, i) => {
    const tx = monthTx(b, `${y}-${pad(i + 1)}`);
    const inc = tx.filter((t) => t.type === 'in').reduce((a, t) => a + t.amount, 0);
    const out = tx.filter((t) => t.type !== 'in').reduce((a, t) => a + t.amount, 0);
    const cat = {}; tx.filter((t) => t.type !== 'in').forEach((t) => { cat[t.cat] = (cat[t.cat] || 0) + t.amount; });
    return { i, inc, out, cat, past: i < done };
  });
  const real = months.filter((m) => m.past);
  const sum = (arr, f) => arr.reduce((a, m) => a + f(m), 0);
  return { months, done, inc: sum(real, (m) => m.inc), out: sum(real, (m) => m.out), catReal: (id) => sum(real, (m) => m.cat[id] || 0) };
}
// Champ montant : garde ce qui est tapé (virgule comprise) tant qu'on écrit
function NumIn({ value, onChange, ...rest }) {
  const [txt, setTxt] = useState(null);
  return <input inputMode="decimal" {...rest} value={txt ?? (value || '')} onFocus={() => setTxt(value ? String(value).replace('.', ',') : '')} onBlur={() => setTxt(null)} onChange={(e) => { setTxt(e.target.value); onChange(num(e.target.value)); }} />;
}
const planOf = (b) => ({ inc: b.planInc || 0, out: b.cats.reduce((a, c) => a + (c.limit || 0), 0) });

function PlanLeft({ ctx }) {
  const { db, setDb } = ctx;
  const b = getB(db), y = ctx.date.getFullYear(), p = planOf(b);
  const setB = (patch) => setDb((x) => ({ ...x, budget: { ...getB(x), ...patch } }));
  const setLim = (id, v) => setDb((x) => ({ ...x, budget: { ...getB(x), cats: getB(x).cats.map((c) => (c.id === id ? { ...c, limit: v } : c)) } }));
  return (
    <div className="pg-in budget">
      <MonthNav ctx={ctx} year />
      <ModeSeg ctx={ctx} />
      <p className="help">Indiquez ce que vous prévoyez chaque mois. Les montants prévus servent aussi de plafonds dans la vue « Mois ».</p>
      <div className="b-plan">
        <div className="pr head"><span /><span>par mois</span><span>sur l'année</span></div>
        <div className="pr inc"><span>💶 Revenus prévus</span>
          <NumIn value={b.planInc} placeholder="0 €" aria-label="Revenus prévus par mois" onChange={(v) => setB({ planInc: v })} />
          <b className="pos">{eur(p.inc * 12)}</b></div>
        {b.cats.map((c) => (
          <div key={c.id} className="pr"><span>{c.emoji} {c.name}</span>
            <NumIn value={c.limit} placeholder="0 €" aria-label={`Prévu pour ${c.name}`} onChange={(v) => setLim(c.id, v)} />
            <b>{eur((c.limit || 0) * 12)}</b></div>
        ))}
      </div>
      <div className="b-sum">
        <div><span>Dépenses prévues</span><b className="neg">{eur(p.out)}<small> /mois</small></b></div>
        <div className={p.inc - p.out >= 0 ? 'rest ok' : 'rest ko'}><span>Reste prévu</span><b>{eur(p.inc - p.out)}<small> /mois</small></b></div>
        <div className={p.inc - p.out >= 0 ? 'rest ok' : 'rest ko'}><span>Sur {y}</span><b>{eur((p.inc - p.out) * 12)}</b></div>
      </div>
    </div>
  );
}

function PlanRight({ ctx }) {
  const b = getB(ctx.db), y = ctx.date.getFullYear(), p = planOf(b), Y = yearData(b, y), n = Y.done;
  if (!n) return (<div className="pg-in budget"><div className="lbl">Prévu / réel {y}</div><p className="help">L'année {y} n'a pas encore commencé : la comparaison avec le réel apparaîtra au fil des mois.</p></div>);
  const proj = (v) => (v / n) * 12;
  const row = (label, plan, real, isInc) => {
    const diff = real - plan, bad = isInc ? diff < 0 : diff > 0;
    const pct = plan ? Math.min(100, (real / plan) * 100) : 0;
    return (
      <div className="b-cat" key={label}>
        <div className="bar-w">
          <div className="row"><span>{label}</span><b>{eur(real)} <small>/ {eur(plan)} prévu</small></b></div>
          {plan > 0 && <div className="bar"><div style={{ width: pct + '%', background: bad ? '#d9534f' : 'var(--accent)' }} /></div>}
          {plan > 0 && Math.abs(diff) >= 1 && <small className={bad ? 'neg' : 'pos'}>{diff > 0 ? '+' : '−'}{eur(Math.abs(diff))} {isInc ? (diff > 0 ? 'de plus que prévu' : 'de moins que prévu') : (diff > 0 ? 'de dépassement' : "d'économie")}</small>}
        </div>
      </div>
    );
  };
  return (
    <div className="pg-in budget">
      <div className="lbl">Prévu / réel · {n === 12 ? `toute l'année ${y}` : `janvier à ${MONTHS_LONG[n - 1].toLowerCase()} ${y}`}</div>
      <div className="b-cats">
        {row('💶 Revenus', p.inc * n, Y.inc, true)}
        {row('💸 Dépenses totales', p.out * n, Y.out, false)}
        {b.cats.map((c) => row(`${c.emoji} ${c.name}`, (c.limit || 0) * n, Y.catReal(c.id), false))}
      </div>
      {n < 12 && (
        <div className="b-proj">
          <b>Projection fin {y}</b> (au rythme actuel) : revenus {eur(proj(Y.inc))}, dépenses {eur(proj(Y.out))}, reste <b className={proj(Y.inc - Y.out) >= 0 ? 'pos' : 'neg'}>{eur(proj(Y.inc - Y.out))}</b>
          {p.inc || p.out ? <> · prévu : {eur((p.inc - p.out) * 12)}</> : null}
        </div>
      )}
    </div>
  );
}

function YearLeft({ ctx }) {
  const b = getB(ctx.db), y = ctx.date.getFullYear(), Y = yearData(b, y);
  const max = Math.max(1, ...Y.months.map((m) => Math.max(m.inc, m.out)));
  return (
    <div className="pg-in budget">
      <MonthNav ctx={ctx} year />
      <ModeSeg ctx={ctx} />
      <div className="b-sum">
        <div><span>Revenus</span><b className="pos">{eur(Y.inc)}</b></div>
        <div><span>Dépenses</span><b className="neg">{eur(Y.out)}</b></div>
        <div className={Y.inc - Y.out >= 0 ? 'rest ok' : 'rest ko'}><span>Reste / épargne</span><b>{eur(Y.inc - Y.out)}</b></div>
      </div>
      {Y.done > 0 && Y.done < 12 && <p className="help">Bilan de janvier à {MONTHS_LONG[Y.done - 1].toLowerCase()}. Les mois à venir (en gris) ne montrent que les opérations fixes prévues.</p>}
      {!Y.done && <p className="help">Année à venir : seules les opérations fixes sont affichées.</p>}
      <div className="b-year">
        {Y.months.map((m) => (
          <button key={m.i} className={'ym' + (m.past ? '' : ' fut')} onClick={() => { ctx.setDb((x) => ({ ...x, settings: { ...x.settings, budgetView: 'mois' } })); ctx.go('budget', new Date(y, m.i, 1)); }}>
            <span className="mn">{MONTHS_LONG[m.i].slice(0, 4)}</span>
            <span className="bars"><i className="bi" style={{ width: (m.inc / max) * 100 + '%' }} /><i className="bo" style={{ width: (m.out / max) * 100 + '%' }} /></span>
            <b className={m.inc - m.out >= 0 ? 'pos' : 'neg'}>{eur(m.inc - m.out)}</b>
          </button>
        ))}
      </div>
      <p className="legend"><i className="bi" /> revenus <i className="bo" /> dépenses · touchez un mois pour l'ouvrir</p>
    </div>
  );
}

function YearRight({ ctx }) {
  const b = getB(ctx.db), y = ctx.date.getFullYear(), Y = yearData(b, y);
  const cats = b.cats.map((c) => ({ ...c, real: Y.catReal(c.id) })).sort((a, c) => c.real - a.real);
  const n = Math.max(1, Y.done);
  const best = Y.months.filter((m) => m.past && (m.inc || m.out)).sort((a, c) => (c.inc - c.out) - (a.inc - a.out));
  return (
    <div className="pg-in budget">
      <div className="lbl">Dépenses par catégorie · {y}</div>
      <div className="b-cats">
        {cats.map((c) => {
          const pct = Y.out ? (c.real / Y.out) * 100 : 0;
          return (
            <div key={c.id} className="b-cat">
              <CatIcon c={c} />
              <div className="bar-w">
                <div className="row"><span>{c.name}</span><b>{eur(c.real)} <small>{Math.round(pct)} %</small></b></div>
                <div className="bar"><div style={{ width: pct + '%', background: 'var(--accent)' }} /></div>
                {c.real > 0 && <small>≈ {eur(c.real / n)} par mois{c.limit ? ` · prévu ${eur(c.limit)}` : ''}</small>}
              </div>
            </div>
          );
        })}
      </div>
      {Y.done > 0 && (
        <div className="b-proj">
          Moyenne par mois : revenus {eur(Y.inc / n)}, dépenses {eur(Y.out / n)}.
          {best.length > 1 && <> Meilleur mois : <b>{MONTHS_LONG[best[0].i]}</b>, mois le plus serré : <b>{MONTHS_LONG[best[best.length - 1].i]}</b>.</>}
        </div>
      )}
    </div>
  );
}
