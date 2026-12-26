// Anti-paume : pendant l'écriture au stylet, la main posée sur l'écran ne doit rien faire
// (ni trait, ni zoom, ni page tournée, ni annulation à 2 doigts, ni appui sur un onglet).
// Écouteurs en phase de capture sur window : les contacts de la main sont arrêtés avant d'atteindre l'appli.
const SCOPE = '.desk.inking, .hwpad-modal'; // zones où l'on écrit ; les barres d'outils restent utilisables au doigt
const GUARD = 1200; // ms après le dernier signe du stylet (contact ou survol)
const PALM_PX = 55; // largeur de contact (px CSS) au-delà de laquelle ce n'est plus un bout de doigt
const SEEN = 'agenda-digital-pen-seen'; // propre à l'appareil, non synchronisé

let lastPen = 0, penId = null, seen = false;
try { seen = localStorage.getItem(SEEN) === '1'; } catch { /* */ }
const fingers = new Set(); // contacts tactiles en cours, acceptés
const palms = new Map(); // pointerId -> point de départ des contacts refusés
const palmTouches = new Set(); // les mêmes, côté événements touch*

// stylet posé (borné dans le temps, au cas où le navigateur oublierait d'annoncer qu'il est levé)
export const penDown = () => penId !== null && Date.now() - lastPen < 5000;
export const penRecent = (ms = GUARD) => penDown() || Date.now() - lastPen < ms;

// prévient l'appli que les gestes tactiles commencés venaient de la main
export const PALM_EVENT = 'agenda-palm';
const cancelGestures = () => window.dispatchEvent(new Event(PALM_EVENT));
const inScope = (e) => !!e.target.closest?.(SCOPE);
const isWide = (e) => seen && Math.max(e.width || 0, e.height || 0) > PALM_PX;

function onDown(e) {
  if (e.pointerType === 'pen') {
    lastPen = Date.now(); penId = e.pointerId;
    if (!seen) { seen = true; try { localStorage.setItem(SEEN, '1'); } catch { /* */ } }
    // la main s'est posée avant le stylet
    if (fingers.size && inScope(e)) { fingers.forEach((id) => palms.set(id, null)); fingers.clear(); cancelGestures(); }
    return;
  }
  if (e.pointerType !== 'touch') return;
  if (e.isPrimary && !fingers.size) palms.clear(); // nouvelle série de contacts
  if (inScope(e) && (penRecent() || isWide(e))) {
    palms.set(e.pointerId, [e.clientX, e.clientY]);
    e.stopImmediatePropagation();
  } else fingers.add(e.pointerId);
}
function onMove(e) {
  if (e.pointerType === 'pen') { lastPen = Date.now(); return; }
  if (e.pointerType !== 'touch') return;
  // une paume se pose par le bord puis s'étale : le contact s'élargit en cours de route
  if (fingers.has(e.pointerId) && isWide(e) && inScope(e)) { fingers.delete(e.pointerId); palms.set(e.pointerId, null); cancelGestures(); }
  if (palms.has(e.pointerId)) e.stopImmediatePropagation();
}
function onUp(e) {
  if (e.pointerType === 'pen') { lastPen = Date.now(); if (penId === e.pointerId) penId = null; return; }
  fingers.delete(e.pointerId);
}
// pointerdown précède toujours touchstart : on reconnaît le contact refusé à sa position
function onTouchStart(e) {
  const list = [...e.changedTouches];
  list.forEach((t) => {
    palmTouches.delete(t.identifier);
    for (const p of palms.values()) if (p && Math.hypot(p[0] - t.clientX, p[1] - t.clientY) < 2) palmTouches.add(t.identifier);
  });
  if (!list.every((t) => palmTouches.has(t.identifier))) return;
  if (e.cancelable) e.preventDefault(); // ni défilement, ni clic, ni clavier
  e.stopImmediatePropagation();
}
function onTouchOther(e) {
  if ([...e.changedTouches].every((t) => palmTouches.has(t.identifier))) e.stopImmediatePropagation();
}
function onClick(e) {
  if (e.pointerType === 'touch' && palms.has(e.pointerId)) { e.preventDefault(); e.stopImmediatePropagation(); }
}

window.addEventListener('pointerdown', onDown, true);
window.addEventListener('pointermove', onMove, true);
window.addEventListener('pointerup', onUp, true);
window.addEventListener('pointercancel', onUp, true);
window.addEventListener('touchstart', onTouchStart, { capture: true, passive: false });
window.addEventListener('touchmove', onTouchOther, { capture: true, passive: true });
window.addEventListener('touchend', onTouchOther, { capture: true, passive: true });
window.addEventListener('touchcancel', onTouchOther, { capture: true, passive: true });
window.addEventListener('click', onClick, true);
window.addEventListener('contextmenu', (e) => { if (inScope(e) && penRecent()) e.preventDefault(); }, true); // appui long de la main
