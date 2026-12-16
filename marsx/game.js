const intro =
  "Build a colony on Mars. Harvest scarce resources and hold the line against the swarm beneath the surface.";
const controls =
  "Double-click selects all of a type · T Attack a swarm · Y Guard an area · Z Cannon · X Laser Turret · Click a clear tile to deploy. First two defenses free. WASD or edge pan · Space centers HQ · Click or drag to select · Ctrl + number saves a group, number recalls it · Right-click to move, mine, repair or attack. Place multiple structures to queue them per worker. Right-click with a production building selected to set its rally point. Select buildings to train. Harvest blue ore and green gas. Follow the mission objective above the map. Esc pauses.";
// name, HP, speed, range, damage, ore, gas
const specs = {
  HQ: ["Starship HQ", 1400, 0, 0, 0],
  Bot: ["Worker Bot", 65, 2, 0, 0, 40, 0],
  Solar: ["Solar Array", 240, 0, 0, 0, 60, 0],
  Camp: ["Cyber-Barracks", 420, 0, 0, 0, 110, 0],
  Forge: ["Mech Foundry", 550, 0, 0, 0, 180, 60],
  Cannon: ["Pulse Cannon", 370, 0, 5, 39, 140, 25],
  Tower: ["Laser Turret", 320, 0, 6, 21, 100, 15],
  Marine: ["Colony Marine", 95, 2.3, 4, 10, 45, 0],
  Rover: ["Cyber-Rover", 220, 3, 5, 23, 115, 40],
  Mech: ["Star-Mech", 520, 1.5, 4, 38, 160, 70],
  Drone: ["Flame-Drone", 80, 3, 3, 17, 65, 20],
  Tech: ["Overcharge", 0, 0, 0, 0, 120, 80],
  Core: ["Brood Core", 2200, 0, 6, 36],
  Nest: ["Hive Nest", 410, 0, 3, 11],
  Bug: ["Skitterling", 52, 2.1, 1, 7],
  Spit: ["Acid Spitter", 88, 1.5, 4, 14],
  Tank: ["Goliath Beetle", 360, 1, 1.4, 35],
  Ore: ["Mars Ore", 1, 0, 0, 0],
  Gas: ["Plasma Gas", 1, 0, 0, 0],
};
let N = 44;
const
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  cell = (x, y) => Math.round(y) * N + Math.round(x),
  idx = (o) => cell(o.x, o.y);
const point = (i) => ({ x: i % N, y: Math.floor(i / N) }),
  inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
function seeded(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const defenses = ["Cannon", "Tower"];
let freeDefenses, running = false,
  units,
  hq,
  core,
  rocks,
  fog,
  visible,
  selection,
  groups,
  ore,
  gas,
  time,
  kills,
  wave,
  nextWave,
  tech,
  ghost,
  shots,
  notice,
  until,
  cam,
  drag,
  ping,
  shield;
let nextPlan=null;
let nextUnitId=1;
function spawn(k, x, y, enemy = false) {
  const [name, max, speed, range, damage] = specs[k];
  const u = {
    id:nextUnitId++,
    k,
    x,
    y,
    name,
    max,
    hp: max,
    kills: 0,
    rank: 0,
    buildQueue: [],
    speed,
    range,
    damage,
    enemy,
    resource: k === "Ore" || k === "Gas",
    cool: 0,
    path: [],
    progress: 1,
  };
  units.push(u);
  return u;
}
// Static campaign intel is shared by the mission picker and the simulation.
function missionLayout(l){
 const layouts={
  harvest:[[11,23],[38,20],[32,6],[33,37]],
  hold:[[10,21],[37,21],[35,7],[35,35]],
  hunt:[[23,23],[37,5],[5,12],[35,36]],
  tech:[[21,32],[23,5],[6,8],[37,10]],
  assault:[[34,32],[6,6],[6,33],[34,7]]
 }
 const [base,hive,north,south]=layouts[l.scenario]||[[22,22],[38,5],[6,7],[37,36]]
 const [x,y]=base
 const oreSites=l.scenario?[[x-4,y+1],[x-4,y+2],[x-3,y+3],[x+5,y-2],[21,9],[13,38]]:[[17,23],[17,24],[18,25],[26,20],[8,30],[29,9]]
 const gasSites=l.scenario?[[x+2,y+4],[x-5,y-3]]:[[24,26],[15,12]]
 const sites=[base,hive,north,south,...oreSites,...gasSites]
 const walls=new Set(),rand=seeded(l.seed)
 if(l.scenario){
  for(let j=1;j<43;j++)for(let i=1;i<43;i++){
   const dx=i-x,dy=j-y,r=dx*dx+dy*dy
   const ridge={
    harvest:r>=85&&r<=112&&Math.abs(dy)>2&&Math.abs(dx)>2,
    hold:(i===20||i===21||i===26)&&![10,21,32].some(g=>Math.abs(j-g)<=1),
    hunt:Math.abs(i-j)<2&&Math.abs(i-22)>6&&Math.abs(i-10)>2&&Math.abs(i-34)>2,
    tech:(j===16||j===24)&&Math.abs(i-(j===16?13:30))>3&&Math.abs(i-22)>1,
    assault:[17,28,42,53].includes(i+j)&&Math.abs(i-j)>3&&Math.abs(i-j)<23
   }[l.scenario]
   if(ridge&&sites.every(([a,b])=>Math.abs(a-i)+Math.abs(b-j)>2))walls.add(j*44+i)
  }
 }else{
  for(let i=0;i<40;i++){
   const a=Math.floor(rand()*42),b=Math.floor(rand()*42)
   if(sites.some(([u,v])=>Math.hypot(u-a,v-b)<4)||Math.hypot(a-x,b-y)<9)continue
   for(const d of [0,1,44,45])walls.add(b*44+a+d)
  }
 }
 return {base,hive,north,south,oreSites,gasSites,walls}
}
function objective(l){
 switch(l.scenario){
  case 'harvest':return 'Ore '+ore+'/900   ·   Gas '+gas+'/240'
  case 'hold':return 'Defend HQ until extraction'
  case 'hunt':return 'Hive nests cleared '+(2-nestsLeft)+'/2'
  case 'tech':return 'Overcharge '+(tech?'online':'offline')+'   ·   Mechs '+units.filter(u=>u.k==='Mech'&&!u.enemy).length+'/2'
  case 'assault':return 'Destroy the northwest core'
  default:return 'Survive or destroy the core'
 }
}
function missionResult(l){
 if(hq.hp<=0)return false
 const expired=time>=l.minutes*60
 switch(l.scenario){
  case 'harvest':if(ore>=900&&gas>=240)return true;break
  case 'hunt':if(nestsLeft===0)return true;break
  case 'tech':if(tech&&units.filter(u=>u.k==='Mech'&&!u.enemy).length>=2)return true;break
  case 'assault':if(core.hp<=0)return true;break
  case 'hold':return expired?true:null
  default:if(core.hp<=0)return true
   return expired?true:null
 }
 return expired?false:null
}
let nestsLeft=2
function start(l) {
  N=l.duel?96:44;
  globalThis.riffSound?.("land");
  globalThis.announceUnit?.("Bot");
  nestsLeft=2;
  nextPlan=null;
  nextUnitId=1;
  units = [];
  rocks = new Set();
  fog = new Set();
  shots = [];
  groups = {};
  freeDefenses = 2;
  ore = 260;
  gas = 30;
  time = kills = wave = 0;
  nextWave = l.wave;
  shield = 180;
  tech = ghost = drag = ping = null;
  if(l.duel){
    rocks=arenaTerrain(l.map);
    cam={x:48,y:48};hq=core=null;selection=[];
    running=true;
    reveal();terrain(l.seed);
    return;
  }
  const {base,hive,north,south,oreSites,gasSites,walls}=missionLayout(l)
  const [x,y]=base
  cam={x,y}
  hq=spawn("HQ",x,y)
  core=spawn("Core",...hive,true)
  spawn("Nest",...north,true)
  spawn("Nest",...south,true)
  for(let i=-2;i<2;i++)spawn("Bot",x+i,y+2)
  for(const p of oreSites)spawn("Ore",...p)
  for(const p of gasSites)spawn("Gas",...p)
  rocks=walls
  if(l.scenario==='harvest'){ore=150;gas=0;spawn("Bot",x+2,y+2)}
  if(l.scenario==='hold'){freeDefenses=3;shield=350;spawn("Camp",x-2,y-2)}
  if(l.scenario==='hunt'){spawn("Rover",x-1,y-1);spawn("Rover",x+1,y-1)}
  if(l.scenario==='tech'){gas=80;spawn("Solar",x-2,y-2)}
  if(l.scenario==='assault'){
   spawn("Camp",x-2,y-2);spawn("Solar",x+2,y-2)
   for(let j=-1;j<=1;j++)spawn("Marine",x+j,y-1)
   spawn("Mech",x-3,y)
  }
  selection = [hq];
  running = true;
  reveal();
  terrain(l.seed);
  say(freeDefenses+" free defenses  /  Z Cannon · X Laser Turret", 8);
}
function say(s, d = 3) {
  notice = s;
  until = time + d;
}
function supply() {
  return units.reduce((n, u) => n + (!u.enemy && u.speed ? 1 : 0), 0);
}
function cap() {
  return (
    10 + 8 * units.filter((u) => !u.enemy && u.k === "Solar" && u.progress === 1).length
  );
}
function reveal() {
  visible = new Set();
  for (const u of units)
    if (!u.enemy && !u.resource && u.progress === 1) {
      const r = u === hq ? 10 : 7;
      for (let x = Math.round(u.x) - r; x <= u.x + r; x++)
        for (let y = Math.round(u.y) - r; y <= u.y + r; y++)
          if (inside(x, y) && dist(u, { x, y }) <= r) {
            const i = cell(x, y);
            visible.add(i);
            fog.add(i);
          }
    }
}
function blocked() {
  return new Set([...rocks, ...units.filter((u) => !u.speed).map(idx)]);
}
// Breadth-first search on large four-neighbor maps avoids sorting a growing frontier.
function arenaRoute(u,to){
  const start=idx(u),goal=idx(to),walls=blocked();
  const prev=new Int32Array(N*N).fill(-1),open=new Int32Array(N*N);
  prev[start]=start;open[0]=start;
  let end=1;
  for(let head=0;head<end;head++){
    let i=open[head];
    if(i===goal || (walls.has(goal) && dist(point(i),to)<=1)){
      const result=[];
      while(i!==start){result.push(point(i));i=prev[i]}
      return result.reverse();
    }
    for(const j of [i-N,i+N,i-1,i+1]){
      if(j<0||j>=N*N||prev[j]!==-1||walls.has(j)||Math.abs(j%N-i%N)>1)continue;
      prev[j]=i;open[end++]=j;
    }
  }
  return [];
}
function route(u, to) {
  if(N>44)return arenaRoute(u,to);
  const stop = blocked(),
    goal = idx(to),
    start = idx(u),
    open = [start],
    prev = new Map(),
    cost = new Map([[start, 0]]);
  const h = (i) => dist(point(i), point(goal));
  const score = (i) => cost.get(i) + h(i);
  while (open.length) {
    open.sort((a, b) => score(b) - score(a));
    let i = open.pop();
    if (i === goal || (stop.has(goal) && h(i) <= 1)) {
      const path = [];
      while (i !== start) {
        path.push(point(i));
        i = prev.get(i);
      }
      return path.reverse();
    }
    for (const j of [i + 1, i - 1, i + N, i - N]) {
      if (j < 0 || j >= N * N || stop.has(j) || dist(point(i), point(j)) > 1)
        continue;
      const g = cost.get(i) + 1;
      if (g < (cost.get(j) ?? Infinity)) {
        prev.set(j, i);
        cost.set(j, g);
        open.push(j);
      }
    }
  }
  return [];
}
function order(u, target) {
  u.target = target;
  u.path = target ? route(u, target) : [];
  u.repath = time + 1;
}
function walk(u, d) {
  const p = u.path[0];
  if (!p) return;
  if (rocks.has(idx(p)) || units.some((v) => !v.speed && idx(v) === idx(p))) {
    order(u, u.target);
    return;
  }
  let step = Math.min(1, (u.speed * d) / (dist(u, p) || 0.001));
  u.x += (p.x - u.x) * step;
  u.y += (p.y - u.y) * step;
  if (step === 1) u.path.shift();
}
const guardRadius = 6;
function soldier(u) { return !u.enemy && u.speed > 0 && u.damage > 0; }
function producer(u) {
  return u && ["HQ","Camp","Forge"].includes(u.k);
}
function setRally(p) {
  const buildings = selection.filter(producer);
  if (!buildings.length) return;
  if (!inside(p.x,p.y) || blocked().has(idx(p)))
    return say("Choose open ground for the rally point");
  for (const b of buildings) b.rally = {...p};
  ghost=null;
  say("Rally point set · New units will head here");
}
function releaseReaction(u) {
  u.counter = null;
  u.escape = null;
  u.resume = null;
}
function retreat(u) {
  // Search walkable tiles outward, preferring distance from all nearby attackers.
  const walls=blocked(), visited=new Set([idx(u)]);
  const danger=units.filter(v=>v.enemy && v.hp>0 && dist(u,v)<10);
  const queue=[{i:idx(u),steps:0}];
  let best=-Infinity, goal;
  for (const {i,steps} of queue) {
    const p=point(i);
    const score=Math.min(...danger.map(v=>dist(p,v)-v.range))-.14*dist(p,hq);
    if(steps && score>best){ best=score; goal=p; }
    if(steps===6)continue;
    for(const j of [i-1,i+1,i-N,i+N]){
      if(j<0||j>=N*N||visited.has(j)||walls.has(j)||dist(p,point(j))>1)continue;
      visited.add(j);
      queue.push({i:j,steps:steps+1});
    }
  }
  order(u,goal);
}
function react(u,source) {
  if(u.enemy || !u.speed || u.hp<=0 || !source?.enemy)return;
  if(soldier(u)){
    if(source.hp<=0 || u.counter===source)return;
    if(!u.counter)u.resume=u.target;
    u.counter=source;
    order(u,source);
  } else {
    if(!u.escape)u.resume=u.target;
    const reroute=!u.escape || time>=u.repath;
    u.escape=time+3;
    if(reroute)retreat(u);
  }
}
function squadOrder(mode, point) {
  const fighters = selection.filter(soldier);
  if (!fighters.length) { ghost = null; return; }
  if (mode === "Attack" && (!point?.enemy || !visible.has(idx(point))))
    return say("Click a visible enemy to attack its group");
  if (mode === "Guard" && (!inside(point.x,point.y) || blocked().has(idx(point))))
    return say("Choose open ground to guard");
  const group = mode === "Attack" ? units.filter(v =>
    v.enemy && (v===point || (v.speed && (point.waveId ? v.waveId===point.waveId : dist(v,point)<=5)))) : null;
  for (const u of fighters) {
    releaseReaction(u);
    u.guard = mode === "Guard" ? point : null;
    u.pursuit = group;
    order(u, point);
  }
  ghost = null;
  globalThis.riffSound?.("order");
  say(mode==="Guard" ? "Guard perimeter set" : "Pursuing enemy group");
}
function tactics(u) {
  if(u.counter){
    if(u.counter.hp>0)return;
    order(u,u.resume?.hp<=0?null:u.resume);
    releaseReaction(u);
  }
  if (u.pursuit) {
    if (!u.target || u.target.hp<=0) {
      const next=u.pursuit.filter(v=>v.hp>0).sort((a,b)=>dist(u,a)-dist(u,b))[0];
      if (!next) u.pursuit=null;
      order(u,next);
    }
    return;
  }
  if (!u.guard) return;
  const anchor = u.guard;
  const inZone = v=>v?.enemy && v.hp>0 && visible.has(idx(v)) && dist(anchor,v)<=guardRadius;
  const intruder = inZone(u.target) ? u.target :
    units.filter(inZone).sort((a,b)=>dist(u,a)-dist(u,b))[0];
  const goal = intruder || anchor;
  if (u.target!==goal || (!u.path.length && time>u.repath && dist(u,goal)>1.2)) order(u,goal);
}
function credit(u) {
  if (!u || u.enemy || u.hp<=0) return;
  u.kills++;
  if (!soldier(u) || u.rank>=5) return;
  u.rank++;
  const health=Math.ceil(specs[u.k][1]*.08);
  u.max+=health;
  u.hp+=health;
  u.damage=Math.round(specs[u.k][4]*(1+u.rank*.12));
  if(selection.includes(u))say(u.name+" · Rank "+u.rank+" · Armor and damage up",2);
}
function commands() {
  const slots = production();
  if(producer(selection[0]))slots[4]="Rally";
  if(selection.some(soldier)){ slots[4]="Attack"; slots[5]="Guard"; }
  slots[6] = "Cannon";
  slots[7] = "Tower";
  return slots;
}
function production() {
  let u = selection[0];
  if (!u || u.progress < 1) return [];
  return (
    {
      Bot: ["Solar", "Camp", null, "Forge"],
      HQ: ["Bot"],
      Camp: ["Marine", "Drone"],
      Forge: tech ? ["Rover", "Mech"] : ["Rover", "Mech", "Tech"],
    }[u.k] || []
  );
}
function valid(p) {
  return (
    inside(p.x, p.y) &&
    visible.has(idx(p)) &&
    !blocked().has(idx(p)) &&
    units.every((u) => dist(u, p) >= 1)
  );
}
function buy(k, p) {
  if (!k || !commands().includes(k)) return;
  if(k==="Rally"){
    if(p)return setRally(p);
    ghost=k;
    return say("Click the rally point for new units");
  }
  if(k==="Attack"||k==="Guard"){
    if(p)return squadOrder(k,p);
    ghost=k;
    return say(k==="Attack"?"Click an enemy to pursue its group":"Click the center of the guard zone");
  }
  const [name, , speed, , , price, fuel] = specs[k];
  const defense = defenses.includes(k);
  const free = defense && freeDefenses > 0;
  const o = free ? 0 : price, g = free ? 0 : fuel;
  if (ore < o || gas < g) return say("Need " + o + " ore / " + g + " gas");
  if (speed && supply() >= cap()) return say("Build a Solar Array for supply");
  const u = selection[0];
  if (defense) {
    if (!p) {
      ghost = k;
      return say("Place " + name + " · right-click cancels");
    }
    if (!valid(p)) return say("Choose a clear, visible tile");
    const placed = spawn(k, p.x, p.y);
    if (free) freeDefenses--;
    ghost = null;
    ore -= o;
    gas -= g;
    globalThis.riffSound?.("build", placed);
    say(name + " online · " + freeDefenses + " free placements left");
    return;
  }
  if (k === "Tech") {
    tech = true;
    say("Overcharge online · +50% damage");
  } else if (speed) {
    const spot = [1, -1, N, -N]
      .map((i) => point(idx(u) + i))
      .find((q) => dist(q, u) <= 1 && valid(q));
    if (!spot) return say("Clear space beside building");
    const trained=spawn(k, spot.x, spot.y);
    globalThis.announceUnit?.(k);
    if(u.rally) order(trained,u.rally);
  } else {
    if (!p) {
      ghost = k;
      return say("Place " + name + " · right-click cancels");
    }
    if (!valid(p) || !route(u, p).length)
      return say("Choose a reachable clear tile");
    const v = spawn(k, p.x, p.y);
    v.progress = 0;
    v.hp = 1;
    ghost = null;
    selection
      .filter((a) => a.k === "Bot")
      .forEach((a) => {
        a.mine = null;
        a.buildQueue.push(v);
        if (a.buildQueue.length===1 && !a.escape)order(a,v);
      });
  }
  globalThis.riffSound?.(speed || k==="Tech" ? "ready" : "build",u);
  ore -= o;
  gas -= g;
}
function worker(u, d) {
  if(u.escape){
    if(time<u.escape){walk(u,d);return}
    if(units.some(v=>v.enemy && v.hp>0 && dist(u,v)<v.range+2)){
      u.escape=time+2;
      retreat(u);
      return;
    }
    order(u,u.resume);
    releaseReaction(u);
  }
  while(u.buildQueue.length){
    const site=u.buildQueue[0];
    if(site.hp<=0 || site.progress===1){
      u.buildQueue.shift();
      if(u.target===site)order(u,null);
      continue;
    }
    if(u.target!==site)order(u,site);
    break;
  }
  const t = u.target;
  if (!t) return;
  if (t.hp <= 0) {
    order(u, null);
    return;
  }
  if (dist(u, t) > 1.3) {
    if (!u.path.length && time > u.repath) order(u, t);
    walk(u, d);
    return;
  }
  if (t.resource) {
    u.mine = t;
    if ((u.work = (u.work || 0) + d) > 1.7) {
      u.work = 0;
      globalThis.riffSound?.("mine",u);
      u.cargo = t.k;
      order(u, hq);
    }
  } else if (t === hq && u.cargo) {
    if (u.cargo === "Gas") gas += 6;
    else ore += 9;
    globalThis.riffSound?.("drop",u);
    u.cargo = null;
    order(u, u.mine);
  } else if (t.max && !t.enemy) {
    if(t.progress<1 && t.progress+d/9>=1) globalThis.riffSound?.("ready",t);
    t.progress = Math.min(1, t.progress + d / 9);
    t.hp = Math.min(t.max, t.hp + (d * t.max) / 9);
    if (t.hp === t.max && t.progress === 1) order(u, null);
  } else if (!u.path.length) order(u, null);
  else walk(u, d);
}
function attack(u, t, d) {
  if(visible.has(idx(u)))globalThis.riffSound?.(u.enemy?"alien":u.k==="Cannon"?"pulse":"shot",u);
  u.cool = u.k === "Cannon" ? 2.2 : 0.88;
  if (defenses.includes(u.k)) u.aim = Math.atan2(t.x-u.x,t.y-u.y);
  shots.push({
    source:u,
    x: u.x,
    y: u.y,
    t,
    enemy: u.enemy,
    age: 0,
    duration: Math.max(0.08, dist(u, t) * 0.045),
    damage: u.damage * (!u.enemy && tech ? 1.5 : 1),
    pulse: u.k === "Cannon",
    splash: ["Rover", "Drone", "Cannon"].includes(u.k),
  });
}
function tick(d) {
  time += d;
  if (Math.floor(time * 5) !== Math.floor((time - d) * 5)) reveal();
  if (time >= nextWave && time < level.minutes * 60 && units.some(u=>u.enemy&&!u.speed&&u.hp>0)) {
    wave++;
    globalThis.riffSound?.("wave");
    nextWave += level.wave;
    const plan=nextPlan;
    nextPlan=null;
    const nests=units.filter(u=>u.enemy&&!u.speed&&u.hp>0);
    const n=(plan&&nests.find(u=>(u===core?"Core":u.x<22?"North":"South")===plan.nest))||nests[(wave-1)%nests.length];
    const goal=(plan&&units.find(v=>v.k===plan.target))||hq;
    ping = { ...n, until: time + 8 };
    say(plan?(plan.provider||"Codex")+" · "+plan.style+" → "+goal.name:"Swarm inbound  /  Wave " + wave, 6);
    const count=3+wave*2;
    const size=plan?.style==="rush"?count+2:plan?.style==="armored"?Math.ceil(count*.65):count;
    for (let i = 0; i < size; i++) {
      const u = spawn(
        plan?.style==="rush" ? "Bug" :
        plan?.style==="siege" ? (i%2?"Bug":"Spit") :
        plan?.style==="armored" ? (i%4?"Bug":"Tank") :
        wave >= 4 && i % 7 === 0
          ? "Tank"
          : wave >= 2 && i % 3 === 0
            ? "Spit"
            : "Bug",
        n.x + 1,
        n.y,
        true,
      );
      u.waveId=wave;
      order(u, goal);
    }
  }
  const walls = blocked();
  for(const u of units)updateUnit(u,d,walls);
  for (const s of shots)
    if ((s.age += d) >= s.duration) {
      for (const v of units)
        if (v.hp>0 && (v === s.t || (s.splash && v.enemy && dist(v, s.t) < 1.6))) {
          const absorbed = v === hq ? Math.min(shield, s.damage) : 0;
          shield -= absorbed;
          v.hp -= s.damage - absorbed;
          if(v.hp>0)react(v,s.source);
          if(v.hp<=0 && v.enemy)credit(s.source);
          if(v.hp<=0&&visible.has(idx(v)))globalThis.riffSound?.("boom",v);
        }
    }
  shots = shots.filter((s) => s.age < s.duration);
  kills += units.filter((u) => u.enemy && u.hp <= 0).length;
  units = units.filter((u) => u.hp > 0);
  selection = selection.filter((u) => u.hp > 0);
  nestsLeft=units.filter(u=>u.k==="Nest").length
  const result=missionResult(level)
  if(result!==null)
    finish(
      result,
      Math.floor(time) +
        kills * 50 +
        (result ? 1000 : 0) +
        (core.hp <= 0 ? 2000 : 0),
    );
}

function moveSelection(p,t) {
    if(producer(selection[0]))return setRally(p);
    selection
      .filter((u) => u.speed)
      .forEach((u, i) => {
        const target =
          t &&
          ((u.k === "Bot" && !t.enemy && !t.speed) || (u.damage && t.enemy))
            ? t
            : { x: boundCell(p.x + (i % 3)), y: boundCell(p.y + Math.floor(i / 3)) };
        releaseReaction(u);
        u.buildQueue=[];
        u.guard=u.pursuit=null;
        u.mine = null;
        order(u, target);
      });
}
function boundCell(n){return Math.max(0,Math.min(N-1,n))}

function updateUnit(u,d,walls){
    if (u.progress < 1 || u.resource || u.hp<=0) return;
    u.cool -= d;
    if (u.k === "Bot") worker(u, d);
    else if (u.damage) {
      if(soldier(u))tactics(u);
      let t = u.target;
      if (t?.hp <= 0) {
        order(u, null);
        t = null;
      }
      const targets = units.filter(
        (v) =>
          !v.resource &&
          v.enemy !== u.enemy &&
          v.hp > 0 &&
          (u.counter===v || !u.guard || dist(u.guard,v)<=guardRadius) &&
          (u.enemy || visible.has(idx(v))) &&
          dist(u, v) <= u.range + 0.25,
      );
      if (!targets.includes(t))
        t = u.pursuit || u.counter ? null : targets.sort((a, b) => dist(a, u) - dist(b, u))[0];
      if (t) {
        if (u.cool <= 0) attack(u, t, d);
      } else if (u.speed) {
        if (u.enemy && !u.path.length && time > u.repath) {
          order(u, hq);
          if (!u.path.length) {
            for (const building of units
              .filter((v) => !v.enemy && !v.speed && !v.resource)
              .sort((a, b) => dist(u, a) - dist(u, b))) {
              order(u, building);
              if (u.path.length) break;
            }
          }
        }
        if (!u.enemy && u.target?.speed && time > u.repath) order(u, u.target);
        walk(u, d);
      }
    }
    if (u.speed)
      for (const v of units) {
        if (v === u || !v.speed) continue;
        const r = dist(u, v);
        if (r > 0.73) continue;
        const x =
            u.x + (r ? (u.x - v.x) / r : 1) * d * (u.path.length ? 0.22 : 1.4),
          y =
            u.y + (r ? (u.y - v.y) / r : 0) * d * (u.path.length ? 0.22 : 1.4);
        if (inside(x, y) && !walls.has(cell(x, y))) Object.assign(u, { x, y });
      }
  }
