import React, { useRef } from 'react';
import { Minus, Plus, RotateCcw, RotateCw, Trash2, Pin, Square, SquareDashed, Paintbrush, ImagePlus } from 'lucide-react';
import { ALL_CATS, SHAPE_FILLS } from './data.js';
import { Avatar } from './avatar.jsx';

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
      <textarea className="hw shape-txt" value={it.text || ''} placeholder="Écrire ici…" readOnly={!editable}
        onChange={(e) => onText(e.target.value)} />
    </div>
  );
}

function Goal({ it, onPatch, editable }) {
  return (
    <div className="goal-card">
      <div className="goal-pin" />
      <input className="hw goal-t" value={it.title} readOnly={!editable} onChange={(e) => onPatch({ title: e.target.value })} />
      <div className="goal-bar"><div style={{ width: `${it.progress}%` }} /></div>
      <div className="goal-row">
        <button onClick={() => onPatch({ progress: Math.max(0, it.progress - 5) })} aria-label="Moins">−</button>
        <span>{it.progress}%</span>
        <button onClick={() => onPatch({ progress: Math.min(100, it.progress + 5) })} aria-label="Plus">+</button>
      </div>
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
    case 'badge': return <Badge b={BY_ID[it.ref]} />;
    case 'avatar': return <div className="avatar-st"><Avatar cfg={it.cfg} />{it.label && <span>{it.label}</span>}</div>;
    case 'image': return <img className="img-st" src={it.src} alt="Sticker" draggable={false} />;
    case 'polaroid': return <Polaroid it={it} onPatch={onPatch} editable={editable} />;
    case 'goal': return <Goal it={it} onPatch={onPatch} editable={editable} />;
    case 'note': return <textarea className="hw note-it" style={{ background: it.fill }} value={it.text} readOnly={!editable} onChange={(e) => onPatch({ text: e.target.value })} />;
    case 'shape': return <ShapeItem it={it} editable={editable} onText={(text) => onPatch({ text })} />;
    default: return null;
  }
}

// Calque d'éléments libres (stickers, avatars, formes, photos…)
export function PlacedLayer({ items = [], interactive, selected, setSelected, onChange, onPin }) {
  const box = useRef(null);
  const drag = useRef(null);

  const patch = (id, p) => onChange(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const remove = (id) => { onChange(items.filter((i) => i.id !== id)); setSelected(null); };
  const toFront = (id) => { const it = items.find((i) => i.id === id); if (it && items[items.length - 1].id !== id) onChange([...items.filter((i) => i.id !== id), it]); };

  const down = (e, it) => {
    if (!interactive) return;
    e.stopPropagation();
    setSelected(it.id);
    const r = box.current.getBoundingClientRect();
    drag.current = { id: it.id, sx: e.clientX, sy: e.clientY, x: it.x, y: it.y, w: r.width, h: r.height, moved: false, pid: e.pointerId, el: e.currentTarget };
  };
  const move = (e) => {
    const d = drag.current; if (!d || d.pid !== e.pointerId) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 7) return;
    if (!d.moved) {
      d.moved = true;
      try { d.el.setPointerCapture(e.pointerId); } catch { /* */ }
      if (document.activeElement && d.el.contains(document.activeElement)) document.activeElement.blur();
    }
    e.preventDefault();
    const x = Math.max(0, Math.min(100, d.x + (dx / d.w) * 100));
    const y = Math.max(0, Math.min(100, d.y + (dy / d.h) * 100));
    const el = d.el; el.style.left = x + '%'; el.style.top = y + '%';
    d.nx = x; d.ny = y;
  };
  const up = (e) => {
    const d = drag.current; if (!d || d.pid !== e.pointerId) return;
    drag.current = null;
    if (d.moved && d.nx != null) patch(d.id, { x: d.nx, y: d.ny });
  };

  const sel = items.find((i) => i.id === selected);
  return (
    <div ref={box} className="placed">
      {items.map((it) => (
        <div key={it.id} className={'item' + (it.id === selected && interactive ? ' sel' : '') + (interactive ? ' live' : '')}
          style={{ left: it.x + '%', top: it.y + '%', width: it.w + '%', transform: `translate(-50%,-50%) rotate(${it.rot || 0}deg)` }}
          onPointerDown={(e) => down(e, it)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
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
