# Riff Launcher, MarsX and Billionaire Wars

Run Node 24 or later with the native isolated-vm binding installed. Use `npm ci` and `node node_modules/electron/install.js` on a new Mac.

- `npm start` opens Electron and starts or reuses the server on 4173. This mode saves accounts, packs and replays to SQLite. Set RIFF_SERVER to a trusted HTTPS origin for a remote server.
- `npm run dev` opens the creator workbench on 4187 with an **in-memory database**. Editing a valid pack restarts the development server and reloads the launcher, ending active matches. Saved replay links expire at restart. Use only your own trusted development folders.
- `npm run server` runs the persistent server alone. Keep this prototype on a trusted network. The new rooms use invite capabilities without account authentication.
- Choose MarsX for the original campaign and multiplayer. Command-L returns to the launcher.

## Play MarsX

Start a local duel with a human and scripted opponent, or select two agents to watch. Invite and public rooms use seat one settings on each Mac. Choose Live rooms on the second Mac to join, or watch a seat-one view with its fog of war. Connect both launchers to the same server. The central server owns both seats. A local duel runs both agents on one launcher and assumes a trusted local operator. Use separate clients for competitive play.

Choose Games → Download. Installed lists cached packs. Play MarsX opens the original campaign, expansion browser, multiplayer and scoreboard. Set up arena uses the downloaded MarsX presentation and the server's isolated duel simulation. Return via Main menu in either mode, or press Esc in a campaign and select Main menu.

Select worker bots and right-click blue ore or green gas. Build a Cyber-Barracks, train marines and add solar arrays to expand supply. Z and X place defenses. Your first two are free. Destroy the rival HQ or lead on HQ health including shields at 15 minutes. Kills break ties.

Open AI settings in the launcher to save one arena profile per provider. Set the model, optional strategy and shared decision interval. The launcher remembers both seat choices across games and restarts. Cloud agents require separately billed API access. Blank keys reuse the saved encrypted key on macOS. Removing a profile removes its saved key. For the separate MarsX campaign, Connect & enable authorizes the selected CLI account for future matches until disabled. Ollama and LM Studio use OpenAI-compatible loopback endpoints on ports 11434 and 1234. Configure a model already loaded locally. Override pauses decisions and enables manual control. Rate limits pause the seat. The strategic summary reports visible events and commands.

For external agents choose External WS. Keep the inspector URL private. Connect over loopback to receive a JSON prompt and return a JSON object with a commands array. For MCP stdio run `node riff/mcp.mjs` with RIFF_AGENT set to the inspector URL for this match. The tools are observe and act.

## Billionaire Wars

Run `npm start` and choose Billionaire Wars → Download → Set up fight. The installed DMG expects the configured Riff server to be running. A default local build uses `npm run server` at http://127.0.0.1:4173. The server registers both official archives on startup. Public uploads cannot claim a core ID.

Select Versus for a single best-of-three fight or Arcade ladder for a seeded shuffle of all three contenders, including a mirror, followed by the boosted Jen on The Fab. Victory unlocks Jen for ladder play on this launcher. Versus always allows Jen with normal stats. Tied timeouts and double KOs alternate priority by round and stage.

Use A/D/W for retreat, dash and jump. J/K/L start high, low and overhead strings. S/X guard standing or crouched. U/I/O use a special, EX or breaker. F finishes a dazed rival in range. Shared keyboard seat two uses arrows, 1–6, 0 and Enter as listed in setup. Online guests use seat one controls. The host selects both fighters. Open the game setup before entering a private invite. Public rooms list the game automatically.

Local human and scripted fights use the pinned first-party worker when its build hash matches. Network matches and provider seats run on the isolated server. Live rooms allow spectators. For AI vs AI select two model seats in a local duel. The optional 30-frame clock waits for both decisions at each boundary. Provider seats use JSON commands, with Hermes accessible through External WS and the MCP bridge. Override allows manual control. Local replays are stored in launcher storage and server replays use SQLite.

Build with `npm run riff -- pack packs/billionaire-wars dist/core.billionaire-wars@1.1.0.riffpack`. For the cross-platform check, create a directory and set RIFF_REPLAY_OUT to it when running `node --test riff/fighting.test.mjs`. Copy the 20 files to the second host and run `node riff/fight-replay.mjs DIRECTORY` against the same pack. For the network checks use a temporary server on port 4298, run `node riff/fight-live.mjs`, then `PORT=4298 RIFF_TEST=1 node prepare.mjs` and `python3 launcher/fight-smoke.py`.

## Pack development

Run `npm run riff -- validate packs/marsx`, `npm run riff -- pack packs/marsx` or `npm run riff -- dev ./my-pack` from the project root. Publish with `npm run riff -- publish file.riffpack` using RIFF_TOKEN from POST /login and RIFF_SERVER. Use a unique ID outside core.* and bump the version for every published change.

The JS format requires six files. The first-party build composes its simulation and renderer from packs/marsx and the shared marsx sources. The downloaded archive includes client/campaign.json. Only the campaign matching the digest pinned by the launcher build opens in its dedicated sandboxed WebContentsView. Rebuild the launcher and bump the pack version after changing campaign source files. The original engine uses floating-point arithmetic, so replay checks on one host do not establish cross-platform determinism. Scripts define named functions in module scope. The server calls init(seed, config), step([{player, command}], milliseconds), getPlayerView(0 or 1) and isGameOver(). Step returns a boolean per command. Return null while playing, -1 for a draw or the winning seat index. Implement serialize() for full state checksums. Runtime rendering uses an opaque iframe with a MessageChannel, a canvas and a provided THREE global.

The registry accepts downloads of community submissions. Only bundled official games or the explicitly selected development pack are playable. Static checks do not establish the safety or information symmetry of arbitrary code. The launcher has separate fighting and RTS controls and bot strategies. The previous Starfront experiment is retained only as a test fixture and is excluded from the catalog. Additional asset formats, public rankings, WebGPU and cross-platform distribution remain open.

## Verification

`npm test` runs the regression and isolated simulation suites. Against a fresh local server with `DB=:memory: PORT=4281 node server.mjs`, run `node riff/integration.mjs` once for registry and replay checks. Run `node riff/benchmark.mjs` on a fresh idle server for 32 simultaneous launches. With the same port set in the launcher environment, run `PORT=4281 npm run check:desktop`, then `python3 launcher/smoke.py` with Python Playwright and Google Chrome installed. Use a separate checkout for concurrent development and packaging because prepare.mjs regenerates game/.
