import React from 'react';

// Autocollants déco dessinés en SVG : trombones, washi tape, punaises, pinces… (couleur modifiable)
export const DECO_COLORS = ['#f4a6b7', '#9fc6e8', '#a8d8b9', '#f9d27a', '#c9b3ec', '#f3b38a', '#b9b9c3', '#d4af37'];

const Washi = ({ c, pat, id }) => {
  const p = `wp-${id}-${c.slice(1)}`;
  const pats = {
    rayures: <pattern id={p} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill={c} /><rect width="4" height="8" fill="#fff" opacity=".55" /></pattern>,
    pois: <pattern id={p} width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill={c} /><circle cx="5" cy="5" r="2" fill="#fff" opacity=".8" /></pattern>,
    carreaux: <pattern id={p} width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill={c} /><rect width="6" height="12" fill="#fff" opacity=".35" /><rect width="12" height="6" fill="#fff" opacity=".35" /></pattern>,
    coeurs: <pattern id={p} width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill={c} /><path d="M7 11 L3 7 A2 2 0 0 1 7 4.5 A2 2 0 0 1 11 7 Z" fill="#fff" opacity=".8" /></pattern>,
    fleurs: <pattern id={p} width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill={c} />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="8" cy="5.5" rx="1.6" ry="2.6" fill="#fff" opacity=".85" transform={`rotate(${a} 8 8)`} />)}<circle cx="8" cy="8" r="1.4" fill="#f9d27a" /></pattern>,
  };
  return (
    <svg viewBox="0 0 120 30" className="deco-svg">
      <defs>{pats[pat]}</defs>
      <path d="M3 2 L117 2 L114 6 L118 10 L114 14 L118 18 L114 22 L118 26 L117 28 L3 28 L6 24 L2 20 L6 16 L2 12 L6 8 L2 4 Z" fill={pats[pat] ? `url(#${p})` : c} opacity=".82" />
    </svg>
  );
};

export const DECOS = [
  { id: 'trombone', name: 'Trombone', w: 9, color: '#b9b9c3', svg: (c) => (
    <svg viewBox="0 0 30 80" className="deco-svg"><path d="M20 22 V62 A7 7 0 0 1 6 62 V14 A10 10 0 0 1 26 14 V58 A3 3 0 0 1 20 58 V24" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" /><path d="M20 22 V62 A7 7 0 0 1 6 62 V14 A10 10 0 0 1 26 14 V58" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1" strokeLinecap="round" /></svg>
  ) },
  { id: 'trombone-coeur', name: 'Trombone cœur', w: 10, color: '#f4a6b7', svg: (c) => (
    <svg viewBox="0 0 40 60" className="deco-svg"><path d="M20 56 V24 M20 24 C14 14 3 16 4 26 C5 36 20 46 20 46 C20 46 35 36 36 26 C37 16 26 14 20 24 M20 46 V30" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) },
  ...['uni', 'rayures', 'pois', 'carreaux', 'coeurs', 'fleurs'].map((pat, i) => ({
    id: 'washi-' + pat, name: 'Washi ' + pat, w: 34, color: DECO_COLORS[i % 5], svg: (c, uid) => <Washi c={c} pat={pat} id={uid} />,
  })),
  { id: 'scotch', name: 'Scotch', w: 22, color: '#f3eee0', svg: (c) => (
    <svg viewBox="0 0 100 32" className="deco-svg"><path d="M2 3 L98 1 L95 9 L99 17 L95 25 L98 31 L2 29 L5 21 L1 14 L5 7 Z" fill={c} opacity=".6" stroke="#fff" strokeOpacity=".7" /></svg>
  ) },
  { id: 'punaise', name: 'Punaise', w: 8, color: '#e8707f', svg: (c) => (
    <svg viewBox="0 0 40 40" className="deco-svg"><ellipse cx="22" cy="34" rx="10" ry="3" fill="#000" opacity=".15" /><circle cx="20" cy="18" r="13" fill={c} /><circle cx="15" cy="13" r="4" fill="#fff" opacity=".55" /><circle cx="20" cy="18" r="13" fill="none" stroke="#000" strokeOpacity=".12" /></svg>
  ) },
  { id: 'pince', name: 'Pince à linge', w: 7, color: '#d8b48a', svg: (c) => (
    <svg viewBox="0 0 24 80" className="deco-svg"><rect x="3" y="2" width="8.5" height="76" rx="3" fill={c} /><rect x="12.5" y="2" width="8.5" height="76" rx="3" fill={c} /><rect x="12.5" y="2" width="8.5" height="76" rx="3" fill="#000" opacity=".08" /><rect x="1" y="34" width="22" height="9" rx="2" fill="#b9b9c3" /></svg>
  ) },
  { id: 'etiquette', name: 'Étiquette', w: 20, color: '#f9d27a', svg: (c) => (
    <svg viewBox="0 0 100 50" className="deco-svg"><path d="M22 4 H96 V46 H22 L4 25 Z" fill={c} stroke="#000" strokeOpacity=".15" /><circle cx="20" cy="25" r="4" fill="#fff" /><path d="M20 25 C10 20 6 8 0 6" fill="none" stroke="#9b7b5a" strokeWidth="1.2" /></svg>
  ) },
  { id: 'coins', name: 'Coins photo', w: 26, color: '#2b2430', svg: (c) => (
    <svg viewBox="0 0 100 80" className="deco-svg">{[[0, 0, 0], [100, 0, 90], [100, 80, 180], [0, 80, 270]].map(([x, y, r]) => <path key={r} d="M0 0 H18 L0 18 Z" fill={c} transform={`translate(${x} ${y}) rotate(${r})`} />)}</svg>
  ) },
  { id: 'noeud', name: 'Nœud', w: 14, color: '#f4a6b7', svg: (c) => (
    <svg viewBox="0 0 60 44" className="deco-svg"><path d="M30 20 C20 4 4 2 4 14 C4 26 20 26 30 22 M30 20 C40 4 56 2 56 14 C56 26 40 26 30 22" fill={c} stroke="#000" strokeOpacity=".15" /><path d="M28 22 L18 42 L23 40 L26 44 L30 24 M32 22 L42 42 L37 40 L34 44 L30 24" fill={c} stroke="#000" strokeOpacity=".15" /><rect x="25" y="16" width="10" height="10" rx="3" fill={c} stroke="#000" strokeOpacity=".2" /></svg>
  ) },
  { id: 'etoile', name: 'Étoile', w: 9, color: '#f9d27a', svg: (c) => (
    <svg viewBox="0 0 40 40" className="deco-svg"><path d="M20 2 L25 15 L38 15 L27.5 23.5 L31.5 37 L20 29 L8.5 37 L12.5 23.5 L2 15 L15 15 Z" fill={c} stroke="#000" strokeOpacity=".12" strokeLinejoin="round" /></svg>
  ) },
];
export const DECO_BY_ID = Object.fromEntries(DECOS.map((d) => [d.id, d]));

export function Deco({ id, color, uid = 'x' }) {
  const d = DECO_BY_ID[id]; if (!d) return null;
  return <div className="deco">{d.svg(color || d.color, uid)}</div>;
}
export const decoItem = (d, color) => ({ kind: 'deco', ref: d.id, color: color || d.color, w: d.w });
