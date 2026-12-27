// Stockage longue durée du carnet : IndexedDB (des centaines de Mo) + copie dans localStorage quand elle tient
const NAME = 'agenda-digital', STORE = 'kv';
let dbp = null;
const open = () => (dbp = dbp || new Promise((res, rej) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; res(r.result); }; // connexion fermée par le navigateur : on rouvrira
  r.onerror = () => { dbp = null; rej(r.error); };
}));
export async function idbGet(k) {
  const d = await open();
  return new Promise((res, rej) => { const q = d.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
// Lecture insistante : un échec passager ne doit jamais être pris pour un carnet vide. Échoue seulement après plusieurs essais.
export async function idbRead(k, tries = 5) {
  for (let i = 1; ; i++) {
    try { return await Promise.race([idbGet(k), new Promise((_, rej) => setTimeout(() => rej(new Error('délai dépassé')), 12e3))]); }
    catch (e) { dbp = null; if (i >= tries) throw e; await new Promise((r) => setTimeout(r, 250 * i)); }
  }
}
export async function idbSet(k, v) {
  const d = await open();
  return new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}
// Copies de sécurité datées, gardées sur l'appareil : une par jour d'utilisation (les 5 dernières) et une avant chaque import
export const SNAP = 'agenda-digital-snap:';
export async function snapshot(json, name) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, 'readwrite'), s = t.objectStore(STORE);
    s.put({ t: Date.now(), json }, SNAP + name);
    const q = s.getAllKeys();
    q.onsuccess = () => {
      const old = (pre) => q.result.filter((k) => String(k).startsWith(SNAP + pre)).sort();
      old('jour-').slice(0, -5).forEach((k) => s.delete(k));
      old('import-').slice(0, -3).forEach((k) => s.delete(k));
    };
    t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
// Demande au navigateur de ne jamais effacer ces données
export const persist = () => { try { navigator.storage?.persist?.(); } catch { /* */ } };
