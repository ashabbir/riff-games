import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

// Each room gets its own copy of the trusted, bundled MarsX simulation.
// Only validated data commands cross the network.
const arenas=readFileSync("marsx/arenas.js","utf8");
const {arenaNames,landingZones}=new Script(arenas+";({arenaNames,landingZones})").runInNewContext();
export function randomDuel(map=randomInt(arenaNames.length)){
  const a=landingZones[randomInt(landingZones.length)];
  const far=landingZones.filter(b=>Math.hypot(a.x-b.x,a.y-b.y)>=65);
  return {level:{name:arenaNames[map],map,duel:true,seed:7219+map*353,minutes:15,wave:9999},starts:[a,far[randomInt(far.length)]]};
}
const simulation = new Script(arenas+readFileSync("marsx/game.js","utf8")+readFileSync("marsx/duel.js","utf8")+ `
start(level);

`+readFileSync("marsx/orders.js","utf8")+`
level.duel ? duelGame(starts) : ({command,snapshot,tick,scoreKills:()=>kills})
`,{filename:"marsx/server-simulation.js"});

const fail=(ok,message)=>{if(!ok)throw Object.assign(new Error(message),{status:400})};
export function createRooms(saveScore,clock=Date.now,chooseArena=randomDuel) {
  const rooms=new Map();
  function update(r,now){
    for(const [name,seen] of r.members){
      if(now-seen>45000)r.members.delete(name);
    }
    if(!r.members.size || (r.finished && now-r.finished>60000)){
      rooms.delete(r.code);
      return;
    }
    if(!r.members.has(r.host))r.host=r.members.keys().next().value;
    if(!r.game||r.result)return;
    if(r.level.duel && r.members.size===1)r.result={winner:r.players.indexOf(r.host),forfeit:true};
    const steps=Math.min(10,Math.floor((now-r.last)/50));
    for(let i=0;i<steps&&!r.result;i++){
      r.game.tick(.05);
      r.last+=50;
    }
    if(steps)r.snapshot=null;
    if(r.result){
      r.finished=now;
      if(r.level.duel){
        if(r.result.winner>=0)saveScore(r.title,r.players[r.result.winner],1,"duel");
        return;
      }
      r.result.kills=r.game.scoreKills();
      saveScore(r.title,[...r.players].sort().join(" + "),r.result.points);
    }
  }
  function sweep(){
    const now=clock();
    for(const r of rooms.values())update(r,now);
  }
  function request(title,user,b){
    const now=clock();
    const {action}=b;
    let room=rooms.get(b.code);
    if(action==="create"){
      sweep();
      fail(rooms.size<64,"Riff is full. Try again later.");
      fail(![...rooms.values()].some(r=>r.members.has(user)&&!r.result),"Leave your current room first.");
      let code;
      do{code=randomBytes(4).toString("hex").toUpperCase()}while(rooms.has(code));
      const mission=b.mission??0
      fail(Number.isInteger(mission)&&mission>=0&&mission<title.levels.length,"Unknown mission")
      fail(b.map===undefined||(Number.isInteger(b.map)&&b.map>=0&&b.map<arenaNames.length),"Unknown map")
      room={duel:b.mode==="duel",map:b.map,code,host:user,title:title.id,level:title.levels[mission],members:new Map([[user,now]]),seq:new Map()};
      rooms.set(code,room);
    }
    fail(room&&room.title===title.id,"Room unavailable");
    update(room,now);
    fail(rooms.has(room.code),"Room expired");
    if(action==="join"&&!room.members.has(user)){
      fail(!room.game||room.players.includes(user),"Match already started");
      fail(room.members.size<(room.duel?2:4),"Room full");
      fail(![...rooms.values()].some(r=>r.members.has(user)&&!r.result),"Leave your current room first.");
      room.members.set(user,now);
    }
    fail(room.members.has(user),"Join the room first");
    room.members.set(user,now);
    if(action==="leave"){
      room.members.delete(user);
      update(room,now);
      return {left:true};
    }
    if(action==="start"){
      fail(room.host===user&&!room.game,"Only the host can start a waiting room");
      fail(room.members.size>=2,"Another player must join first");
      room.players=[...room.members.keys()];
      const arena=room.duel?chooseArena(room.map):null;
      if(arena)room.level=arena.level;
      room.game=simulation.runInNewContext({level:room.level,starts:arena?.starts,terrain(){},
        endDuel(winner){room.result={winner}},
        finish(win,points){room.result={win,points}}});
      room.last=now;
    }
    if(action==="sync"&&room.game&&!room.result&&b.orders?.length){
      fail(Array.isArray(b.orders)&&b.orders.length<=12,"Too many commands");
      if(b.seq===(room.seq.get(user)||0)+1){
        for(const command of b.orders)room.game.command(command,room.players.indexOf(user));
        room.seq.set(user,b.seq);
        room.snapshot=null;
      }
    }
    const seat=room.players?.indexOf(user)??0;
    let result=room.result;
    if(result&&room.duel){
      const win=result.winner===seat;
      result={win,draw:result.winner<0,forfeit:!!result.forfeit,kills:room.game.scoreKills(seat),points:win?1:0};
    }
    return {code:room.code,duel:room.duel,host:room.host,members:[...room.members.keys()],level:room.level,
      seq:room.seq.get(user)||0,result,
      state:room.game&&!result?(room.duel?room.game.snapshot(seat):(room.snapshot??=room.game.snapshot())):null};
  }
  return {request,sweep};
}
