import React, { useEffect, useRef, useState } from 'react';
import { X, Eraser, Check } from 'lucide-react';
import { drawStroke } from './ink.jsx';
import { strokesToText } from './hw.js';

// Écrire au stylet dans n'importe quel champ (fenêtres, tiroirs, pages en mode Tactile) :
// toucher un champ avec le stylet ouvre un petit carnet d'écriture, le texte reconnu va dans le champ.
const TEXTLIKE = /^(text|search|tel|email|url|)$/;
export const isTextField = (el) => el && ((el.tagName === 'TEXTAREA') || (el.tagName === 'INPUT' && TEXTLIKE.test(el.getAttribute('type') || '')));

// remplace tout le contenu d'un champ (gomme sur une ligne écrite)
export function setFieldValue(f, v) {
  const setter = Object.getOwnPropertyDescriptor(f.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
  setter.call(f, v);
  f.dispatchEvent(new Event('input', { bubbles: true }));
}
export const isAddField = (f) => f.tagName !== 'TEXTAREA' && /^(\+ )?(nouvelle|nouveau|ajouter)/i.test(f.placeholder || '');
export const submitField = (f) => f.isConnected && f.value.trim() && f.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
// opts.sep : séparateur imposé (' ' pour continuer la même ligne) ; opts.noEnter : l'appelant valide lui-même la ligne « + nouvelle… »
export function fillField(f, text, opts = {}) {
  const area = f.tagName === 'TEXTAREA';
  const was = f.value;
  const setter = Object.getOwnPropertyDescriptor(area ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
  setter.call(f, was ? `${was.replace(/\s+$/, '')}${opts.sep || (area ? '\n' : ' ')}${text}` : text);
  f.dispatchEvent(new Event('input', { bubbles: true }));
  if (!opts.noEnter && !was && isAddField(f)) setTimeout(() => submitField(f), 30);
}

export function useHandwritePad(enabled) {
  const [target, setTarget] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const down = (e) => {
      if (e.pointerType !== 'pen') return;
      const f = e.target.closest?.('input, textarea');
      if (!isTextField(f) || f.disabled || f.closest('.hwpad')) return;
      if (f.readOnly && !f.closest('.placed')) return;
      // sur une page en mode Stylet, c'est l'encre qui s'en charge
      if (document.querySelector('.ink[style*="pointer-events: auto"]') && f.closest('.page')) return;
      e.preventDefault(); e.stopPropagation();
      setTarget(f);
    };
    window.addEventListener('pointerdown', down, true);
    return () => window.removeEventListener('pointerdown', down, true);
  }, [enabled]);
  return [target, setTarget];
}

export function HandwritePad({ target, onClose, toast }) {
  const cv = useRef(null), box = useRef(null);
  const strokes = useRef([]), cur = useRef(null), timer = useRef(null);
  const [busy, setBusy] = useState(false);
  const [n, setN] = useState(0);
  const size = () => { const r = box.current.getBoundingClientRect(); return { w: r.width, h: r.height }; };
  useEffect(() => {
    const c = cv.current, r = box.current.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = r.width * dpr; c.height = r.height * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    return () => clearTimeout(timer.current);
  }, []);
  const redraw = () => { const c = cv.current, ctx = c.getContext('2d'), { w, h } = size(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore(); strokes.current.forEach((s) => { ctx.save(); drawStroke(ctx, s, w, h); ctx.restore(); }); };
  const pt = (e) => { const r = box.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.pressure > 0 && e.pointerType === 'pen' ? e.pressure : 0.5]; };
  const down = (e) => {
    if (cur.current || e.pointerType === 'touch') return; // ouvert au stylet : la main posée n'écrit pas
    e.preventDefault(); clearTimeout(timer.current);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ }
    cur.current = { id: e.pointerId, s: { tool: 'pen', color: '#2b2430', size: 3, points: [pt(e)] } };
  };
  const move = (e) => {
    const c = cur.current; if (!c || c.id !== e.pointerId) return;
    for (const ev of (e.getCoalescedEvents?.() || [e])) c.s.points.push(pt(ev));
    redraw(); const ctx = cv.current.getContext('2d'), { w, h } = size(); ctx.save(); drawStroke(ctx, c.s, w, h); ctx.restore();
  };
  const up = (e) => {
    const c = cur.current; if (!c || c.id !== e.pointerId) return;
    cur.current = null; strokes.current.push(c.s); setN(strokes.current.length); redraw();
    timer.current = setTimeout(insert, 1200);
  };
  const clear = () => { clearTimeout(timer.current); strokes.current = []; setN(0); redraw(); };
  async function insert() {
    clearTimeout(timer.current);
    if (!strokes.current.length || busy) return;
    setBusy(true);
    try {
      const { w, h } = size();
      const r = await strokesToText(strokes.current, w, h);
      const text = (target.tagName === 'TEXTAREA' ? r.text : r.text.replace(/\n/g, ' ')).trim();
      if (text) { fillField(target, text); toast(`« ${text} » ✓`); }
      strokes.current = []; setN(0); redraw();
    } catch (err) { toast(err.message || 'Écriture non reconnue'); }
    setBusy(false);
  }
  const label = target.getAttribute('aria-label') || target.placeholder || 'ce champ';
  return (
    <div className="modal hwpad-modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet hwpad">
        <div className="dh"><b>✍️ Écrire dans « {label.slice(0, 40)} »</b><button onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>
        {target.value && <p className="help hp-cur">Déjà écrit : {target.value.slice(-80)}</p>}
        <div ref={box} className="hp-zone" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <canvas ref={cv} />
          {!n && <span className="hp-ph">Écrivez ici avec le stylet…</span>}
        </div>
        <div className="sync-act">
          <button onClick={clear} disabled={!n}><Eraser size={14} /> Effacer</button>
          <button className="pri" onClick={insert} disabled={!n || busy}><Check size={14} /> {busy ? 'Lecture…' : 'Insérer'}</button>
          <button onClick={onClose}>Terminé</button>
        </div>
        <p className="help">Le texte s'insère tout seul 1 seconde après la dernière lettre. Tu peux écrire plusieurs fois de suite.</p>
      </div>
    </div>
  );
}
