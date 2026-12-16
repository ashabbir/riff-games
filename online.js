// The server owns the co-op clock and simulation. Camera and selection stay local.
let coop=null, rival=null;
function sendOrder(action,p,t){
  if(!coop?.active)return;
  if(coop.orders.length>=24)return say("Waiting for the server");
  coop.orders.push({action,ids:selection.map(u=>u.id),x:p?.x,y:p?.y,target:t?.id});
  ghost=null;
  soundtrack.play("order");
}
function issue(k,p){
  if(!k)return;
  if(!coop?.active)return buy(k,p);
  if(p||k==="Tech"||specs[k]?.[2])return sendOrder(k,p);
  buy(k);
}
function leaveRoom(){
  const old=coop;
  coop=null;
  if(!old)return;
  clearTimeout(old.timer);
  api("room",{action:"leave",code:old.code}).catch(()=>{});
}
function multiplayer(){
  if(!lobby.user)return auth(false,multiplayer);
  if(!window.engineReady)return modal("<h2>Graphics unavailable</h2>");
  modal(`<h2>Multiplayer</h2><p>1v1 · Destroy the rival HQ on one of ${arenaNames.length} 96 × 96 maps. At 15 minutes, highest HQ health including shields wins. Kills break ties.</p>
    <label>Duel map<select id="duelMap"><option value="">Random</option></select></label>
    <button id="duelRoom" class="primary">Create 1v1 duel</button>
    <label>Co-op mission<select id="coopMission"></select></label>
    <button id="createRoom">Create co-op · 2–4 players</button>
    <form><input aria-label="Room code" placeholder="8-character room code" required maxlength="8" minlength="8"><button>Join room</button></form>`);
  arenaNames.forEach((name,i)=>$("#duelMap").add(new Option(name,i)))
  title.levels.forEach((l,i)=>$("#coopMission").add(new Option(l.name,i,false,l.seed===level.seed)))
  async function enter(action,code,mode){
    const form=$("form");
    if(form.dataset.pending)return;
    form.dataset.pending="yes";
    try{
      const map=$("#duelMap").value
      const data=await api("room",{action,code,mode,mission:Number($("#coopMission").value),map:mode==="duel"&&map!==""?Number(map):undefined});
      if(!form.isConnected||!panel.open){api("room",{action:"leave",code:data.code}).catch(()=>{});return}
      const r=coop={duel:data.duel,code:data.code,seq:data.seq,active:false,orders:[],members:[],previous:level};
      modal(`<h2>${r.duel?"1v1 duel":"Co-op room"}</h2><p>Send this code to players on this Riff server</p>
       <strong id="roomCode"></strong><div id="roster"></div>
       <button id="begin" class="primary">Start match</button><button id="leave">Leave room</button>`);
      $("#roomCode").textContent=r.code+(r.duel?"":" · "+data.level.name);
      $("#begin").onclick=()=>{r.start=true;$("#begin").disabled=true};
      $("#leave").onclick=()=>{leaveRoom();closePanel()};
      sync(r);
    }catch(e){error(e);delete form.dataset.pending}
  }
  $("#duelRoom").onclick=()=>enter("create",null,"duel");
  $("#createRoom").onclick=()=>enter("create");
  $("form").onsubmit=e=>{e.preventDefault();enter("join",$("input").value.trim().toUpperCase())};
}
async function sync(r){
  if(coop!==r)return;
  if(!r.active&&!panel.open){leaveRoom();return}
  const action=r.start?"start":"sync";
  r.start=false;
  const orders=r.orders.slice(0,12);
  try{
    const data=await api("room",{action,code:r.code,seq:r.seq+1,orders});
    if(coop!==r)return;
    if(data.seq>r.seq){r.orders.splice(0,orders.length);r.seq=data.seq}
    r.failures=0;r.members=data.members;
    if(data.result){kills=data.result.kills;finish(data.result.win,data.result.points,data.result);return}
    if(data.state){
      const initial=!r.active;
      if(!r.active){
        r.active=true;level=data.level;play();
      }
      receiveState(data.state);
      if(initial&&r.duel){cam={x:hq.x,y:hq.y};selection=[hq];}
    }else{
      if(!panel.open){leaveRoom();return}
      $("#roster").textContent=data.members.join(" · ")+" ("+data.members.length+(r.duel?"/2)":"/4)");
      $("#begin").disabled=data.host!==lobby.user||data.members.length<2;
      $("#begin").textContent=data.host!==lobby.user?"Waiting for host":data.members.length<2?"Waiting for another player":"Start match";
    }
  }catch(e){
    if(coop!==r)return;
    if(action==="start"){error(e)}
    else if((r.failures=(r.failures||0)+1)>=5){
      leaveRoom();level=r.previous;menu();modal("<h2>Room disconnected</h2><p>Rejoin using your code if the room is still active.</p>");error(e);return;
    }else if(r.active)say("Reconnecting to Riff…");
  }
  if(coop===r)r.timer=setTimeout(()=>sync(r),r.failures?750:r.active?85:650);
}
function opponentAccounts(){
  modal(`<h2>Vs Codex / Gemini</h2>
    <p>Connect an account on this Mac. Your browser handles sign-in. Riff never receives your provider password or tokens.</p>
    <div id="providers"></div>
    <p>Playing uses your selected account’s allowance. You’ll confirm before the match starts.</p>
    <button id="refreshAccounts">Refresh accounts</button>`);
  const root=$("#providers");
  for(const [id,name,service] of [["codex","Codex","ChatGPT"],["gemini","Gemini","Google"]]){
    const box=document.createElement("div");
    box.className="provider";
    box.dataset.provider=id;
    box.innerHTML=`<div class="row"><b>${name}</b><span>Checking…</span></div>
      <div class="row"><button class="login" disabled>Sign in with ${service}</button>
      <button class="primary fight" disabled>Play vs ${name}</button></div>`;
    root.append(box);
    const label=box.querySelector("span"), login=box.querySelector(".login"), fight=box.querySelector(".fight");
    function show(state){
      const ready=state==="ready";
      label.textContent=({ready:"Signed in · "+service,login:"Sign in required",missing:id==="codex"?"Install Codex CLI":"Install Antigravity CLI",failed:"Could not verify sign-in",busy:"Sign-in in progress"})[state]||"Try again";
      label.className=ready?"connected":"";
      login.disabled=state==="missing";
      login.textContent=ready?"Sign in again":"Sign in with "+service;
      fight.disabled=!ready;
    }
    const refresh=()=>window.opponent.status(id).then(show).catch(()=>show("failed"));
    login.onclick=async()=>{
      login.disabled=fight.disabled=true;
      label.textContent="Complete sign-in in your browser…";
      try{
        const state=await window.opponent.login(id);
        if(state==="cancelled")await refresh();
        else show(state);
      }catch{show("failed")}
    };
    fight.onclick=()=>startRival(id,name);
    refresh();
  }
  $("#refreshAccounts").onclick=opponentAccounts;
}
async function startRival(id,name){
  if(!lobby.user)return auth(false,()=>startRival(id,name));
  if(!window.engineReady)return modal("<h2>Graphics unavailable</h2>");
  opponentAccounts();
  const dialogRoot=$("#providers");
  try{
    const status=await window.opponent.start(id);
    if(status==="cancelled")return;
    if(status!=="ready")throw Error("Sign in to "+name+" to play.");
    if(!dialogRoot.isConnected||!panel.open){window.opponent.stop();return}
    rival={requested:0,id,name};
    play();
  }catch(e){error(e)}
}
function directWave(){
  if(!rival || rival.requested>wave || nextWave>=level.minutes*60)return;
  const current=rival,number=++current.requested;
  const stats={wave:number,HQ:Math.ceil(hq.hp),coreHP:Math.ceil(core.hp),northHP:0,southHP:0};
  for(const k of ["Bot","Marine","Tower","Cannon","Solar","Camp","Forge","Mech","Rover","Drone"])
    stats[k]=units.filter(u=>u.k===k).length;
  for(const u of units.filter(u=>u.k==="Nest"))stats[u.x<22?"northHP":"southHP"]=Math.ceil(u.hp);
  current.status=current.name+" planning";
  window.opponent.plan(stats).catch(()=>null).then(result=>{
    if(current!==rival||wave>=number)return;
    current.status=current.name+(result?" ready":" unavailable · AI wave");
    nextPlan=result?{...result,provider:current.name}:null;
  });
}
