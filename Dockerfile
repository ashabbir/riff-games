FROM node:24-bookworm-slim
WORKDIR /srv/riff
RUN mkdir /data && chown node:node /data
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY riff/ ./riff/
COPY packs/ ./packs/
COPY index.html style.css online.js client.js server.mjs rooms.mjs ./
COPY site/ ./site/
COPY marsx/audio.js marsx/orders.js marsx/art.js marsx/world.js marsx/receive.js marsx/arenas.js marsx/duel.js marsx/game.js marsx/title.json marsx/sample.json ./marsx/
COPY dist/Riff-Launcher-arm64.dmg ./dist/
ENV HOST=0.0.0.0 PORT=4173 DB=/data/riff.sqlite
USER node
VOLUME /data
EXPOSE 4173
CMD ["node","server.mjs"]
