# Riff

## Pocket Arcade

Open [docs/index.html](docs/index.html) locally in a browser or choose Arcade in the launcher. These three solo games work offline.

- **Halo Drift** — tap or press Space to reverse orbit. Catch gold stars and avoid the red spike.
- **Cloudline** — tap or press Space to stack floors. Perfect alignment restores lost width.
- **Bloom Circuit** — tap a flower or use the arrow keys and Space. Open every flower by flipping neighbors.

All three games and both desktop arenas have synthesized music and effects. The Sound button remembers your preference. The MarsX campaign has separate audio controls.

## Desktop launcher

Open the launcher with `npm start` or the MarsX workbench with `npm run dev`. See the [launcher, pack and server guide](riff/README.md) for controls, AI configuration, testing and current limitations.

## MarsX

Use the [local website](http://127.0.0.1:4173/) to download **Riff Launcher** for Apple Silicon. Open the DMG, drag the launcher to Applications, then choose Games → MarsX → Download. Select Play MarsX for campaign and co-op or Set up arena for duels. Back to launcher returns to your library.

Choose Change mission to preview the six campaign maps. Elysium Planitia is the original survival mission. Hellas Basin requires stockpiling ore and gas. Hold Valles Gate for eight minutes, clear both nests on Tharsis Ridge, research Overcharge and deploy two mechs at Borealis Station, or destroy the northwest core in Olympus Breach. The host chooses a campaign in co-op.

## First landing

Drag over the four bots and right-click blue crystals. Assign one bot to the green gas vent. Select a bot and choose a structure, then click a clear tile. Workers must reach the construction site. Right-click damaged buildings with a bot to repair them. A Solar Array adds eight supply. Train at HQ, Cyber-Barracks and Mech Foundry. Build turrets before 90 seconds.

Scroll to zoom. WASD or edge pan moves the camera. Space returns to HQ. Click the minimap to jump. Save groups with Ctrl + number and recall with the number. Right-click terrain to move or an enemy to attack. Esc cancels placement or pauses. Destroy the Brood Core or keep HQ alive through extraction.

## Publishing levels

Under Expansions, create a mission and save it privately. Alternatively upload a JSON file like [Red Frontier](marsx/sample.json). Select a mission to test it. Publish shares the whole pack with every player of this title. Use another pack name for revisions. Each pack contains 1–10 levels and fits in 16 KB. Names begin with a letter or digit and support spaces, dots, underscores and hyphens, up to 40 characters. Use integer terrain seeds 1–999999, duration 10–15 minutes and wave intervals 60–120 seconds. Seeds vary crater placement. Packs contain data only.

## Build and test

On an Apple Silicon Mac with Xcode command line tools, run `npm ci` then `node node_modules/electron/install.js`. Use `npm run desktop` for development. Run `npm test` for simulation tests and `python3 smoke.py` for the desktop test on a temporary database on port 4174.

Run `npm run mac` to build the app and verified DMG in dist. Set RIFF_SERVER to the public HTTPS origin without a trailing slash before building a release. The current signing step is local ad-hoc signing. Public distribution needs Developer ID signing and notarization.

## Server

Build the installer first, then run `docker build -t riff-server .`. Deploy behind an HTTPS reverse proxy with a persistent volume mounted at /data. The API listens on port 4173. For example, run `docker run -d --name riff -p 127.0.0.1:4173:4173 -v riff-data:/data riff-server` on the host. Use /lobby?title=marsx to check availability. Accounts and scores belong to each server. Solo and Vs Codex scores are client reported. Co-op is simulated and scored on the server.

## Adding a title

The website discovers lowercase title directories with title.json at startup. Put a cover and gameplay images in site/images using NAME-cover.jpg and NAME-0.jpg, NAME-1.jpg and so on, where NAME is the title directory. Regenerate the MarsX gallery with `node prepare.mjs` and `python3 launcher/gallery.py` using Chrome and Playwright. Only approved packs can run. See riff/README.md for the current pack contract.

## Website and desktop sign-in

Visit http://127.0.0.1:4173/ to browse screenshots and download the launcher without an account. Choose Sign in, then Create account to register. Use the same credentials in MarsX. The website and desktop have separate sessions.

Run `WEB_ONLY=1 python3 site_test.py` with Chrome and Playwright to test the public installer, images, login and scores against an in-memory server.

## Sound

Use Audio on the home screen or press Esc during a match. Music, ambience and effects have separate saved sliders. Mute all persists across launches. Audio is synthesized locally, including the adaptive combat score and stereo cues.

## Starting defenses

Every match includes two free placements. Press Z for a Pulse Cannon (area damage) or X for a Laser Turret (rapid single-target damage), then click a visible, clear tile. The preview shows coverage. Right-click or press Esc to cancel. No worker, upgrade or supply is required. Additional cannons cost 140 ore and 25 gas, and lasers cost 100 ore and 15 gas.

## Live preview and squad orders

Run `npm run dev` with the Riff server running. The development window has a separate sign-in session. Use Command-R to reload after `node prepare.mjs`. Reloading ends the current match.

Double-click a unit to select all friendly units of that type on the map. T or Attack followed by clicking an enemy orders selected fighters to pursue that group. Y or Guard followed by a location sets a six-tile defensive radius. Right-click to replace the order. Each fighter earns one rank per kill up to five ranks. Each rank adds 12% of base damage and 8% of base HP, rounded to whole points. Promotions last for the match.

## Unit reactions and production

Combat units counterattack when hit, then resume their previous orders. Workers flee and resume their work when safe. Select HQ, Barracks or Foundry and right-click open ground or press T and click to set a rally point. The flag shows the selected building's destination. It applies to new units.

Place several buildings with the same worker selected to queue construction. Costs are paid at placement. Numbered markers show build order. Workers selected together share the new sites. A manual right-click replaces queued tasks and leaves unfinished sites available for another worker to complete.

## Multiplayer and scores

Open Multiplayer, create a room and give its eight-character code to one to three other players. Players need different accounts on the same Riff server. Select Start match after everyone joins. Co-op currently uses the first base mission with one shared colony, economy and army. Each player has a private selection and camera. The match continues while a menu is open. The room host transfers on departure. Rooms live in server memory and do not survive server restarts.

The development server binds to this Mac only. For multiple Macs use a shared Riff host behind HTTPS and enter the same origin in Server settings on all clients. A room code alone does not expose your Mac to the internet. The same-Mac test uses separate Electron profiles. Use a single server process with a persistent SQLite volume.

Open Scoreboard in the desktop client or on any title card on the Riff website. Scores are personal bests by title and mode, or the best score by that exact co-op roster. The Riff server determines co-op results. Solo and Vs Codex boards are casual, without anti-cheat verification.

## Vs Codex

Choose Vs Codex and confirm access for the match. The Mac app checks the local Codex CLI ChatGPT login. If unavailable, install the CLI and sign in with `codex login`. Each wave requests a strategy from Codex using numeric match data and a fixed set of possible responses. Codex chooses the swarm composition, nest and target. The simulation handles individual creatures. The HUD displays the planning status. A missed or failed response uses the normal AI for that wave. The CLI uses the player's Codex allowance. No credentials are sent to Riff.

The Voices slider controls locally synthesized macOS unit announcements. Training Marines triggers the layered battle cry and Worker Bots announce when online.

## Opponent sign-in

Choose **Vs Codex / Gemini** on the desktop home screen. Each account card checks its own local session. Use **Sign in with ChatGPT** for Codex CLI or **Sign in with Google** for Antigravity CLI (agy). Continue in the browser, then use Refresh accounts if necessary. These sessions are shared with the respective local tools. Riff does not collect provider credentials. Play requires a separate confirmation for each match.

For two players on this Mac, use `npm start` and `npm run dev` in separate terminals and sign in to different Riff accounts. Create a room in one window, join with the code in the other, then start the match from the host window.

## MarsX 1v1

Run `npm run duel` on macOS to watch Atlas and Vega in two windows.
This uses a temporary server on port 4178 and disposable accounts. Click
inside either window to take control of that player. Close both to stop.

For a regular match, connect both apps to the same Riff server with different
accounts. In Multiplayer, create a duel, join with the room code on the
second Mac, then start from the host. The host chooses from thirteen 96×96 maps or leaves the selection random. The server picks
two random landing sites at least 65 tiles apart. Destroy the rival HQ
to win. Demo results stay off the regular scoreboard.

## Public release

Use a dedicated host with Docker Compose, public ports 80 and 443 and a DNS
record for the Riff hostname. On the build Mac, run
`bash release.sh riff.example.com` with the actual hostname. It embeds the
HTTPS address in the Mac client and packages the installer, website and
server in `dist/riff-release.tar`. Local accounts and secrets are excluded.
The current build is ad hoc signed. Obtain Developer ID signing and
notarization before general distribution.

Copy the archive to the host, extract it in a dedicated directory with
`tar -xf riff-release.tar`, then run
`docker compose --env-file dist/production.env up -d --build --wait`.
Caddy handles HTTPS. Keep the single Riff instance and back up its accounts
volume. Replacing the server ends live matches. Check /web/games over HTTPS,
verify the public /download endpoint returns the launcher DMG, then register
and sign in with the same credentials in the Mac app.
