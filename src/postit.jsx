import React from 'react';

// Post-it : plusieurs formes et couleurs, on écrit dedans
export const POSTIT_COLORS = ['#fff3a3', '#ffd1dc', '#c9f0d6', '#cfe5ff', '#e5d4ff', '#ffd8b0', '#ffffff'];
export const POSTIT_SHAPES = [
  { id: 'uni', name: 'Carré uni', ar: 1 },
  { id: 'ligne', name: 'Carré ligné', ar: 1 },
  { id: 'carreaux', name: 'Quadrillé', ar: 1 },
  { id: 'coeur', name: 'Cœur', ar: 0.92 },
  { id: 'rond', name: 'Rond', ar: 1 },
  { id: 'rect', name: 'Rectangle ligné', ar: 0.62 },
  { id: 'onglet', name: 'Marque-page', ar: 0.42 },
];
const SH = Object.fromEntries(POSTIT_SHAPES.map((s) => [s.id, s]));
const HEART = 'M50 92 C22 70 4 54 4 32 C4 16 16 5 30 5 C40 5 47 11 50 18 C53 11 60 5 70 5 C84 5 96 16 96 32 C96 54 78 70 50 92 Z';

export function PostIt({ it, editable, onText, style }) {
  const sh = SH[it.shape] || SH.uni, c = it.fill || POSTIT_COLORS[0];
  const lined = ['ligne', 'rect', 'onglet'].includes(it.shape);
  return (
    <div className={'postit pi-' + (it.shape || 'uni')} style={{ aspectRatio: `1 / ${sh.ar}`, '--pc': c }}>
      {it.shape === 'coeur' ? (
        <svg viewBox="0 0 100 96" preserveAspectRatio="none" className="pi-bg"><path d={HEART} fill={c} /></svg>
      ) : <div className={'pi-bg' + (lined ? ' lined-p' : '') + (it.shape === 'carreaux' ? ' grid-p' : '')} />}
      {it.shape === 'onglet' && <div className="pi-tab" />}
      {(it.shape === 'uni' || it.shape === 'ligne' || it.shape === 'carreaux') && <div className="pi-tape" />}
      <textarea className="hw pi-txt" style={style} value={it.text || ''} placeholder={editable ? 'Écrire…' : ''} readOnly={!editable} onChange={(e) => onText(e.target.value)} />
    </div>
  );
}
export const postitItem = (shape, fill) => ({ kind: 'postit', shape, fill, text: '', w: shape === 'rect' || shape === 'onglet' ? 40 : 30 });
