import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);

// Mode hors-ligne pour la version installée (site autonome uniquement)
if ('serviceWorker' in navigator && !window.claude && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((r) => {
      r.update();
      // appli restée ouverte en arrière-plan (tablette) : on vérifie s'il y a une nouvelle version à chaque retour
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
    }).catch(() => {});
  });
  // Nouvelle version publiée : on recharge une fois pour l'afficher tout de suite
  const had = !!navigator.serviceWorker.controller;
  let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
}
