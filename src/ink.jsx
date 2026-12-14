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

function seg(ctx, pts, i, base, w, h) {
  const a = pts[i - 1], b = pts[i];
  const p = b[2] ?? 0.5;
  ctx.lineWidth = Math.max(0.6, base * (0.45 + p * 1.1));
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

export function InkLayer({ strokes = [], active, pen, allowFinger, onCommit }) {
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

  useEffect(() => {
    const box = boxRef.current;
    const ro = new ResizeObserver(() => {
      if (!baseRef.current || !liveRef.current) return;
      const r = box.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      size.current = { w: r.width, h: r.height };
      for (const c of [baseRef.current, liveRef.current]) {
        c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
        c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      redraw();
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  useEffect(redraw, [strokes]);

  const pt = (e) => {
    const r = boxRef.current.getBoundingClientRect();
    const pr = e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, pr];
  };

  const down = (e) => {
    if (!active) return;
    if (e.pointerType === 'touch' && !allowFinger) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    cur.current = { id: e.pointerId, s: { tool: pen.tool, color: pen.color, size: pen.size, points: [pt(e)] } };
  };
  const move = (e) => {
    const c = cur.current; if (!c || c.id !== e.pointerId) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    const { w, h } = size.current;
    const s = c.s;
    for (const ev of (evs.length ? evs : [e])) {
      s.points.push(pt(ev));
      const i = s.points.length - 1;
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
    const lc = liveRef.current;
    lc.getContext('2d').save();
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
