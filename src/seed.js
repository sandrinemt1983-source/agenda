import { ymd, uid } from './ics.js';
import { AVATAR_PRESETS, homeDate, holidayEvents } from './data.js';

// Petite photo d'exemple dessinée en SVG (pas de photo réelle)
const scene = (sky1, sky2, sun, hill1, hill2) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs><rect width="120" height="100" fill="url(#g)"/><circle cx="84" cy="38" r="14" fill="${sun}"/><path d="M0 70 Q30 50 60 66 T120 60 V100 H0Z" fill="${hill1}"/><path d="M0 84 Q40 68 80 82 T120 78 V100 H0Z" fill="${hill2}"/></svg>`);

export const SAMPLE_PHOTOS = {
  japon: scene('#fbd3d9', '#fde9d6', '#f48b8b', '#c9a6c9', '#9f86b4'),
  mer: scene('#bfe3f0', '#f2f7f6', '#ffd27a', '#8cc9d6', '#5ea9bd'),
  foret: scene('#e4f0d6', '#fbf6e5', '#f7c66b', '#a8c99a', '#6f9e6a'),
};

// Carnet vierge pour une nouvelle personne / un nouvel appareil : seulement les jours fériés
export function blank() {
  const d = seed();
  return { ...d, days: {}, weekNotes: {}, monthNotes: {}, habits: [], placed: {}, ink: {}, events: d.events.filter((e) => String(e.id).startsWith('ferie-')) };
}

export function seed() {
  const now = homeDate();
  const t = ymd(now);
  const at = (dOff, h, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + dOff); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const dayKey = (off) => { const d = new Date(now); d.setDate(d.getDate() + off); return ymd(d); };
  const habitChecks = (pattern) => {
    const o = {};
    for (let i = -20; i <= 0; i++) if (pattern(i)) o[dayKey(i)] = true;
    return o;
  };
  return {
    v: 1,
    settings: { cover: 'fleuri', title: 'Mon Agenda 2026/2027', font: 'caveat', theme: 'rose', textColor: '#4a3b3f', visionBg: 'liege' },
    days: {
      [t]: {
        mood: 'energie-4', weather: 'partly',
        schedule: { 7: 'Réveil + étirements', 8: 'Café & planning', 14: 'Rédaction rapport Q4', 18: 'Yoga 🧘', 20: 'Lecture' },
        top3: ['Finaliser la présentation client', 'Appeler la banque', '30 min de marche'],
        todos: [
          { id: uid(), text: 'Répondre aux mails importants', done: true, tag: 'pro' },
          { id: uid(), text: 'Préparer la réunion de 10h', done: true, tag: 'pro' },
          { id: uid(), text: 'Envoyer le devis à Martin', done: false, tag: 'pro' },
          { id: uid(), text: 'Acheter un cadeau pour Léa', done: false, tag: 'perso' },
          { id: uid(), text: 'Réserver le dentiste', done: false, tag: 'perso' },
        ],
        meals: { b: 'Porridge & fruits rouges', l: 'Déjeuner avec Léa', d: 'Soupe maison', s: 'Amandes' },
        water: 5,
        review: 'Belle journée productive, la présentation avance bien. Penser à se coucher plus tôt.',
      },
      [dayKey(-1)]: { mood: 'calme-0', weather: 'sun' },
      [dayKey(-2)]: { mood: 'social-1', weather: 'cloud' },
      [dayKey(-3)]: { mood: 'stress-2', weather: 'rain' },
    },
    weekNotes: {},
    monthNotes: { [`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`]: { goals: 'Poser mes intentions\nCréer ma routine du matin\nCommencer le vision board', notes: '' } },
    habits: [
      { id: 'h1', name: 'Boire 2 L d\'eau', checks: habitChecks((i) => i % 3 !== 0) },
      { id: 'h2', name: 'Méditation', checks: habitChecks((i) => i % 2 === 0) },
      { id: 'h3', name: 'Lecture', checks: habitChecks((i) => i % 4 !== 1) },
      { id: 'h4', name: 'Sport', checks: habitChecks((i) => i % 3 === 0) },
    ],
    events: [
      { id: uid(), title: 'Réunion équipe', start: at(0, 10), end: at(0, 11), location: 'Visio', desc: '', allDay: false, source: 'carnet' },
      { id: uid(), title: 'Déjeuner avec Léa', start: at(0, 12, 30), end: at(0, 13, 30), location: 'Café des Arts', desc: '', allDay: false, source: 'carnet' },
      { id: uid(), title: 'Point client', start: at(1, 9, 30), end: at(1, 10, 30), location: '', desc: '', allDay: false, source: 'carnet' },
      { id: uid(), title: 'Cours de yoga', start: at(2, 18), end: at(2, 19), location: 'Studio Lotus', desc: '', allDay: false, source: 'carnet' },
      { id: uid(), title: 'Dîner en famille', start: at(4, 19, 30), end: at(4, 22), location: '', desc: '', allDay: false, source: 'carnet' },
      ...holidayEvents(),
      { id: uid(), title: 'Anniversaire de Léa 🎂', start: at(6, 0), end: at(7, 0), location: '', desc: '', allDay: true, source: 'carnet' },
    ],
    placed: {
      [`day:${t}:0`]: [
        { id: uid(), kind: 'badge', ref: 'badge-0', x: 80, y: 90, w: 30, rot: -6 },
      ],
      [`day:${t}:1`]: [
        { id: uid(), kind: 'avatar', cfg: AVATAR_PRESETS[1].cfg, label: 'Pause Café', x: 84, y: 11, w: 20, rot: 4 },
        { id: uid(), kind: 'mood', ref: 'calme-4', x: 82, y: 64, w: 24, rot: 5 },
      ],
      'vision::0': [
        { id: uid(), kind: 'polaroid', src: SAMPLE_PHOTOS.japon, caption: 'Kyoto au printemps', style: 'polaroid', x: 30, y: 36, w: 38, rot: -5 },
        { id: uid(), kind: 'goal', title: 'Voyage au Japon', progress: 40, x: 70, y: 60, w: 46, rot: 2 },
        { id: uid(), kind: 'polaroid', src: SAMPLE_PHOTOS.mer, caption: 'Plus de mer', style: 'washi', x: 30, y: 80, w: 38, rot: 4 },
        { id: uid(), kind: 'badge', ref: 'badge-17', x: 74, y: 90, w: 32, rot: -4 },
      ],
      'vision::1': [
        { id: uid(), kind: 'goal', title: 'Courir 10 km', progress: 65, x: 32, y: 28, w: 46, rot: -3 },
        { id: uid(), kind: 'polaroid', src: SAMPLE_PHOTOS.foret, caption: 'Week-ends nature', style: 'polaroid', x: 70, y: 36, w: 38, rot: 6 },
        { id: uid(), kind: 'goal', title: 'Lancer mon projet', progress: 25, x: 36, y: 62, w: 46, rot: 2 },
        { id: uid(), kind: 'note', text: '2027 : douceur, audace et équilibre', x: 68, y: 82, w: 42, rot: -3, fill: '#fff1c1' },
      ],
      'shapes::0': [
        { id: uid(), kind: 'shape', shape: 'nuage', fill: '#dfe7fd', border: 'solid', text: 'Projet 2027', x: 50, y: 62, w: 44, ar: 0.7, rot: 0 },
        { id: uid(), kind: 'shape', shape: 'bulle', fill: '#fde2e4', border: 'dashed', text: 'Idées', x: 24, y: 43, w: 30, ar: 0.75, rot: -4 },
        { id: uid(), kind: 'shape', shape: 'bulle', fill: '#e2ece9', border: 'dashed', text: 'Budget', x: 76, y: 43, w: 30, ar: 0.75, rot: 4 },
        { id: uid(), kind: 'shape', shape: 'bulle', fill: '#fff1c1', border: 'dashed', text: 'Planning', x: 24, y: 85, w: 30, ar: 0.75, rot: 3 },
        { id: uid(), kind: 'shape', shape: 'bulle', fill: '#ead9f5', border: 'dashed', text: 'Équipe', x: 76, y: 85, w: 30, ar: 0.75, rot: -3 },
      ],
      'stickers::1': [
        { id: uid(), kind: 'avatar', cfg: AVATAR_PRESETS[0].cfg, label: 'Mode Boss', x: 20, y: 85, w: 22, rot: -4 },
        { id: uid(), kind: 'badge', ref: 'badge-2', x: 52, y: 84, w: 30, rot: 5 },
        { id: uid(), kind: 'mood', ref: 'energie-1', x: 82, y: 86, w: 22, rot: -3 },
      ],
    },
    ink: {},
    custom: [],
    avatar: { ...AVATAR_PRESETS[3].cfg },
  };
}
