import React from 'react';
import { Plus, Pencil, Copy, Trash2, Paperclip, ChevronLeft, ChevronRight } from 'lucide-react';
import { uid } from './ics.js';

// ---------------- PLUSIEURS VISION BOARDS ----------------
// Le premier tableau garde l'identifiant '' : ses éléments restent sous la clé historique « vision::0 / vision::1 ».
export const boardsOf = (db) => (db.boards?.length ? db.boards : [{ id: '', name: 'Mon vision board' }]);
const copyKeys = (obj = {}, from, to) => {
  const out = { ...obj };
  [0, 1].forEach((s) => { const v = obj[`vision:${from}:${s}`]; if (v) out[`vision:${to}:${s}`] = JSON.parse(JSON.stringify(v)).map((it) => (it && it.id ? { ...it, id: uid() } : it)); });
  return out;
};
const dropKeys = (obj = {}, view, id) => { const out = { ...obj }; [0, 1].forEach((s) => delete out[`${view}:${id}:${s}`]); return out; };

export function BoardBar({ ctx }) {
  const { db, setDb, toast } = ctx;
  const boards = boardsOf(db);
  const cur = db.settings.visionCur || '';
  const b = boards.find((x) => x.id === cur) || boards[0];
  const setCur = (id) => setDb((x) => ({ ...x, settings: { ...x.settings, visionCur: id } }));
  const add = (copy) => {
    const name = window.prompt(copy ? 'Nom de la copie :' : 'Nom du nouveau vision board :', copy ? b.name + ' (copie)' : `Vision board ${boards.length + 1}`);
    if (!name) return;
    const id = uid();
    setDb((x) => ({
      ...x, boards: [...boardsOf(x), { id, name: name.trim() || 'Vision board' }],
      ...(copy ? { placed: copyKeys(x.placed, b.id, id) } : {}),
      settings: { ...x.settings, visionCur: id },
    }));
    toast(copy ? 'Copie enregistrée' : 'Nouveau vision board créé');
  };
  const rename = () => {
    const name = window.prompt('Nouveau nom :', b.name); if (!name) return;
    setDb((x) => ({ ...x, boards: boardsOf(x).map((y) => (y.id === b.id ? { ...y, name: name.trim() } : y)) }));
  };
  const del = () => {
    if (boards.length < 2) { toast('Gardez au moins un vision board'); return; }
    if (!window.confirm(`Supprimer « ${b.name} » et tout ce qu'il contient ?`)) return;
    setDb((x) => ({
      ...x, boards: boardsOf(x).filter((y) => y.id !== b.id),
      placed: dropKeys(x.placed, 'vision', b.id), ink: dropKeys(x.ink, 'vision', b.id),
      settings: { ...x.settings, visionCur: boardsOf(x).find((y) => y.id !== b.id).id },
    }));
  };
  return (
    <div className="boardbar">
      <select value={b.id} aria-label="Choisir le vision board" onChange={(e) => setCur(e.target.value)}>
        {boards.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <button onClick={() => add(false)} title="Nouveau vision board"><Plus size={14} /> Nouveau</button>
      <button onClick={rename} aria-label="Renommer" title="Renommer"><Pencil size={14} /></button>
      <button onClick={() => add(true)} aria-label="Dupliquer" title="Dupliquer"><Copy size={14} /></button>
      <button onClick={del} aria-label="Supprimer ce vision board" title="Supprimer"><Trash2 size={14} /></button>
      <span className="saved">✓ enregistré</span>
    </div>
  );
}

// ---------------- PAGES DE NOTES LIBRES ----------------
export const notebookOf = (db) => (db.notebook?.length ? db.notebook : [{ id: 'n1', title: '', paper: 'lignes', text: ['', ''] }]);
export const PAPERS = { lignes: 'Lignes', carreaux: 'Petits carreaux', points: 'Pointillés', uni: 'Uni' };

export function NotesPage({ ctx, side }) {
  const { db, setDb, toast, openDrawer, nav } = ctx;
  const nb = notebookOf(db);
  const i = Math.max(0, nb.findIndex((n) => n.id === db.settings.noteCur));
  const n = nb[i];
  const patch = (p) => setDb((x) => ({ ...x, notebook: notebookOf(x).map((y) => (y.id === n.id ? { ...y, ...p } : y)) }));
  const setText = (v) => { const t = [...(n.text || ['', ''])]; t[side] = v; patch({ text: t }); };
  const add = () => {
    const id = uid();
    setDb((x) => { const all = notebookOf(x); const at = all.findIndex((y) => y.id === n.id) + 1; return { ...x, notebook: [...all.slice(0, at), { id, title: '', paper: n.paper, text: ['', ''] }, ...all.slice(at)], settings: { ...x.settings, noteCur: id } }; });
    toast('Nouvelle double page ajoutée');
  };
  const del = () => {
    if (nb.length < 2) { toast('Gardez au moins une page'); return; }
    if (!window.confirm('Supprimer cette double page de notes et tout ce qu\'elle contient ?')) return;
    setDb((x) => {
      const all = notebookOf(x), rest = all.filter((y) => y.id !== n.id);
      return { ...x, notebook: rest, placed: dropKeys(x.placed, 'notes', n.id), ink: dropKeys(x.ink, 'notes', n.id), settings: { ...x.settings, noteCur: rest[Math.min(i, rest.length - 1)].id } };
    });
  };
  return (
    <div className="pg-in notes-in">
      {side === 0 ? (
        <>
          <input className="hw note-title" value={n.title || ''} placeholder="Titre de la page…" onChange={(e) => patch({ title: e.target.value })} aria-label="Titre de la page" />
          <div className="ntools">
            <button onClick={() => nav(-1)} aria-label="Page précédente" disabled={i === 0}><ChevronLeft size={14} /></button>
            <span className="pn">{i + 1} / {nb.length}</span>
            <button onClick={() => nav(1)} aria-label="Page suivante" disabled={i === nb.length - 1}><ChevronRight size={14} /></button>
            <select value={n.paper || 'lignes'} aria-label="Type de papier" onChange={(e) => patch({ paper: e.target.value })}>
              {Object.entries(PAPERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </>
      ) : (
        <div className="ntools right">
          <button onClick={add}><Plus size={14} /> Nouvelle page</button>
          <button onClick={() => openDrawer('deco')}><Paperclip size={14} /> Déco</button>
          <button onClick={del} aria-label="Supprimer cette double page"><Trash2 size={14} /></button>
        </div>
      )}
      <textarea className="hw free" value={(n.text || [])[side] || ''} placeholder={side === 0 ? 'Écrivez librement… (ou passez en mode Stylet pour dessiner)' : ''}
        onChange={(e) => setText(e.target.value)} aria-label="Note libre" />
    </div>
  );
}
