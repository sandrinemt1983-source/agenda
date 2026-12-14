import React from 'react';
import { AVATAR_OPTIONS as O } from './data.js';

// Avatar illustré en SVG, viewBox 100x100
export function Avatar({ cfg, size = '100%' }) {
  const skin = O.skin[cfg.skin] || O.skin[0];
  const hc = O.hairColor[cfg.hairColor] || O.hairColor[0];
  const hair = O.hair[cfg.hair];
  const outfit = O.outfit[cfg.outfit];
  const expr = O.expr[cfg.expr];
  const glasses = O.glasses[cfg.glasses];
  const extra = O.extra[cfg.extra];
  const bg = O.bg[cfg.bg] || O.bg[0];
  const top = { pro: '#3f4a6b', 'détente': '#f3b6a8', sport: '#7cc6b6', 'été': '#f7d66b' }[outfit];

  const back = {
    long: <path d="M27 42 Q24 78 34 84 L66 84 Q76 78 73 42 Z" fill={hc} />,
    queue: <path d="M66 36 Q84 44 76 66 Q72 52 64 46 Z" fill={hc} />,
    'bouclé': <g fill={hc}>{[[30, 50], [70, 50], [28, 62], [72, 62], [33, 72], [67, 72]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" />)}</g>,
    'carré': <path d="M28 40 Q26 62 31 66 L69 66 Q74 62 72 40 Z" fill={hc} />,
  }[hair];

  const front = {
    court: <path d="M31 42 Q30 22 50 21 Q70 22 69 42 Q62 32 50 31 Q38 32 31 42 Z" fill={hc} />,
    long: <path d="M30 46 Q28 21 50 20 Q72 21 70 46 Q66 32 54 29 Q44 36 30 46 Z" fill={hc} />,
    chignon: <g fill={hc}><circle cx="50" cy="16" r="9" /><path d="M31 42 Q30 22 50 22 Q70 22 69 42 Q60 30 50 30 Q40 30 31 42 Z" /></g>,
    'bouclé': <g fill={hc}>{[[36, 28], [46, 23], [56, 23], [65, 29], [31, 38], [69, 38]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" />)}</g>,
    queue: <path d="M31 42 Q30 21 50 21 Q70 21 69 42 Q60 29 46 31 Q38 33 31 42 Z" fill={hc} />,
    'carré': <path d="M30 46 Q29 21 50 21 Q71 21 70 46 L66 46 Q64 32 50 30 Q38 32 34 46 Z" fill={hc} />,
  }[hair];

  const eyes = {
    sourire: <g fill="#3b2b26"><circle cx="43" cy="47" r="2" /><circle cx="57" cy="47" r="2" /></g>,
    rire: <g stroke="#3b2b26" strokeWidth="1.8" fill="none" strokeLinecap="round"><path d="M40 48 Q43 44 46 48" /><path d="M54 48 Q57 44 60 48" /></g>,
    neutre: <g fill="#3b2b26"><circle cx="43" cy="47" r="1.8" /><circle cx="57" cy="47" r="1.8" /></g>,
    'fatigué': <g stroke="#3b2b26" strokeWidth="1.8" fill="none" strokeLinecap="round"><path d="M40 47 Q43 49 46 47" /><path d="M54 47 Q57 49 60 47" /><path d="M41 51 Q43 52 45 51" stroke="#b9a" strokeWidth="1" /><path d="M55 51 Q57 52 59 51" stroke="#b9a" strokeWidth="1" /></g>,
    "clin d'œil": <g><circle cx="43" cy="47" r="2" fill="#3b2b26" /><path d="M54 47 Q57 45 60 47" stroke="#3b2b26" strokeWidth="1.8" fill="none" strokeLinecap="round" /></g>,
    'concentré': <g fill="#3b2b26"><rect x="40.5" y="46" width="5" height="2.2" rx="1" /><rect x="54.5" y="46" width="5" height="2.2" rx="1" /><path d="M39 42 L46 43.5 M61 42 L54 43.5" stroke="#3b2b26" strokeWidth="1.4" /></g>,
  }[expr];

  const mouth = {
    sourire: <path d="M44 57 Q50 62 56 57" stroke="#a0474a" strokeWidth="1.8" fill="none" strokeLinecap="round" />,
    rire: <path d="M43 56 Q50 65 57 56 Z" fill="#a0474a" />,
    neutre: <path d="M46 58 L54 58" stroke="#a0474a" strokeWidth="1.8" strokeLinecap="round" />,
    'fatigué': <ellipse cx="50" cy="59" rx="3" ry="2.2" fill="#a0474a" />,
    "clin d'œil": <path d="M44 57 Q50 62 57 56" stroke="#a0474a" strokeWidth="1.8" fill="none" strokeLinecap="round" />,
    'concentré': <path d="M46 58 Q50 59.5 54 58" stroke="#a0474a" strokeWidth="1.6" fill="none" strokeLinecap="round" />,
  }[expr];

  const gl = {
    aucune: null,
    rondes: <g stroke="#3b2b26" strokeWidth="1.4" fill="none"><circle cx="43" cy="47" r="5" /><circle cx="57" cy="47" r="5" /><path d="M48 47 L52 47" /></g>,
    'carrées': <g stroke="#2d2d2d" strokeWidth="1.8" fill="none"><rect x="37" y="43" width="11" height="8" rx="2" /><rect x="52" y="43" width="11" height="8" rx="2" /><path d="M48 46 L52 46" /></g>,
    soleil: <g fill="#2b2b3a"><rect x="36" y="43" width="12" height="8" rx="3" /><rect x="52" y="43" width="12" height="8" rx="3" /><rect x="47" y="45" width="6" height="1.6" /></g>,
  }[glasses];

  const clothes = {
    pro: <g><path d="M24 100 Q26 74 50 72 Q74 74 76 100 Z" fill={top} /><path d="M43 73 L50 86 L57 73 Z" fill="#fff" /><path d="M50 78 L48 82 L50 92 L52 82 Z" fill="#d98c95" /></g>,
    'détente': <g><path d="M24 100 Q26 74 50 72 Q74 74 76 100 Z" fill={top} /><path d="M40 74 Q50 82 60 74" stroke="#fff" strokeWidth="2" fill="none" opacity=".7" /></g>,
    sport: <g><path d="M24 100 Q26 74 50 72 Q74 74 76 100 Z" fill={top} /><path d="M34 80 L40 100 M66 80 L60 100" stroke="#fff" strokeWidth="2.5" /><rect x="31" y="21" width="38" height="4" rx="2" fill="#f28f8f" /></g>,
    'été': <g><path d="M24 100 Q26 74 50 72 Q74 74 76 100 Z" fill={top} />{[[38, 86], [52, 92], [62, 82], [44, 96]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#f3a6b8" />)}</g>,
  }[outfit];

  const ex = {
    aucun: null,
    'café': <g><rect x="64" y="78" width="12" height="14" rx="2" fill="#fff" stroke="#c9a" /><path d="M76 82 Q81 85 76 88" stroke="#c9a" fill="none" strokeWidth="1.5" /><path d="M67 74 Q69 71 67 68 M72 74 Q74 71 72 68" stroke="#bbb" fill="none" /></g>,
    casque: <g fill="none" stroke="#5e4c8f" strokeWidth="3"><path d="M30 48 Q30 22 50 22 Q70 22 70 48" /><rect x="26" y="44" width="7" height="12" rx="3" fill="#a493cf" stroke="none" /><rect x="67" y="44" width="7" height="12" rx="3" fill="#a493cf" stroke="none" /></g>,
    ordi: <g><rect x="30" y="84" width="40" height="16" rx="2" fill="#c7ccd9" /><circle cx="50" cy="92" r="2" fill="#fff" /></g>,
    'haltère': <g fill="#5b6070"><rect x="66" y="82" width="16" height="3" rx="1" /><rect x="64" y="78" width="4" height="11" rx="1" /><rect x="80" y="78" width="4" height="11" rx="1" /></g>,
    cocktail: <g><path d="M66 74 L80 74 L73 84 Z" fill="#f7a8c4" /><path d="M73 84 L73 94 M68 94 L78 94" stroke="#999" strokeWidth="1.5" /><circle cx="79" cy="73" r="2.5" fill="#f9d36b" /></g>,
  }[extra];

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
      <circle cx="50" cy="50" r="48" fill={bg} />
      <clipPath id="av-clip"><circle cx="50" cy="50" r="48" /></clipPath>
      <g clipPath="url(#av-clip)">
        {back}
        {clothes}
        <rect x="45" y="62" width="10" height="12" fill={skin} />
        <ellipse cx="50" cy="47" rx="19" ry="21" fill={skin} />
        <circle cx="38" cy="55" r="3.5" fill="#f4a3a3" opacity=".5" />
        <circle cx="62" cy="55" r="3.5" fill="#f4a3a3" opacity=".5" />
        {front}
        {eyes}{mouth}{gl}{ex}
      </g>
    </svg>
  );
}
