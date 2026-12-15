// ---------- Années du carnet : 2026 et 2027 ----------
export const YEARS = [2026, 2027];
export const FIRST = new Date(YEARS[0], 0, 1);
export const LAST = new Date(YEARS[YEARS.length - 1], 11, 31);
export const inRange = (d) => d >= FIRST && d < new Date(LAST.getFullYear() + 1, 0, 1);
// Ouvre sur aujourd'hui si on est en 2026 ou 2027, sinon sur la borne la plus proche
export const homeDate = () => { const n = new Date(); return inRange(n) ? n : (n < FIRST ? new Date(FIRST) : new Date(LAST)); };
export const clampRange = (d) => (d < FIRST ? new Date(FIRST) : d > LAST ? new Date(LAST) : d);
// Jours fériés en France (Pâques : 5 avril 2026, 28 mars 2027)
const HOL = {
  2026: { '04-06': 'Lundi de Pâques', '05-14': 'Ascension', '05-25': 'Lundi de Pentecôte' },
  2027: { '03-29': 'Lundi de Pâques', '05-06': 'Ascension', '05-17': 'Lundi de Pentecôte' },
};
const FIXED = { '01-01': 'Jour de l\'An', '05-01': 'Fête du Travail', '05-08': 'Victoire 1945', '07-14': 'Fête nationale', '08-15': 'Assomption', '11-01': 'Toussaint', '11-11': 'Armistice 1918', '12-25': 'Noël' };
export const holidayEvents = () => YEARS.flatMap((y) => Object.entries({ ...FIXED, ...HOL[y] }).map(([md, title]) => {
  const [m, d] = md.split('-').map(Number);
  return { id: `ferie-${y}-${md}`, title: title + ' (férié)', start: new Date(y, m - 1, d).toISOString(), end: new Date(y, m - 1, d + 1).toISOString(), location: '', desc: '', allDay: true, source: 'carnet' };
}));

// ---------- Thèmes, polices, couvertures ----------
export const THEMES = {
  rose: { name: 'Rose poudré', paper: '#fffaf8', line: '#f1d9d6', accent: '#d98c95', soft: '#f8e1e3', deep: '#8a4b55', desk: '#efd9d8' },
  sauge: { name: 'Sauge apaisant', paper: '#fbfcf7', line: '#dbe5d3', accent: '#8fae8b', soft: '#e3eedd', deep: '#4c6b4a', desk: '#d9e3d2' },
  terracotta: { name: 'Terracotta chaud', paper: '#fffaf4', line: '#f0dccb', accent: '#c97b5a', soft: '#f6e0d2', deep: '#8a4a2f', desk: '#ead7c9' },
  lavande: { name: 'Lavande pastel', paper: '#fcfaff', line: '#e3dcf2', accent: '#a493cf', soft: '#ebe5f8', deep: '#5e4c8f', desk: '#ddd6ee' },
  noir: { name: 'Noir & Beige', paper: '#fbf7f0', line: '#e4dccd', accent: '#2b2723', soft: '#efe7da', deep: '#1c1916', desk: '#d8cfbf' },
};

export const FONTS = {
  caveat: { name: 'Caveat', css: "'Caveat', cursive", scale: 1.25 },
  patrick: { name: 'Patrick Hand', css: "'Patrick Hand', cursive", scale: 1.08 },
  playfair: { name: 'Playfair Display', css: "'Playfair Display', serif", scale: 0.95 },
  inter: { name: 'Inter', css: "'Inter', sans-serif", scale: 0.92 },
};

export const COVERS = {
  fleuri: { name: 'Fleuri foncé' },
  arcenciel: { name: 'Pastel arc-en-ciel' },
  beige: { name: 'Minimaliste beige' },
  terracotta: { name: 'Terracotta' },
  marbre: { name: 'Marbre' },
};

export const TABS = [
  { id: 'day', ic: '☀️', label: 'Jour', color: '#f7c6c7' },
  { id: 'week', ic: '🗓️', label: 'Semaine', color: '#fad7b5' },
  { id: 'month', ic: '🌙', label: 'Mois', color: '#fbeaa8' },
  { id: 'vision', ic: '✨', label: 'Vision Board', color: '#cfe8c4' },
  { id: 'shapes', ic: '🔷', label: 'Formes & Blocs', color: '#bfe1ec' },
  { id: 'stickers', ic: '🎀', label: '100+ Stickers & Avatars', color: '#cdd3f3' },
  { id: 'notes', ic: '📝', label: 'Notes libres', color: '#fbe3c8' },
  { id: 'suivis', ic: '🌿', label: 'Suivis & carnets', color: '#f3d9c4' },
  { id: 'lists', ic: '✅', label: 'Listes', color: '#d8ecd0' },
  { id: 'budget', ic: '💰', label: 'Budget', color: '#f6d1e3' },
  { id: 'sync', ic: '🔄', label: 'Synchro Agenda', color: '#e5cdf0' },
];

export const MONTHS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'];
export const MONTHS_LONG = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const MONTH_COLORS = ['#f9c5c9', '#fbcdb8', '#fcd9a8', '#fbe8a6', '#e6efa9', '#c9e9b4', '#b5e5cf', '#b4e0ea', '#b9d2f2', '#c7c6f3', '#dcc4f0', '#f0c3e3'];
export const DAYS_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const DAYS_LONG = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export const WEATHER = [
  { id: 'sun', e: '☀️', l: 'Soleil' }, { id: 'partly', e: '⛅', l: 'Éclaircies' }, { id: 'cloud', e: '☁️', l: 'Nuageux' },
  { id: 'rain', e: '🌧️', l: 'Pluie' }, { id: 'storm', e: '⛈️', l: 'Orage' }, { id: 'snow', e: '❄️', l: 'Neige' }, { id: 'wind', e: '🌬️', l: 'Vent' },
];

// ---------- 100 humeurs en 5 catégories ----------
const P = ['#fde2e4', '#fad2e1', '#e2ece9', '#bee1e6', '#f0efeb', '#dfe7fd', '#cddafd', '#fff1c1', '#ffd6a5', '#caffbf', '#d8c8f0', '#ffc8dd'];
const mk = (cat, list) => list.map(([e, l], i) => ({ id: `${cat}-${i}`, cat, e, l, bg: P[(i * 5 + cat.length) % P.length] }));

export const MOOD_CATS = [
  { id: 'energie', name: 'Énergie & Motivation', items: mk('energie', [
    ['💪', 'Déterminé'], ['🔥', 'En feu'], ['🏅', 'Fier de moi'], ['🎨', 'Créatif'], ['✅', 'Productif'], ['🦸', 'Invincible'], ['💡', 'Inspiré'],
    ['🚀', 'Motivé'], ['⚡', 'Plein d\'énergie'], ['🎯', 'Concentré'], ['🌟', 'Brillant'], ['🏆', 'Champion'], ['📈', 'En progrès'], ['🧠', 'Malin'],
    ['🙌', 'Victorieux'], ['😎', 'Confiant'], ['🌈', 'Optimiste'], ['🏃', 'Actif'], ['✍️', 'Organisé'], ['🎉', 'Accompli'] ]) },
  { id: 'calme', name: 'Calme & Bien-être', items: mk('calme', [
    ['🧘', 'Zen'], ['🙏', 'Reconnaissant'], ['😌', 'Serein'], ['🧸', 'Cocooning'], ['💧', 'Hydraté'], ['😴', 'Reposé'], ['🛁', 'Self-care'],
    ['🌿', 'Apaisé'], ['🍵', 'Tisane time'], ['📖', 'Lecture'], ['🌸', 'Doux'], ['🕯️', 'Cosy'], ['🌙', 'Paisible'], ['🥗', 'Équilibré'],
    ['🚶', 'Balade'], ['🎧', 'Musique'], ['🌊', 'Fluide'], ['🌻', 'Lumineux'], ['💆', 'Détendu'], ['🤍', 'En paix'] ]) },
  { id: 'stress', name: 'Stress & Fatigue', items: mk('stress', [
    ['🤯', 'Débordé'], ['🥱', 'Fatigué'], ['☕', 'Besoin de café'], ['😰', 'Anxieux'], ['📚', 'Surchargé'], ['⏸️', 'En pause'], ['😵‍💫', 'Perdu'],
    ['🤒', 'Patraque'], ['😤', 'Agacé'], ['😔', 'Bof'], ['🌧️', 'Morose'], ['⏰', 'En retard'], ['🔋', 'Batterie faible'], ['😩', 'Épuisé'],
    ['🙃', 'Sens dessus dessous'], ['😶', 'Vide'], ['🫠', 'Je fonds'], ['🐌', 'Au ralenti'], ['🤕', 'Mal de tête'], ['🛌', 'Besoin de dodo'] ]) },
  { id: 'social', name: 'Vie Sociale & Perso', items: mk('social', [
    ['🥰', 'Amoureux'], ['😄', 'Joyeux'], ['🥳', 'Festif'], ['👨‍👩‍👧', 'Famille'], ['🍸', 'Sortie'], ['🎂', 'Anniversaire'], ['✈️', 'Voyage'],
    ['👯', 'Entre amis'], ['🍕', 'Pizza night'], ['🎬', 'Ciné'], ['🛍️', 'Shopping'], ['🐶', 'Câlins animaux'], ['💌', 'Message doux'], ['🎤', 'Karaoké'],
    ['🍽️', 'Resto'], ['🏖️', 'Plage'], ['🎮', 'Jeux'], ['💍', 'Mariage'], ['📞', 'Appel maman'], ['🎁', 'Surprise'] ]) },
];

export const BADGES = [
  'Tout est possible', 'Fière de moi', 'Crois en toi', 'Priorités', 'Urgent', 'Day Off', 'Un pas à la fois', 'Tu gères !',
  'Respire', 'Focus', 'Bravo !', 'Petit à petit', 'À faire', 'Fait ✓', 'Rappel', 'Ose', 'Self-love', 'Rêve grand', 'Merci', 'Deadline',
].map((t, i) => ({ id: `badge-${i}`, cat: 'badges', t, bg: P[(i * 7) % P.length], ink: ['#8a4b55', '#4c6b4a', '#5e4c8f', '#8a4a2f', '#2f5a6b'][i % 5] }));

export const ALL_CATS = [...MOOD_CATS, { id: 'badges', name: 'Météo Intérieure & Badges', items: BADGES }];

// ---------- Avatars ----------
export const AVATAR_OPTIONS = {
  skin: ['#f7d7c4', '#eebf9f', '#d49a72', '#a86f4c', '#6e452d'],
  hair: ['court', 'long', 'chignon', 'bouclé', 'queue', 'carré', 'ondulé'],
  hairColor: ['#2d221c', '#6b4329', '#b07a43', '#e3bf72', '#b5533c', '#9a8fb8', '#121014'],
  eyeColor: ['#3b2b26', '#3f7fc4', '#5b8a4e', '#7a5233'],
  glasses: ['aucune', 'rondes', 'carrées', 'soleil'],
  outfit: ['pro', 'détente', 'sport', 'été', 'noir'],
  expr: ['sourire', 'rire', 'neutre', 'fatigué', 'clin d\'œil', 'concentré'],
  extra: ['aucun', 'café', 'casque', 'ordi', 'haltère', 'cocktail'],
  jewel: ['aucun', 'créoles', 'croix', 'créoles + croix'],
  bg: ['#fde2e4', '#e2ece9', '#dfe7fd', '#fff1c1', '#ead9f5', '#ffd6a5'],
};
const A = (name, o) => ({ name, cfg: { skin: 0, hair: 1, hairColor: 1, glasses: 0, outfit: 0, expr: 0, extra: 0, bg: 0, ...o } });
export const AVATAR_PRESETS = [
  A('Mode Boss', { hair: 5, hairColor: 0, outfit: 0, expr: 0, glasses: 2, extra: 3, bg: 2 }),
  A('Pause Café', { hair: 2, hairColor: 2, outfit: 1, expr: 1, extra: 1, bg: 3 }),
  A('Sportif', { hair: 4, hairColor: 3, outfit: 2, expr: 1, extra: 4, bg: 1 }),
  A('Focus', { hair: 1, hairColor: 1, outfit: 1, expr: 5, glasses: 1, extra: 2, bg: 4 }),
  A('Fatigué', { hair: 3, hairColor: 0, skin: 2, outfit: 1, expr: 3, extra: 1, bg: 5 }),
  A('En vacances', { hair: 1, hairColor: 3, outfit: 3, expr: 1, glasses: 3, extra: 5, bg: 0 }),
  A('Réunion', { hair: 0, hairColor: 0, skin: 3, outfit: 0, expr: 2, extra: 3, bg: 2 }),
  A('Créative', { hair: 3, hairColor: 4, outfit: 1, expr: 0, bg: 4 }),
  A('Lecture', { hair: 2, hairColor: 1, skin: 1, outfit: 1, glasses: 1, expr: 0, bg: 1 }),
  A('Clin d\'œil', { hair: 4, hairColor: 2, skin: 2, outfit: 3, expr: 4, bg: 3 }),
  A('Rendez-vous', { hair: 1, hairColor: 0, skin: 4, outfit: 0, expr: 0, bg: 0 }),
  A('Running', { hair: 4, hairColor: 0, skin: 3, outfit: 2, expr: 1, bg: 1 }),
  A('Télétravail', { hair: 2, hairColor: 5, outfit: 1, expr: 5, extra: 3, bg: 2 }),
  A('Musique', { hair: 0, hairColor: 2, skin: 1, outfit: 1, expr: 1, extra: 2, bg: 4 }),
  A('Soleil', { hair: 5, hairColor: 3, skin: 2, outfit: 3, glasses: 3, expr: 0, bg: 3 }),
  A('Rêveuse', { hair: 1, hairColor: 5, skin: 0, outfit: 1, expr: 2, bg: 4 }),
  A('Gym', { hair: 0, hairColor: 1, skin: 4, outfit: 2, expr: 5, extra: 4, bg: 5 }),
  A('Apéro', { hair: 3, hairColor: 1, skin: 3, outfit: 3, expr: 1, extra: 5, bg: 0 }),
  A('Studieuse', { hair: 5, hairColor: 1, skin: 1, outfit: 0, glasses: 1, expr: 5, extra: 3, bg: 1 }),
  A('Matin calme', { hair: 2, hairColor: 4, skin: 0, outfit: 1, expr: 3, extra: 1, bg: 3 }),
  A('Mon look', { hair: 6, hairColor: 6, skin: 1, eyeColor: 1, outfit: 4, jewel: 3, expr: 0, bg: 0 }),
];
// Avatar photo : options applicables par-dessus la photo
export const PHOTO_KEYS = ['expr', 'glasses', 'extra', 'bg', 'filter'];
export const PHOTO_FILTERS = { naturel: 'none', 'N&B': 'grayscale(1) contrast(1.1)', 'sépia': 'sepia(.75)', doux: 'saturate(.7) brightness(1.08) contrast(.92)', pop: 'saturate(1.6) contrast(1.1)' };
export const EXPR_EMOJI = { sourire: '😊', rire: '😂', neutre: '😐', 'fatigué': '😴', "clin d'œil": '😉', 'concentré': '🧐' };
export const MY_LOOK = AVATAR_PRESETS[AVATAR_PRESETS.length - 1].cfg;

export const SHAPE_FILLS = ['#fde2e4', '#e2ece9', '#dfe7fd', '#fff1c1', '#ead9f5', '#ffd6a5', '#caffbf', '#ffffff'];
export const SHAPE_KINDS = ['nuage', 'hexagone', 'cadre', 'bulle', 'ruban', 'cercle'];
