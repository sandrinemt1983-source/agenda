#!/usr/bin/env bash
# Construit le site dans _site/ (utilisé par GitHub Actions)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
npx tailwindcss -i src/styles.css -o dist/tw.css --minify
# le CSS est injecté par mkhtml.py, pas par esbuild
sed "s#import './styles.css';##" src/main.jsx > src/main.build.jsx
npx esbuild src/main.build.jsx --bundle --minify --format=iife --define:process.env.NODE_ENV='"production"' --define:__BUILD__="\"$(TZ=Europe/Paris date '+%d/%m %Hh%M')\"" --jsx=automatic --outfile=dist/app.js --log-level=warning
rm src/main.build.jsx
npx esbuild src/secours.js --bundle --minify --format=iife --define:process.env.NODE_ENV='"production"' --jsx=automatic --outfile=dist/secours.js --log-level=warning
python3 mkhtml.py dist _site
