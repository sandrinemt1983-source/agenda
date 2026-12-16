import React, { useEffect, useRef } from 'react';

const REF_W = 500; // épaisseurs relatives à une page de 500 px de large

function strokeStyle(ctx, s, w) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : (s.tool === 'highlighter' ? 'multiply' : 'source-over');
  ctx.globalAlpha = s.tool === 'highlighter' ? 0.38 : 1;
  ctx.strokeStyle = s.tool === 'eraser' ? '#000' : s.color;
  ctx.fillStyle = ctx.strokeStyle;
  return (s.size * w) / REF_W;
}

export function drawStroke(ctx, s, w, h) {
  const pts = s.points;
  if (!pts.length) return;
  const base = strokeStyle(ctx, s, w);
  const variable = s.tool === 'pen' || s.tool === 'marker';
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0] * w, pts[0][1] * h, base / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (!variable) {
    ctx.lineWidth = base;
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i][0] + pts[i + 1][0]) / 2) * w, my = ((pts[i][1] + pts[i + 1][1]) / 2) * h;
      ctx.quadraticCurveTo(pts[i][0] * w, pts[i][1] * h, mx, my);
    }
    const l = pts[pts.length - 1];
    ctx.lineTo(l[0] * w, l[1] * h);
    ctx.stroke();
    return;
  }
  for (let i = 1; i < pts.length; i++) seg(ctx, pts, i, base, w, h);
}

// Pression -> épaisseur, adoucie (les stylets Android envoient souvent des pressions faibles et irrégulières)
let PRESSURE = 'douce';
export const setPressureMode = (m) => { PRESSURE = m || 'douce'; };
const widthK = (p) => (PRESSURE === 'aucune' ? 1 : PRESSURE === 'forte' ? 0.45 + p * 1.1 : 0.72 + Math.sqrt(p) * 0.5);
function seg(ctx, pts, i, base, w, h) {
  const a = pts[i - 1], b = pts[i];
  const p = ((a[2] ?? 0.5) + (b[2] ?? 0.5)) / 2;
  ctx.lineWidth = Math.max(0.6, base * widthK(p));
  ctx.beginPath();
  const pa = pts[i - 2];
  if (pa) {
    const sx = ((pa[0] + a[0]) / 2) * w, sy = ((pa[1] + a[1]) / 2) * h;
    const ex = ((a[0] + b[0]) / 2) * w, ey = ((a[1] + b[1]) / 2) * h;
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(a[0] * w, a[1] * h, ex, ey);
  } else {
    ctx.moveTo(a[0] * w, a[1] * h);
    ctx.lineTo(((a[0] + b[0]) / 2) * w, ((a[1] + b[1]) / 2) * h);
  }
  ctx.stroke();
}

let lastPen = 0; // anti-paume : après le stylet, la main posée sur l'écran ne dessine pas
export function InkLayer({ strokes = [], active, pen, allowFinger, onCommit, onStart, onErase, scale }) {
  const baseRef = useRef(null), liveRef = useRef(null), boxRef = useRef(null);
  const size = useRef({ w: 1, h: 1 });
  const cur = useRef(null);

  const redraw = () => {
    const c = baseRef.current; if (!c) return;
    const ctx = c.getContext('2d');
    const { w, h } = size.current;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore();
    for (const s of strokes) { ctx.save(); drawStroke(ctx, s, w, h); ctx.restore(); }
  };

  const measure = useRef(() => {});
  measure.current = () => {
      const box = boxRef.current;
      if (!box || !baseRef.current || !liveRef.current) return;
      // taille réelle à l'écran SANS les effets de l'animation « tourner la page » (une page en train de pivoter
      // mesure 0 px de large : le calque d'encre restait alors à 0 px et l'écriture ne s'affichait plus)
      const ps = box.closest('.pscale');
      const k = (ps && parseFloat((ps.style.transform.match(/scale\(([\d.]+)\)/) || [])[1])) || 1;
      const r = { width: box.offsetWidth * k, height: box.offsetHeight * k };
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      size.current = { w: r.width, h: r.height };
      for (const c of [baseRef.current, liveRef.current]) {
        c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
        c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      redraw();
  };
  useEffect(() => {
    const ro = new ResizeObserver(() => measure.current());
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { measure.current(); }, [scale]); // l'écran a changé de taille (rotation de la tablette…)
  useEffect(redraw, [strokes]);

  const pt = (e, prev) => {
    const r = cur.rect;
    let pr = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
    if (prev) pr = prev[2] * 0.6 + pr * 0.4; // lissage de la pression
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, pr];
  };

  const down = (e) => {
    if (!active) return;
    if (e.pointerType === 'pen') lastPen = Date.now();
    if (e.pointerType === 'touch' && (!allowFinger || Date.now() - lastPen < 1500)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (cur.current && e.pointerType === 'pen' && cur.current.touch) {
      // la main s'est posée avant le stylet : on jette le trait de la paume et le stylet écrit normalement
      cur.current = null;
      const lc = liveRef.current, x = lc.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, lc.width, lc.height); x.restore();
    }
    if (cur.current) {
      // 2e doigt juste après le 1er : c'est un geste (annuler à 2 doigts…), pas un trait -> on abandonne le trait commencé
      const c = cur.current;
      if (e.pointerType === 'touch' && c.touch && c.s.tool !== 'eraser' && Date.now() - c.t0 < 450) {
        cur.current = null;
        const lc = liveRef.current, x = lc.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, lc.width, lc.height); x.restore();
      }
      return; // un trait est déjà en cours (paume, 2e doigt) : on l'ignore
    }
    e.preventDefault(); e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ }
    cur.rect = boxRef.current.getBoundingClientRect();
    const tool = e.pointerType === 'pen' && ((e.buttons & 32) || e.button === 5) ? 'eraser' : pen.tool; // bout gomme du stylet
    // gomme sélective (surlignage seul, ou ratures) : on ne gomme pas les pixels, on retire des traits entiers
    const emode = tool === 'eraser' && pen.tool === 'eraser' && pen.emode && onErase ? pen.emode : '';
    cur.current = { id: e.pointerId, touch: e.pointerType === 'touch', t0: Date.now(), emode, s: { tool, color: pen.color, size: tool === 'eraser' && pen.tool !== 'eraser' ? Math.max(pen.size * 4, 18) : pen.size, points: [pt(e)] } };
    onStart && onStart();
  };
  const move = (e) => {
    if (e.pointerType === 'pen') lastPen = Date.now(); // stylet en survol : la main qui se pose ensuite est ignorée
    const c = cur.current; if (!c || c.id !== e.pointerId) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    const { w, h } = size.current;
    const s = c.s;
    if (e.pointerType === 'pen') lastPen = Date.now();
    for (const ev of (evs.length ? evs : [e])) {
      const q = pt(ev, s.points[s.points.length - 1]), l = s.points[s.points.length - 1];
      if (Math.abs(q[0] - l[0]) * w < 0.4 && Math.abs(q[1] - l[1]) * h < 0.4) continue; // tremblement : point identique
      s.points.push(q);
      const i = s.points.length - 1;
      if (c.emode) { // trace grise d'aperçu seulement
        const ctx = liveRef.current.getContext('2d');
        ctx.save(); ctx.strokeStyle = 'rgba(120,110,115,.35)'; ctx.lineCap = 'round'; ctx.lineWidth = s.size;
        ctx.beginPath(); ctx.moveTo(s.points[s.points.length - 2][0] * w, s.points[s.points.length - 2][1] * h); ctx.lineTo(q[0] * w, q[1] * h); ctx.stroke(); ctx.restore();
        continue;
      }
      if (s.tool === 'pen' || s.tool === 'marker' || s.tool === 'eraser') {
        const target = s.tool === 'eraser' ? baseRef.current : liveRef.current;
        const ctx = target.getContext('2d');
        ctx.save();
        const base = strokeStyle(ctx, s, w);
        if (s.tool === 'eraser') {
          ctx.lineWidth = base; ctx.beginPath();
          ctx.moveTo(s.points[i - 1][0] * w, s.points[i - 1][1] * h); ctx.lineTo(s.points[i][0] * w, s.points[i][1] * h); ctx.stroke();
        } else seg(ctx, s.points, i, base, w, h);
        ctx.restore();
      }
    }
    if (s.tool === 'highlighter') {
      const ctx = liveRef.current.getContext('2d');
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, liveRef.current.width, liveRef.current.height); ctx.restore();
      ctx.save(); drawStroke(ctx, s, w, h); ctx.restore();
    }
  };
  const up = (e) => {
    const c = cur.current; if (!c || c.id !== e.pointerId) return;
    cur.current = null;
    const s = c.s;
    s.points = s.points.map(([x, y, p]) => [+x.toFixed(4), +y.toFixed(4), +p.toFixed(2)]);
    if (e.pointerType === 'pen') lastPen = Date.now();
    if (c.emode) {
      const lc0 = liveRef.current, x0 = lc0.getContext('2d'); x0.save(); x0.setTransform(1, 0, 0, 1, 0, 0); x0.clearRect(0, 0, lc0.width, lc0.height); x0.restore();
      onErase(s, c.emode, size.current); return;
    }
    // le trait fini passe tout de suite sur le calque de base : pas de clignotement
    if (s.tool !== 'eraser') { const bc = baseRef.current.getContext('2d'); bc.save(); drawStroke(bc, s, size.current.w, size.current.h); bc.restore(); }
    const lc = liveRef.current;
    const ctx = lc.getContext('2d'); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, lc.width, lc.height); ctx.restore();
    onCommit(s);
  };

  return (
    <div ref={boxRef} className="ink" style={{ pointerEvents: active ? 'auto' : 'none', touchAction: active ? 'none' : 'auto' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <canvas ref={baseRef} />
      <canvas ref={liveRef} />
    </div>
  );
}
