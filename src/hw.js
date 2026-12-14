// Écriture manuscrite -> texte (français)
// 1) API native du navigateur (Handwriting Recognition, ChromeOS…) si présente
// 2) sinon le service de reconnaissance d'écriture de Google (celui de Google Saisie)

// strokes : [{ points: [[x, y, pression], ...] }] en coordonnées 0..1 de la page ; W, H : taille de la page en px
export function groupLines(strokes, H) {
  const boxes = strokes.map((s) => {
    const ys = s.points.map((p) => p[1]), xs = s.points.map((p) => p[0]);
    return { s, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }).sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const lines = [];
  for (const b of boxes) {
    const cy = (b.y0 + b.y1) / 2;
    const l = lines.find((L) => cy > L.y0 - 0.01 && cy < L.y1 + 0.01 && b.y1 - b.y0 < (L.y1 - L.y0) * 3 + 0.05);
    if (l) { l.items.push(b); l.y0 = Math.min(l.y0, b.y0); l.y1 = Math.max(l.y1, b.y1); l.x0 = Math.min(l.x0, b.x0); l.x1 = Math.max(l.x1, b.x1); }
    else lines.push({ items: [b], y0: b.y0, y1: b.y1, x0: b.x0, x1: b.x1 });
  }
  // points/accents isolés : rattachés à la ligne la plus proche
  lines.sort((a, b) => a.y0 - b.y0);
  const merged = [];
  for (const l of lines) {
    const prev = merged[merged.length - 1];
    if (prev && (l.y1 - l.y0) * H < 14 && l.y0 - prev.y1 < 0.03) { prev.items.push(...l.items); prev.y1 = Math.max(prev.y1, l.y1); continue; }
    merged.push(l);
  }
  merged.forEach((l) => l.items.sort((a, b) => a.x0 - b.x0));
  return merged;
}

const toPx = (s, W, H, t0) => s.points.map((p, i) => ({ x: Math.round(p[0] * W), y: Math.round(p[1] * H), t: t0 + i * 8 }));

async function nativeRecognize(lines, W, H) {
  if (!('createHandwritingRecognizer' in navigator)) return null;
  try {
    const ok = await navigator.queryHandwritingRecognizer?.({ languages: ['fr'] });
    if (ok === null) return null;
    const rec = await navigator.createHandwritingRecognizer({ languages: ['fr'] });
    const out = [];
    for (const l of lines) {
      const d = rec.startDrawing({ recognitionType: 'text', inputType: 'stylus' });
      let t = 0;
      for (const b of l.items) {
        const st = new window.HandwritingStroke();
        for (const p of toPx(b.s, W, H, t)) st.addPoint(p);
        t += b.s.points.length * 8 + 100;
        d.addStroke(st);
      }
      const pr = await d.getPrediction();
      out.push(pr?.[0]?.text || '');
      d.clear();
    }
    rec.finish?.();
    return out;
  } catch { return null; }
}

async function googleRecognize(lines, W, H) {
  const out = [];
  for (const l of lines) {
    let t = 0;
    const ink = l.items.map((b) => { const ps = toPx(b.s, W, H, t); t += ps.length * 8 + 100; return [ps.map((p) => p.x), ps.map((p) => p.y), ps.map((p) => p.t)]; });
    const r = await fetch('https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ options: 'enable_pre_space', requests: [{ writing_guide: { writing_area_width: Math.round(W), writing_area_height: Math.round(H) }, ink, language: 'fr' }] }),
    });
    if (!r.ok) throw new Error('Reconnaissance indisponible (' + r.status + ')');
    const j = await r.json();
    if (j[0] !== 'SUCCESS') throw new Error('Écriture non reconnue');
    out.push((j[1]?.[0]?.[1]?.[0] || '').trim());
  }
  return out;
}

// Renvoie { text, box } ; box en % de la page
export async function strokesToText(strokes, W, H) {
  const ink = strokes.filter((s) => (s.tool === 'pen' || s.tool === 'marker') && s.points.length);
  if (!ink.length) throw new Error("Écrivez d'abord avec le stylo, puis touchez « Texte »");
  const lines = groupLines(ink, H);
  let res = await nativeRecognize(lines, W, H);
  if (!res || !res.some(Boolean)) {
    if (!navigator.onLine) throw new Error('Connexion internet nécessaire pour la conversion');
    res = await googleRecognize(lines, W, H);
  }
  const text = res.filter(Boolean).join('\n');
  if (!text) throw new Error('Écriture non reconnue, essayez en écrivant un peu plus grand');
  const x0 = Math.min(...lines.map((l) => l.x0)), x1 = Math.max(...lines.map((l) => l.x1));
  const y0 = Math.min(...lines.map((l) => l.y0)), y1 = Math.max(...lines.map((l) => l.y1));
  const lineH = lines.reduce((a, l) => a + (l.y1 - l.y0), 0) / lines.length; // en fraction de hauteur
  return { text, used: ink, x0, x1, y0, y1, lineH, lines: res.filter(Boolean).length };
}
