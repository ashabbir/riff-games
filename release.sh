#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
domain=${1:?Pass a public DNS hostname}
[[ "$domain" =~ ^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$ ]] || { echo 'Expected a hostname without protocol or port' >&2; exit 1; }
export RIFF_DOMAIN="$domain" RIFF_SERVER="https://$domain"
unset RIFF_TEST
docker compose config --quiet
npm test
npm run mac
printf 'RIFF_DOMAIN=%s\n' "$domain" > dist/production.env
COPYFILE_DISABLE=1 tar -cf dist/riff-release.tar Dockerfile .dockerignore compose.yaml \
  package.json package-lock.json riff packs index.html style.css online.js client.js server.mjs rooms.mjs marsx/{title.json,sample.json,arenas.js,game.js,duel.js,orders.js,art.js,world.js,receive.js,audio.js} \
  site/images site/{riff.svg,index.html,library.js,cover.js,scoreboard.css,scoreboard.js} \
  dist/{production.env,Riff-Launcher-arm64.dmg}
shasum -a 256 dist/riff-release.tar dist/Riff-Launcher-arm64.dmg
