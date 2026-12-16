const $ = selector => document.querySelector(selector);
const form = $("form"), toggle = $("#switch"), message = $("output");
let signup = true, signedIn = false;

async function request(path, body) {
  const response = await fetch("/web/" + path, body ? {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
  } : {});
  const result = await response.json();
  if(response.status === 401 && path === "library") return null;
  if(!response.ok) throw Error(result.error);
  return result;
}
function access(join) {
  signup = join;
  signedIn = false;
  form.reset();
  message.textContent = $("#player").textContent = "";

  $("#library").hidden = false;
  $("#access").hidden = false;toggle.hidden=false;
  $("#headline").textContent = join ? "Join riff." : "Welcome back.";
  $("#changeAuth").textContent = join ? "Sign in" : "Create account";
  $("form button").textContent = join ? "Create account" : "Sign in";
  form.elements.password.autocomplete = join ? "new-password" : "current-password";
}
async function load(){
  const data = await request("library");
  if(!data){toggle.hidden=false;return}

  signedIn = true;
  form.reset();
  message.textContent = "";
  $("#access").hidden = true;
  $("#library").hidden = toggle.hidden = false;
  toggle.textContent = "Sign out";
  $("#player").textContent = data.user;
  $("code").textContent = location.origin.replace("http://localhost:", "http://127.0.0.1:");
  render(data.games);
}
function render(games){
  const list = $("#games");
  list.replaceChildren();
  if(!games.length) list.textContent = "No downloads available yet.";
  for(const game of games){
    const card = document.createElement("article");
    const heading = document.createElement("h2");
    heading.textContent = game.name;
    const genre = document.createElement("p");
    genre.textContent = game.genre;
    const gallery=document.createElement("div"),main=document.createElement("img")
    const shots=document.createElement("div"),caption=document.createElement("div")
    gallery.className="gallery"
    caption.className="caption"
    shots.className="shots"
    gallery.append(main)
    for(const image of game.images){
      const b=document.createElement("button"),thumb=document.createElement("img")
      thumb.src=image.url;thumb.alt=image.name
      b.append(thumb)
      b.onclick=()=>{
        main.src=image.url
        main.alt=game.name+" · "+image.name
        caption.textContent=image.name===game.name?game.genre:image.name
        for(const option of shots.children)option.setAttribute("aria-pressed",String(option===b))
      }
      shots.append(b)
    }
    shots.firstChild?.click()
    genre.textContent=game.missions+" missions"+(game.maps?" · "+game.maps+" duel maps":"")
    const row=document.createElement("div"),text=document.createElement("div")
    row.className="row"
    text.append(heading,genre)
    const scores=document.createElement("button");
    scores.textContent="Scoreboard";
    scores.onclick=()=>{
      $("dialog").showModal();
      $("dialog>button").onclick=()=>$("dialog").close();
      scoreboard($("#scores"),"",game);
    };
    row.append(text,scores);card.append(gallery,shots,caption,row);
    list.append(card);
  }
}
toggle.onclick = async () => {
  if(!signedIn) return access(false);
  try { await request("logout",{}); access(false);$("#dismiss").click(); render(await request("games")); }
  catch(e){message.textContent=e.message}
};
form.onsubmit = async event => {
  event.preventDefault();
  toggle.disabled = $("form button").disabled = true;
  try {
    await request(signup?"signup":"login",Object.fromEntries(new FormData(form)));
    await load();
  } catch(e){message.textContent=e.message}
  finally {toggle.disabled = $("form button").disabled = false;}
};
$("code").textContent=location.origin
$("#changeAuth").onclick=()=>access(!signup)
$("#dismiss").onclick=()=>{$("#access").hidden=true;toggle.textContent="Sign in"}
load().then(async()=>{if(!signedIn)render(await request("games"))}).catch(e=>{access(true);message.textContent=e.message});
