import React, { useState } from 'react';
import { Lock, Delete } from 'lucide-react';

// Verrou par code, côté appareil : il évite qu'une autre personne ouvre le carnet
// sur cette tablette. Les notes restent dans le stockage local de l'appareil.
const LOCK_KEY = 'agenda-digital-lock';

export const readLock = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || 'null'); } catch { return null; } };

async function hash(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  if (crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0; for (const b of data) h = (h * 31 + b) | 0; return 'x' + h;
}

export async function setLock(pin) {
  try {
    if (!pin) { localStorage.removeItem(LOCK_KEY); return true; }
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(LOCK_KEY, JSON.stringify({ salt, h: await hash(pin, salt) }));
    return true;
  } catch { return false; }
}

export async function checkPin(pin) {
  const l = readLock();
  return !l || (await hash(pin, l.salt)) === l.h;
}

export function LockScreen({ onUnlock, title }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);
  const [wait, setWait] = useState(0);
  const press = async (d) => {
    if (wait > Date.now()) return;
    const p = (pin + d).slice(0, 8);
    setPin(p); setErr(false);
    if (p.length >= 4 && (await checkPin(p))) { onUnlock(); return; }
    if (p.length === 8) { setErr(true); setPin(''); setWait(Date.now() + 2000); }
  };
  const submit = async () => {
    if (await checkPin(pin)) onUnlock();
    else { setErr(true); setPin(''); setWait(Date.now() + 2000); }
  };
  return (
    <div className="lock">
      <div className="lock-card">
        <Lock size={28} />
        <b>{title}</b>
        <span>Entrez votre code pour ouvrir le carnet</span>
        <div className={'dots' + (err ? ' err' : '')}>{Array.from({ length: Math.max(4, pin.length) }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
        {err && <span className="err-t">Code incorrect</span>}
        <div className="pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)}>{d}</button>)}
          <button onClick={() => setPin(pin.slice(0, -1))} aria-label="Effacer"><Delete size={20} /></button>
          <button onClick={() => press('0')}>0</button>
          <button className="ok" onClick={submit}>OK</button>
        </div>
      </div>
    </div>
  );
}

export function LockSettings({ toast }) {
  const [has, setHas] = useState(!!readLock());
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const save = async () => {
    if (!/^\d{4,8}$/.test(a)) { toast('Le code doit contenir 4 à 8 chiffres'); return; }
    if (a !== b) { toast('Les deux codes ne correspondent pas'); return; }
    if (await setLock(a)) { setHas(true); setA(''); setB(''); toast('Code enregistré 🔒'); }
  };
  return (
    <div className="locks">
      <p className="help">{has ? 'Un code protège l\'ouverture du carnet sur cet appareil.' : 'Demandez un code à chaque ouverture du carnet sur cet appareil.'} Vos notes restent uniquement sur l'appareil : elles ne sont jamais envoyées sur Internet.</p>
      <div className="lockrow">
        <input type="password" inputMode="numeric" autoComplete="new-password" placeholder={has ? 'Nouveau code' : 'Code (4 à 8 chiffres)'} value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} aria-label="Nouveau code" />
        <input type="password" inputMode="numeric" autoComplete="new-password" placeholder="Confirmer" value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ''))} aria-label="Confirmer le code" />
        <button className="pri" onClick={save}>{has ? 'Changer' : 'Activer'}</button>
        {has && <button onClick={async () => { await setLock(''); setHas(false); toast('Code retiré'); }}>Retirer</button>}
      </div>
    </div>
  );
}
