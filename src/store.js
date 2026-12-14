// Stockage longue durée du carnet : IndexedDB (des centaines de Mo) + copie dans localStorage quand elle tient
const NAME = 'agenda-digital', STORE = 'kv';
let dbp = null;
const open = () => (dbp = dbp || new Promise((res, rej) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result);
  r.onerror = () => { dbp = null; rej(r.error); };
}));
export async function idbGet(k) {
  const d = await open();
  return new Promise((res, rej) => { const q = d.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
export async function idbSet(k, v) {
  const d = await open();
  return new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}
// Demande au navigateur de ne jamais effacer ces données
export const persist = () => { try { navigator.storage?.persist?.(); } catch { /* */ } };
