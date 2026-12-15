import React, { useRef } from 'react';
import { FONTS } from './data.js';

// Mise en forme du texte des éléments (gras, italique, souligné, barré, taille, police, couleur)
export const TEXT_KINDS = ['text', 'note', 'shape', 'goal', 'postit'];
export const TEXT_COLORS = ['#2b2430', '#c25b6e', '#5b6fb5', '#4f8a6a', '#d18b3c', '#8a63c9'];
const FONT_IDS = Object.keys(FONTS);
const fmt = (it) => ({
  fontWeight: it.b ? 700 : undefined, fontStyle: it.i ? 'italic' : undefined,
  textDecoration: [it.u && 'underline', it.st && 'line-through'].filter(Boolean).join(' ') || undefined,
  fontFamily: it.font && FONTS[it.font] ? FONTS[it.font].css : undefined,
  ...(it.tc ? { color: it.tc } : {}),
});
import { Minus, Plus, RotateCcw, RotateCw, Trash2, Pin, Square, SquareDashed, Paintbrush, ImagePlus } from 'lucide-react';
import { ALL_CATS, SHAPE_FILLS } from './data.js';
import { Avatar } from './avatar.jsx';
import { DOODLE_BY_ID } from './doodles.js';
import { Deco, DECO_COLORS } from './deco.jsx';
import { goalPct, pctOf } from './progress.jsx';
import { PostIt, POSTIT_COLORS, POSTIT_SHAPES } from './postit.jsx';

export const DOODLE_COLORS = ['#2b2430', '#c25b6e', '#5b6fb5', '#4f8a6a', '#d18b3c', '#8a63c9', '#ffffff'];
// Doodle dessiné à la main : l'image sert de masque, la couleur est libre
export function Doodle({ id, color }) {
  const d = DOODLE_BY_ID[id]; if (!d) return null;
  const m = `url(${d.src}) center / contain no-repeat`;
  return <div className="doodle" style={{ aspectRatio: `${1 / d.ar}`, background: color, WebkitMask: m, mask: m }} />;
}

export const BY_ID = Object.fromEntries(ALL_CATS.flatMap((c) => c.items).map((i) => [i.id, i]));

export function MoodSticker({ m }) {
  if (!m) return null;
  return (
    <div className="mood-st" style={{ background: m.bg }}>
      <span className="e">{m.e}</span>
      <span className="l">{m.l}</span>
    </div>
  );
}
export function Badge({ b }) {
  if (!b) return null;
  return <div className="badge-st" style={{ background: b.bg, color: b.ink }}>{b.t}</div>;
}

const SHAPE_PATHS = {
  nuage: 'M25 78 C8 78 4 58 18 52 C12 34 32 22 44 32 C50 14 78 14 82 34 C98 32 102 56 88 62 C96 76 80 84 70 78 C62 88 36 88 25 78 Z',
  hexagone: 'M27 6 L73 6 L96 50 L73 94 L27 94 L4 50 Z',
  cadre: 'M8 6 H92 Q96 6 96 10 V90 Q96 94 92 94 H8 Q4 94 4 90 V10 Q4 6 8 6 Z',
  bulle: 'M50 6 C78 6 96 22 96 46 C96 70 78 84 50 84 C44 84 38 83 33 81 L14 94 L19 75 C9 67 4 57 4 46 C4 22 22 6 50 6 Z',
  ruban: 'M4 26 H96 L86 50 L96 74 H4 L14 50 Z',
  cercle: 'M50 4 A46 46 0 1 1 49.9 4 Z',
};

function ShapeItem({ it, onText, editable }) {
  const dash = it.border === 'dashed' ? '5 4' : undefined;
  return (
    <div className="shape-it" style={{ aspectRatio: `1 / ${it.ar || 0.8}` }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="shape-svg">
        <path d={SHAPE_PATHS[it.shape] || SHAPE_PATHS.cadre} fill={it.fill} stroke="rgba(60,40,50,.45)" strokeWidth="1.6" strokeDasharray={dash} vectorEffect="non-scaling-stroke" />
      </svg>
      <textarea className="hw shape-txt" style={fmt(it)} value={it.text || ''} placeholder="Écrire ici…" readOnly={!editable}
        onChange={(e) => onText(e.target.value)} />
    </div>
  );
}

function Goal({ it, onPatch, editable }) {
  const steps = it.steps || [];
  const p = goalPct(it);
  const setSteps = (arr) => onPatch({ steps: arr, progress: arr.length ? pctOf(arr.filter((x) => x.done).length, arr.length) : it.progress });
  return (
    <div className="goal-card">
      <div className="goal-pin" />
      <input className="hw goal-t" style={fmt(it)} value={it.title} readOnly={!editable} onChange={(e) => onPatch({ title: e.target.value })} />
      <div className="goal-bar"><div style={{ width: `${p}%` }} /></div>
      {steps.length > 0 && (
        <div className="goal-steps">
          {steps.map((st) => (
            <div key={st.id} className={'gs' + (st.done ? ' done' : '')}>
              <button className="cb" aria-label="Cocher l'étape" onClick={() => setSteps(steps.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)))}>{st.done ? '✓' : ''}</button>
              <input className="hw" value={st.text} readOnly={!editable} placeholder="Étape…" onChange={(e) => setSteps(steps.map((x) => (x.id === st.id ? { ...x, text: e.target.value } : x)))} />
              {editable && <button className="rm" aria-label="Supprimer l'étape" onClick={() => setSteps(steps.filter((x) => x.id !== st.id))}>×</button>}
            </div>
          ))}
        </div>
      )}
      <div className="goal-row">
        {!steps.length && <button onClick={() => onPatch({ progress: Math.max(0, p - 5) })} aria-label="Moins">−</button>}
        <span>{p}%</span>
        {!steps.length && <button onClick={() => onPatch({ progress: Math.min(100, p + 5) })} aria-label="Plus">+</button>}
      </div>
      {editable && <button className="gs-add" onClick={() => setSteps([...steps, { id: Math.random().toString(36).slice(2, 9), text: '', done: false }])}>+ étape à cocher</button>}
    </div>
  );
}

function Polaroid({ it, onPatch, editable }) {
  if (it.style === 'washi') {
    return (
      <div className="washi">
        <div className="tape t1" /><div className="tape t2" />
        <img src={it.src} alt={it.caption || 'Photo'} draggable={false} />
      </div>
    );
  }
  return (
    <div className="polaroid">
      <img src={it.src} alt={it.caption || 'Photo'} draggable={false} />
      <input className="hw" value={it.caption || ''} placeholder="Légende" readOnly={!editable} onChange={(e) => onPatch({ caption: e.target.value })} />
    </div>
  );
}

export function ItemBody({ it, onPatch, editable }) {
  switch (it.kind) {
    case 'mood': return <MoodSticker m={BY_ID[it.ref]} />;
    case 'doodle': return <Doodle id={it.ref} color={it.color} />;
    case 'postit': return <PostIt it={it} editable={editable} style={fmt(it)} onText={(text) => onPatch({ text })} />;
    case 'deco': return <Deco id={it.ref} color={it.color} uid={it.id} />;
    case 'badge': return <Badge b={BY_ID[it.ref]} />;
    case 'avatar': return <div className="avatar-st"><Avatar cfg={it.cfg} />{it.label && <span>{it.label}</span>}</div>;
    case 'image': return <img className="img-st" src={it.src} alt="Sticker" draggable={false} />;
    case 'polaroid': return <Polaroid it={it} onPatch={onPatch} editable={editable} />;
    case 'goal': return <Goal it={it} onPatch={onPatch} editable={editable} />;
    case 'text': return <textarea className="hw text-it" style={{ fontSize: `${(it.fs || 8) * (it.k || 1)}cqw`, color: it.color, ...fmt(it) }} rows={(it.text.match(/\n/g) || []).length + 1} value={it.text} readOnly={!editable} onChange={(e) => onPatch({ text: e.target.value })} />;
    case 'note': return <textarea className="hw note-it" style={{ background: it.fill, ...fmt(it) }} value={it.text} readOnly={!editable} onChange={(e) => onPatch({ text: e.target.value })} />;
    case 'shape': return <ShapeItem it={it} editable={editable} onText={(text) => onPatch({ text })} />;
    default: return null;
  }
}

// Calque d'éléments libres (stickers, avatars, formes, photos…)
export function PlacedLayer({ items = [], interactive, selected, setSelected, onChange, onPin }) {
  const box = useRef(null);

  const patch = (id, p) => onChange(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const remove = (id) => { onChange(items.filter((i) => i.id !== id)); setSelected(null); };
  const toFront = (id) => { const it = items.find((i) => i.id === id); if (it && items[items.length - 1].id !== id) onChange([...items.filter((i) => i.id !== id), it]); };

  // Gestes : 1 doigt = déplacer ; 2 doigts = pincer pour agrandir + tourner
  const live = useRef(null); // { id, el, pts: Map, base, cur, moved }
  const itemsRef = useRef(items); itemsRef.current = items;
  const changeRef = useRef(onChange); changeRef.current = onChange;
  const apply = (g) => { const c = g.cur; g.el.style.left = c.x + '%'; g.el.style.top = c.y + '%'; g.el.style.width = c.w + '%'; g.el.style.transform = `translate(-50%,-50%) rotate(${c.rot}deg)`; };
  const rebase = (g) => {
    const p = [...g.pts.values()];
    g.base = { ...g.cur, p };
    if (p.length >= 2) { g.base.d = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) || 1; g.base.a = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x); g.base.mx = (p[0].x + p[1].x) / 2; g.base.my = (p[0].y + p[1].y) / 2; }
  };
  const end = () => {
    const g = live.current; if (!g) return;
    live.current = null;
    window.removeEventListener('pointerdown', wDown, true); window.removeEventListener('pointermove', wMove, true);
    window.removeEventListener('pointerup', wUp, true); window.removeEventListener('pointercancel', wUp, true);
    if (g.moved) { const { x, y, w, rot } = g.cur; changeRef.current(itemsRef.current.map((i) => (i.id === g.id ? { ...i, x, y, w, rot } : i))); }
  };
  function wDown(e) {
    const g = live.current; if (!g || g.pts.has(e.pointerId) || e.pointerType === 'mouse' || g.pts.size >= 2) return;
    e.stopPropagation(); e.preventDefault();
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); g.moved = true; rebase(g);
  }
  function wMove(e) {
    const g = live.current; if (!g || !g.pts.has(e.pointerId)) return;
    g.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...g.pts.values()], b = g.base;
    if (p.length >= 2) {
      e.preventDefault();
      const d = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y), a = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
      const mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
      g.cur = {
        w: Math.max(6, Math.min(100, b.w * (d / b.d))),
        rot: Math.round((b.rot + ((a - b.a) * 180) / Math.PI) * 10) / 10,
        x: Math.max(0, Math.min(100, b.x + ((mx - b.mx) / g.bw) * 100)),
        y: Math.max(0, Math.min(100, b.y + ((my - b.my) / g.bh) * 100)),
      };
      apply(g); return;
    }
    const dx = p[0].x - b.p[0].x, dy = p[0].y - b.p[0].y;
    if (!g.moved && Math.hypot(dx, dy) < 7) return;
    if (!g.moved) { g.moved = true; if (document.activeElement && g.el.contains(document.activeElement)) document.activeElement.blur(); }
    e.preventDefault();
    g.cur = { ...g.cur, x: Math.max(0, Math.min(100, b.x + (dx / g.bw) * 100)), y: Math.max(0, Math.min(100, b.y + (dy / g.bh) * 100)) };
    apply(g);
  }
  function wUp(e) {
    const g = live.current; if (!g || !g.pts.has(e.pointerId)) return;
    g.pts.delete(e.pointerId);
    if (g.pts.size === 0) end(); else rebase(g);
  }
  const down = (e, it) => {
    if (!interactive) return;
    e.stopPropagation();
    if (live.current) { wDown(e); return; }
    setSelected(it.id);
    const r = box.current.getBoundingClientRect();
    const g = { id: it.id, el: e.currentTarget, bw: r.width, bh: r.height, pts: new Map([[e.pointerId, { x: e.clientX, y: e.clientY }]]), moved: false, cur: { x: it.x, y: it.y, w: it.w, rot: it.rot || 0 } };
    rebase(g); live.current = g;
    window.addEventListener('pointerdown', wDown, true); window.addEventListener('pointermove', wMove, { capture: true, passive: false });
    window.addEventListener('pointerup', wUp, true); window.addEventListener('pointercancel', wUp, true);
  };

  const sel = items.find((i) => i.id === selected);
  return (
    <div ref={box} className="placed">
      {items.map((it) => (
        <div key={it.id} className={'item' + (it.id === selected && interactive ? ' sel' : '') + (interactive ? ' live' : '')}
          style={{ left: it.x + '%', top: it.y + '%', width: it.w + '%', transform: `translate(-50%,-50%) rotate(${it.rot || 0}deg)`, '--k': it.kind === 'text' ? 1 : (it.k || 1) }}
          onPointerDown={(e) => down(e, it)}>
          <ItemBody it={it} editable={interactive} onPatch={(p) => patch(it.id, p)} />
        </div>
      ))}
      {sel && interactive && (
        <div className="itemtools" style={{ left: Math.min(Math.max(sel.x, 22), 78) + '%', top: `max(4px, calc(${sel.y}% - ${sel.w * 0.5 * (sel.kind === 'shape' ? (sel.ar || 0.8) : 0.9)}cqw - 46px))` }}
          onPointerDown={(e) => e.stopPropagation()}>
          <button aria-label="Réduire" onClick={() => patch(sel.id, { w: Math.max(8, sel.w * 0.88) })}><Minus size={16} /></button>
          <button aria-label="Agrandir" onClick={() => patch(sel.id, { w: Math.min(100, sel.w * 1.12) })}><Plus size={16} /></button>
          <button aria-label="Rotation gauche" onClick={() => patch(sel.id, { rot: (sel.rot || 0) - 8 })}><RotateCcw size={16} /></button>
          <button aria-label="Rotation droite" onClick={() => patch(sel.id, { rot: (sel.rot || 0) + 8 })}><RotateCw size={16} /></button>
          {TEXT_KINDS.includes(sel.kind) && (<>
            <button aria-label="Texte plus petit" className="txt" onClick={() => patch(sel.id, { k: Math.max(0.5, +((sel.k || 1) - 0.15).toFixed(2)) })}>A−</button>
            <button aria-label="Texte plus grand" className="txt" onClick={() => patch(sel.id, { k: Math.min(3, +((sel.k || 1) + 0.15).toFixed(2)) })}>A+</button>
            <button aria-label="Gras" className={'txt fmt' + (sel.b ? ' on' : '')} onClick={() => patch(sel.id, { b: !sel.b })}><b>G</b></button>
            <button aria-label="Italique" className={'txt fmt' + (sel.i ? ' on' : '')} onClick={() => patch(sel.id, { i: !sel.i })}><i>I</i></button>
            <button aria-label="Souligné" className={'txt fmt' + (sel.u ? ' on' : '')} onClick={() => patch(sel.id, { u: !sel.u })}><u>S</u></button>
            <button aria-label="Barré" className={'txt fmt' + (sel.st ? ' on' : '')} onClick={() => patch(sel.id, { st: !sel.st })}><s>B</s></button>
            <button aria-label="Police" className="txt" style={{ fontFamily: FONTS[sel.font]?.css }} onClick={() => patch(sel.id, { font: FONT_IDS[(FONT_IDS.indexOf(sel.font) + 1) % FONT_IDS.length] })}>Aa</button>
            <button aria-label="Couleur du texte" onClick={() => { const cur = sel.tc || sel.color || TEXT_COLORS[0]; patch(sel.id, { tc: TEXT_COLORS[(TEXT_COLORS.indexOf(cur) + 1) % TEXT_COLORS.length] }); }}><span className="dot" style={{ background: sel.tc || sel.color || TEXT_COLORS[0] }} /></button>
          </>)}
          {sel.kind === 'doodle' && (
            <button aria-label="Couleur du trait" onClick={() => patch(sel.id, { color: DOODLE_COLORS[(DOODLE_COLORS.indexOf(sel.color) + 1) % DOODLE_COLORS.length] })}><Paintbrush size={16} style={{ color: sel.color === '#ffffff' ? '#999' : sel.color }} /></button>
          )}
          {sel.kind === 'postit' && (<>
            <button aria-label="Couleur du post-it" onClick={() => patch(sel.id, { fill: POSTIT_COLORS[(POSTIT_COLORS.indexOf(sel.fill) + 1) % POSTIT_COLORS.length] })}><span className="dot" style={{ background: sel.fill }} /></button>
            <button aria-label="Forme du post-it" className="txt" onClick={() => { const i = POSTIT_SHAPES.findIndex((x) => x.id === sel.shape); patch(sel.id, { shape: POSTIT_SHAPES[(i + 1) % POSTIT_SHAPES.length].id }); }}>Forme</button>
          </>)}
          {sel.kind === 'deco' && (
            <button aria-label="Couleur" onClick={() => patch(sel.id, { color: DECO_COLORS[(DECO_COLORS.indexOf(sel.color) + 1) % DECO_COLORS.length] })}><span className="dot" style={{ background: sel.color }} /></button>
          )}
          {(sel.kind === 'shape' || sel.kind === 'note') && (
            <button aria-label="Couleur de fond" onClick={() => patch(sel.id, { fill: SHAPE_FILLS[(SHAPE_FILLS.indexOf(sel.fill) + 1) % SHAPE_FILLS.length] })}><Paintbrush size={16} /></button>
          )}
          {sel.kind === 'shape' && (
            <button aria-label="Bordure" onClick={() => patch(sel.id, { border: sel.border === 'dashed' ? 'solid' : 'dashed' })}>
              {sel.border === 'dashed' ? <Square size={16} /> : <SquareDashed size={16} />}
            </button>
          )}
          {sel.kind === 'polaroid' && (
            <button aria-label="Style photo" onClick={() => patch(sel.id, { style: sel.style === 'washi' ? 'polaroid' : 'washi' })}><ImagePlus size={16} /></button>
          )}
          {sel.kind === 'mood' && onPin && (
            <button aria-label="Épingler en humeur du jour" onClick={() => onPin(sel.ref)}><Pin size={16} /></button>
          )}
          <button aria-label="Mettre au premier plan" className="txt" onClick={() => toFront(sel.id)}>1er plan</button>
          <button aria-label="Supprimer" className="del" onClick={() => remove(sel.id)}><Trash2 size={16} /></button>
        </div>
      )}
    </div>
  );
}
