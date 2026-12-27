import hashlib, json, os, shutil, sys
# Usage : python3 mkhtml.py DIST_DIR SITE_DIR
D=sys.argv[1] if len(sys.argv)>1 else 'dist'; S=sys.argv[2] if len(sys.argv)>2 else '_site'
css=open(f'{D}/tw.css').read(); js=open(f'{D}/app.js').read()
title='Agenda digital 2026/2027'
search='<meta name="claude:search" content="Agenda digital 2026/2027 interactif façon carnet à spirales, pensé pour tablette avec stylet et iPhone. On y planifie sa journée, sa semaine et son mois, on suit ses habitudes, on écrit au stylet, on colle plus de 100 stickers, humeurs et avatars, on compose un vision board et on importe ou exporte ses rendez-vous en .ics. Style planner pastel type GoodNotes, avec couvertures personnalisables et onglets arc-en-ciel.">'
fonts='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;600;700&family=Inter:wght@400;500;600;700;800&family=Patrick+Hand&family=Playfair+Display:wght@400;600;700&display=swap" rel="stylesheet">'
loading='<div id="root"><p style="font:16px Inter,sans-serif;padding:24px;color:#6b5a60">Ouverture du carnet…</p></div>'
vp='<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">'
# 1) Artifact : un seul fichier
art=f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
{vp}
<title>{title}</title>
{search}
{fonts}
<style>{css}</style>
</head>
<body>
{loading}
<script>{js.replace('</script','<\\/script')}</script>
</body>
</html>'''
open(f'{D}/index.html','w').write(art)
# 2) Site autonome (GitHub Pages) : chemins relatifs, car le site vit sous /agenda/ : script séparé pour une CSP stricte, PWA
os.makedirs(S, exist_ok=True)
for f in os.listdir(S):
    p=os.path.join(S,f)
    if os.path.isfile(p) and not f.startswith('icon-'): os.remove(p)
csp=("default-src 'self'; script-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; "
     "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://www.googleapis.com https://accounts.google.com https://inputtools.google.com; frame-src https://accounts.google.com; "
     "manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests")
ver=hashlib.sha256(js.encode()).hexdigest()[:10]
open(f'{S}/app.js','w').write(js)
site=f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
{vp}
<title>{title}</title>
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Mon Agenda">
<meta name="theme-color" content="#efd9d8">
<link rel="manifest" href="manifest.webmanifest" crossorigin="use-credentials">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" href="icon-192.png">
{fonts}
<style>{css}</style>
</head>
<body>
{loading}
<script src="app.js?v={ver}" defer></script>
</body>
</html>'''
open(f'{S}/index.html','w').write(site)
# 3) Page de secours : retrouve les copies du carnet sans ouvrir l'agenda (même adresse, donc mêmes données)
sec=open(f'{D}/secours.js').read(); open(f'{S}/secours.js','w').write(sec)
sver=hashlib.sha256(sec.encode()).hexdigest()[:10]
open(f'{S}/secours.html','w').write(f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Secours : retrouver mon carnet</title>
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<style>
[hidden]{{display:none!important}}
body{{font:17px/1.5 system-ui,sans-serif;color:#3d3035;background:#fbf3f1;margin:0;padding:20px;max-width:640px;margin:auto}}
h1{{font-size:24px;line-height:1.25}} p{{margin:6px 0}}
button{{font:inherit;font-weight:600;padding:12px 16px;border-radius:12px;border:1px solid #c98a96;background:#fff;color:#7a3645;margin:8px 0}}
#google{{width:100%;background:#a8485c;border-color:#a8485c;color:#fff}} button:disabled{{opacity:.5}}
#state{{background:#fff;border-radius:12px;padding:12px;margin:12px 0}}
.copy{{background:#fff;border:1px solid #ead5d3;border-radius:14px;padding:14px;margin:12px 0}} .best{{border:2px solid #4f8a6a}}
input{{font:inherit;padding:10px;border-radius:10px;border:1px solid #c98a96}}
</style>
</head>
<body>
<h1>Retrouver mon carnet</h1>
<p>Cette page cherche les copies de ton carnet. Elle n'efface rien et ne remplace rien.</p>
<form id="pin" hidden><label>Ton code de verrouillage<br><input id="code" type="password" inputmode="numeric" autocomplete="off"></label> <button>Ouvrir</button></form>
<div id="state" role="status">Recherche…</div>
<div id="main" hidden>
<button id="google">Chercher aussi sur Google</button>
<div id="list"></div>
<div id="sum" hidden><button id="copy">Copier le résumé</button></div>
</div>
<script src="secours.js?v={sver}" defer></script>
</body>
</html>''')
json.dump({"id":"./","name":"Mon Agenda 2026/2027","short_name":"Mon Agenda","description":"Agenda digital pastel 2026/2027","start_url":"./","scope":"./","display":"fullscreen","display_override":["fullscreen","standalone"],"background_color":"#efd9d8","theme_color":"#efd9d8","orientation":"any","lang":"fr",
 "shortcuts":[{"name":"Aujourd'hui","short_name":"Jour","url":"./?v=day","icons":[{"src":"icon-192.png","sizes":"192x192"}]},{"name":"Ma semaine","short_name":"Semaine","url":"./?v=week","icons":[{"src":"icon-192.png","sizes":"192x192"}]},{"name":"Ce mois-ci","short_name":"Mois","url":"./?v=month","icons":[{"src":"icon-192.png","sizes":"192x192"}]},{"name":"Mes listes","short_name":"Listes","url":"./?v=lists","icons":[{"src":"icon-192.png","sizes":"192x192"}]}],
 "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png","purpose":"any"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},open(f'{S}/manifest.webmanifest','w'),ensure_ascii=False,indent=1)
open(f'{S}/sw.js','w').write(f'''// Hors-ligne : garde une copie du carnet sur l'appareil
const CACHE = 'agenda-{ver}';
const CORE = ['./', './index.html', './app.js?v={ver}', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png'];
self.addEventListener('install', (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', (e) => {{ e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('agenda-')).map((k) => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', (e) => {{
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const fonts = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !fonts) return;
  if (/\\/secours\\.(html|js)$/.test(u.pathname)) return; // page de secours : toujours en direct, jamais à la place de l'agenda
  if (r.mode === 'navigate') {{
    e.respondWith(fetch(r).then((res) => {{ const c = res.clone(); caches.open(CACHE).then((x) => x.put('./index.html', c)); return res; }}).catch(() => caches.match('./index.html')));
    return;
  }}
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {{ if (res.ok || res.type === 'opaque') {{ const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); }} return res; }})));
}});
''')
open(f'{S}/robots.txt','w').write('User-agent: *\nDisallow: /\n')
open(f'{S}/.nojekyll','w').write('')
for f in os.listdir('public'):
    shutil.copy(os.path.join('public',f), S)
print('ok', ver)
