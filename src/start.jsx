import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Upload, BookOpen, Smartphone } from 'lucide-react';

// ---------- Installer l'application (Chrome sur Android et ordinateur) ----------
let evt = null; const subs = new Set();
const tell = () => subs.forEach((f) => f(!!evt));
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); evt = e; tell(); });
  window.addEventListener('appinstalled', () => { evt = null; tell(); });
}
export const asApp = () => { try { return matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || !!navigator.standalone; } catch { return false; } };
export function useInstall() {
  const [can, setCan] = useState(!!evt);
  useEffect(() => { subs.add(setCan); setCan(!!evt); return () => subs.delete(setCan); }, []);
  const install = async () => { const e = evt; if (!e) return false; evt = null; tell(); e.prompt(); return (await e.userChoice)?.outcome === 'accepted'; };
  return [can && !asApp(), install];
}

// ---------- Carnet vide : on le dit, et on propose de retrouver le sien ----------
const NEW = 'agenda-digital-new'; // « c'est mon premier carnet », propre à l'appareil
export const isNew = () => { try { return localStorage.getItem(NEW) === '1'; } catch { return true; } };
export function EmptyStart({ google, busy, step, onGoogle, onFile, onNew }) {
  const file = useRef(null);
  return (
    <div className="modal">
      <div className="sheet small empty-start">
        <b>Ce carnet est vide ici</b>
        <p className="help">Si tu as déjà un carnet, il n'est pas forcément perdu : chaque navigateur et chaque appareil a sa propre mémoire. Ouvre d'abord l'agenda avec son icône habituelle. S'il est vide là aussi, retrouve-le ci-dessous.</p>
        <div className="sync-act col">
          {google && <button className="pri" disabled={busy} onClick={onGoogle}><Cloud size={16} /> {busy ? step || 'Recherche…' : 'Retrouver mon carnet avec Google'}</button>}
          <button disabled={busy} onClick={() => file.current.click()}><Upload size={16} /> Importer ma sauvegarde</button>
          <button disabled={busy} onClick={() => { try { localStorage.setItem(NEW, '1'); } catch { /* */ } onNew(); }}><BookOpen size={16} /> C'est mon premier carnet</button>
        </div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(await f.text()); }} />
      </div>
    </div>
  );
}
export const InstallButton = ({ onDone }) => {
  const [can, install] = useInstall();
  return can ? <button className="tb install" title="Installer l'agenda : une icône sur l'écran d'accueil, ouverture en plein écran" onClick={async () => { if (await install()) onDone(); }}><Smartphone size={17} /><span>Installer l'appli</span></button> : null;
};
