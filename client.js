const $ = (s) => document.querySelector(s),
  { title, titles } = config;
let origin = localStorage.getItem("riff-server") || config.origin;
let key = "riff:" + origin;
let token = localStorage.getItem(key) || "",
  lobby = {},
  levels = title.levels,
  level = levels[0],
  paused = false;
const panel = $("#panel"),
  home = $("main");
async function api(path, data, endpoint = origin, session = token) {
  const response = await fetch(endpoint + "/" + path + "?title=" + title.id, {
    headers: { authorization: session, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    method: data ? "POST" : "GET",
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
function error(e) {
  $("output").textContent = e.message;
}
function modal(html) {
  $("#content").innerHTML = html;
  $("output").textContent = "";
  if (!panel.open) panel.showModal();
}
function closePanel() {
  if(coop&&!coop.active)leaveRoom();
  panel.close();
  paused = false;
}
$("#close").onclick = closePanel;
panel.oncancel = () => {paused=false;if(coop&&!coop.active)leaveRoom()};
function link(path) {
  return origin + "/" + path + "?title=" + title.id;
}
document.title = "riff: " + title.name;
$("#title").textContent = title.name;
$("#tags").textContent = title.genre + "  /  Solo + Co-op + 1v1  /  10–15 min";
$("#intro").textContent = intro;
$("#server").onclick = () => {
  modal(`<h2>Riff server</h2><p>Connect to a trusted Riff server. Accounts are separate on each server.</p><form><input type="url" required aria-label="Server URL"><button>Connect</button></form>`);
  const input = $("input");
  input.value = origin;
  $("form").onsubmit = async event => {
    event.preventDefault();
    const button = $("form button");
    button.disabled = true;
    button.textContent = "Connecting…";
    $("output").textContent = "";
    try {
      const url = new URL(input.value);
      if (url.hostname === "localhost") url.hostname = "127.0.0.1";
      if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "127.0.0.1")) throw Error("Use an HTTPS server.");
      const nextKey = "riff:" + url.origin;
      const nextToken = localStorage.getItem(nextKey) || "";
      const result = await api("lobby", undefined, url.origin, nextToken);
      if (!panel.open || !button.isConnected) return;
      if (!Array.isArray(result.packs)) throw Error("This address is not a Riff server.");
      origin = url.origin;
      key = nextKey;
      token = nextToken;
      localStorage.setItem("riff-server", origin);
      applyLobby(result);
      selectMission(0);
      if (!lobby.user) auth(false);
      else modal("<h2>Connected</h2><p>Signed in as " + lobby.user + ". Close this window and select Play now.</p>");
    } catch(e) {
      error(e.name === "TimeoutError" || e instanceof TypeError
        ? Error("Could not reach Riff. Check the server address and try again.") : e);
    } finally {
      button.disabled = false;
      button.textContent = "Connect";
    }
  };
};
selectMission(0);
function applyLobby(result) {
    lobby = result;
    $("#status").textContent = "Online";
    $("#account").textContent = lobby.user || "Sign in ↗";
    levels = [
      ...title.levels,
      ...lobby.packs.flatMap((p) =>
        JSON.parse(p.levels).map((l) => ({
          ...l,
          source: p.name + " by " + p.handle,
        })),
      ),
    ];
}
async function refresh() {
  const endpoint = origin;
  try {
    const result = await api("lobby");
    if (endpoint === origin) applyLobby(result);
  } catch (e) {
    if (endpoint !== origin) return;
    $("#status").textContent = "Offline";
    throw e;
  }
}
function auth(signup, next) {
  modal(
    "<h2>" +
      (signup ? "Join riff" : "Sign in") +
      '</h2><form><input name="handle" placeholder="Player handle" required autocomplete="username"><input name="password" type="password" placeholder="Password · 8+ characters" minlength="8" required><button class="primary">' +
      (signup ? "Create account" : "Sign in") +
      '</button></form><button id="switch">' +
      (signup ? "Already a player? Sign in" : "Create account") +
      "</button>",
  );
  if (!signup) {
    const hint = document.createElement("p");
    hint.textContent = "Use your Riff website handle and password for " + origin;
    $("form").before(hint);
  }
  $("#switch").onclick = () => auth(!signup, next);
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      token = (
        await api(
          signup ? "signup" : "login",
          Object.fromEntries(new FormData(e.target)),
        )
      ).token;
      localStorage.setItem(key, token);
      await refresh();
      closePanel();
      next?.();
    } catch (e) {
      error(e);
    }
  };
}
$("#account").onclick = () => {
  if (!lobby.user) return auth(false);
  modal("<h2>" + lobby.user + '</h2><button id="out">Sign out</button>');
  $("#out").onclick = async () => {
    await api("logout", {});
    localStorage.removeItem(key);
    token = "";
    closePanel();
    await refresh();
  };
};
$("#games").onclick = () => modal("<h2>Installed games</h2><p>riff: "+title.name+" · "+title.genre+"</p>");
function editor() {
  modal(`<h2>Create mission</h2>
    <form>
      <input name="name" maxlength="40" required placeholder="Mission and pack name">
      <label>Terrain seed <input name="seed" type="number" min="1" max="999999" value="${1+Math.floor(Math.random()*999999)}" required></label>
      <label>Extraction in minutes (10–15) <input name="minutes" type="number" min="10" max="15" value="12" required></label>
      <label>Wave interval in seconds (60–120) <input name="wave" type="number" min="60" max="120" value="90" required></label>
      <button class="primary">Save private pack</button>
    </form><button id="back">Back to expansions</button>`);
  $("#back").onclick = expansions;
  $("form").onsubmit = async (event) => {
    event.preventDefault();
    const { name, seed, minutes, wave } = Object.fromEntries(new FormData(event.target));
    try {
      await api("pack", {
        title: title.id, name,
        levels: [{ name, seed: +seed, minutes: +minutes, wave: +wave }],
      });
      await expansions();
    } catch (e) {
      error(e);
    }
  };
}
async function expansions() {
  if (!lobby.user) return auth(false, expansions);
  try {
    await refresh();
    modal(
      '<h2>Expansions</h2><p>Create a mission or import a JSON pack. New packs are private until you publish them.</p><button class="primary" id="create">+ Create mission</button><a href="' +
        link("sample") +
        '">⇩ Level pack template</a><input type="file" accept=".json">' +
        lobby.packs
          .map(
            (p) =>
              '<div class="row">' +
              p.name +
              " · " +
              p.handle +
              (p.shared
                ? " · Public"
                : '<button data-id="' + p.id + '">Publish</button>') +
              "</div>",
          )
          .join("") +
        '<button id="choose">Select mission</button>',
    );
    $("#choose").onclick = missions;
    $("#create").onclick = editor;
    $("input").onchange = async (e) => {
      try {
        let file = e.target.files[0];
        if (file.size > 16384) throw Error("16 KB maximum");
        await api("pack", JSON.parse(await file.text()));
        await expansions();
      } catch (e) {
        error(e);
      }
    };
    document.querySelectorAll("[data-id]").forEach(
      (el) =>
        (el.onclick = async () => {
          try {
            await api("publish", { id: +el.dataset.id });
            await expansions();
          } catch (e) {
            error(e);
          }
        }),
    );
  } catch (e) {
    error(e);
  }
}
$("#packs").onclick = expansions;
function missionPreview(canvas,l){
 const ctx=canvas.getContext("2d")
 const map=missionLayout(l)
 ctx.fillStyle=({tech:'#34566f',harvest:'#805527',hunt:'#514265',assault:'#782619'})[l.scenario]||'#64372b'
 ctx.fillRect(0,0,132,132)
 ctx.fillStyle='#16131f'
 for(const i of map.walls)ctx.fillRect(i%44*3,Math.floor(i/44)*3,3,3)
 function mark([x,y],color,r=3){
  ctx.beginPath();ctx.arc(x*3+1,y*3+1,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
 }
 map.oreSites.forEach(p=>mark(p,'#72dfff',2))
 map.gasSites.forEach(p=>mark(p,'#b9fb83',2))
 mark(map.base,'#fff',5)
 mark(map.hive,'#ff5761',5)
 mark(map.north,'#ff9094');mark(map.south,'#ff9094')
}
function selectMission(i){
 level=levels[i]
 $("#mission").textContent=level.name
 $("#intro").textContent=level.brief||intro
 $("#tags").textContent=(level.type||title.genre)+"  /  "+level.minutes+" min  /  Waves every "+level.wave+"s"
 $("footer label").textContent="MISSION "+String(i+1).padStart(2,"0")
}
async function missions() {
 await refresh().catch(()=>{})
 modal('<h2>Choose a mission</h2><p>White marks your HQ. Red marks the hive and nests.</p><div id="missions"></div>')
 levels.forEach((l,i)=>{
  const b=document.createElement("button")
  b.dataset.level=i
  b.setAttribute("aria-pressed",String(level.seed===l.seed&&level.name===l.name))
  const preview=document.createElement("canvas")
  preview.width=preview.height=132
  missionPreview(preview,l)
  const copy=document.createElement("div")
  const label=document.createElement("label"),name=document.createElement("h3"),brief=document.createElement("p")
  label.textContent=(l.type||l.source||"Survival")+" · "+l.minutes+" min"
  name.textContent=l.name
  brief.textContent=l.brief||"Hold for extraction or destroy the core."
  copy.append(label,name,brief);b.append(preview,copy)
  b.onclick=()=>{selectMission(i);closePanel()}
  $("#missions").append(b)
 })
}
$("#levels").onclick = missions;
$("#rank").onclick=()=>{
  modal('<div id="scores"></div>');
  scoreboard($("#scores"),origin,title);
};
$("#multi").onclick=multiplayer;
$("#versus").onclick=opponentAccounts;
$("#audio").onclick = () => {
  modal("<h2>Audio</h2>");
  soundtrack.controls();
};
$("#help").onclick = () => modal("<h2>Controls</h2><p>" + controls + "</p>");
function play() {
  if (!window.engineReady) return modal("<h2>Graphics unavailable</h2><p>Check WebGL 2 support on this Mac.</p>");
  if (!lobby.user) return auth(false, play);
  closePanel();
  home.style.display = "none";
  start(level);
}
$("#play").onclick = play;
function returnToLauncher(){
  if(coop)leaveRoom();
  if(rival)window.opponent.stop();
  window.riff.home();
}
$("#mainMenu").onclick=returnToLauncher;
function menu() {
  if(coop){level=coop.previous;leaveRoom()}
  if(rival)window.opponent.stop();
  rival=null;
  running = false;
  closePanel();
  home.style.display = "";
  cover();
  refresh().catch(() => {});
}
function pause() {
  paused = true;
  modal(
    (coop?"<h2>"+(coop.duel?"Duel":"Co-op")+" · Match continues</h2><p>Room "+coop.code+" · "+coop.members.join(", ")+"</p><p>":"<h2>Paused</h2><p>") +
      (level.brief?level.brief+"<br><br>":"")+controls +
      '</p><button id="resume">Resume</button><button id="quit">End run & return</button><button id="launcherHome">Main menu</button>',
  );
  soundtrack.controls();
  $("#resume").onclick = closePanel;
  if(coop?.duel)$("#quit").textContent="Surrender duel";
  $("#quit").onclick = menu;
  $("#launcherHome").onclick=returnToLauncher;
}
function finish(win, points, result={}) {
  if(coop?.duel){
    const headline=result.draw?"Draw":win?"Victory":"Defeat";
    soundtrack.play(win?"win":"loss");
    const map=level.name;
    menu();
    modal("<h2>"+headline+"</h2><p>"+map+" · "+kills+" kills"+(result.forfeit?" · Opponent left":"")+"</p><button id='again'>New duel</button>");
    $("#again").onclick=multiplayer;
    return;
  }
  const mode=coop?"coop":rival?rival.id:"solo",played=level;
  soundtrack.play(win ? "win" : "loss");
  menu();
  modal(
    "<h2>" +
      (win ? "Colony secured" : "Colony lost") +
      "</h2><p>" +
      points +
      " points · " +
      kills +
      ' swarm defeated</p>' + (played.scenario&&!win?'<p>'+(hq.hp<=0?'HQ destroyed.':'Time expired. '+played.brief)+'</p>':'')+'<button id="again" class="primary">Play again</button><button id="share">Copy score</button>',
  );
  $("#again").onclick = mode==="coop"?multiplayer:mode==="solo"?play:opponentAccounts;
  if(mode==="coop")$("#again").textContent="New co-op room";
  $("#share").onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        "riff: " + title.name + " / " + played.name + " — " + points + " points",
      );
      $("#share").textContent = "Copied";
    } catch (e) {
      error(e);
    }
  };
  if(mode!=="coop")api("score", { points,mode }).catch(error);
}
menu();
