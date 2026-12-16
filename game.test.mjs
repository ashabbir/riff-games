import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const code = readFileSync("marsx/game.js", "utf8");
const level = JSON.parse(readFileSync("marsx/title.json")).levels[0];
function run(body) {
  vm.runInNewContext(
    code +
      `
let outcome
function finish(win){outcome=win;running=false}
function terrain(){}
function advance(n){for(let i=0;i<n*10&&running;i++) tick(.1)}
start(level)
const bots=units.filter(u=>u.k==='Bot')
` +
      body,
    { level, assert, console },
    { timeout: 20000 },
  );
}
test("idle colony loses", () =>
  run(`
advance(721)
assert.equal(outcome,false)
`));
test("economy, construction, defense and extraction", () =>
  run(`
order(bots[0],units.find(u=>u.k==='Gas'))
for(let b of bots.slice(1)) order(b,units.find(u=>u.k==='Ore'))
advance(40)
assert(ore>300&&gas>40)
selection=[bots[1]]
buy('Solar',{x:20,y:20})
advance(18)
assert.equal(cap(),18)
for(const [x,y] of [[20,21],[21,20],[24,23],[23,24],[22,20],[20,22],[24,22],[22,24]]){
 buy('Tower',{x,y})
 advance(20)
}
advance(720)
assert.equal(outcome,true)
`));
test("core destruction wins early", () =>
  run(`
spawn('Mech',37,5);spawn('Mech',38,6);spawn('Mech',39,5)
advance(30)
assert.equal(outcome,true)
`));
test("supply, costs, placement and upgrades", () =>
  run(`
buy('Bot')
assert.equal(ore,220)
selection=bots
buy('Tower',{x:22,y:22})
assert.equal(ore,220)
selection=[spawn('Forge',23,20)]
buy('Mech')
assert.equal(ore,220)
gas=200
buy('Tech')
assert(tech)
assert.equal(ore,100)
selection=[hq]
ore=1000
for(let i=0;i<5;i++){
  buy('Bot')
  const u=units.at(-1)
  u.y=15
}
assert.equal(supply(),10)
buy('Bot')
assert.equal(supply(),10)
assert.equal(ore,800)
`));
test("every mission offers two immediate defenses with no worker selected",()=>run(`
for(const seed of [152,324,1809]){
 start({...level,seed})
 selection=[]
 assert.equal(commands()[6],"Cannon")
 assert.equal(commands()[7],"Tower")
 buy("Cannon")
 buy("Cannon",hq)
 assert.equal(freeDefenses,2)
 buy("Cannon",{x:20,y:22})
 buy("Tower",{x:24,y:22})
 assert.equal(freeDefenses,0)
 assert.equal(ore,260)
 assert.equal(gas,30)
 assert.equal(supply(),4)
 assert(units.slice(-2).every(u=>u.progress===1))
 buy("Tower",{x:22,y:20})
 assert.equal(ore,160)
 assert.equal(gas,15)
 buy("Cannon",{x:21,y:20})
 assert.equal(ore,160)
 assert.equal(gas,15)
}
`))
test("cannon hits clustered swarm units without hurting workers",()=>run(`
buy("Cannon",{x:20,y:22})
const a=spawn("Bug",19,21,true),b=spawn("Bug",19,22,true)
const bot=spawn("Bot",18,22)
advance(.3)
assert(a.hp<a.max && b.hp<b.max)
assert.equal(bot.hp,bot.max)
`))
test("starting defenses can clear wave one but need reinforcement",()=>run(`
buy("Cannon",{x:23,y:21})
buy("Tower",{x:21,y:23})
advance(145)
assert.equal(kills,5)
assert.equal(running,true)
advance(580)
assert.equal(outcome,false)
`))
test("attack pursues a moving wave and switches to surviving members",()=>run(`
const unit=spawn("Marine",20,20)
const a=spawn("Bug",16,20,true), b=spawn("Bug",15,20,true)
a.waveId=b.waveId=3
selection=[unit]
buy("Attack")
assert.equal(ghost,"Attack")
squadOrder("Attack",a)
a.x=14
advance(1.5)
assert(unit.x<20)
a.hp=0
advance(.2)
assert.equal(unit.target,b)
b.hp=0
advance(.2)
assert.equal(unit.pursuit,null)
`))
test("guard intercepts locally, breaks pursuit and returns to post",()=>run(`
const unit=spawn("Marine",22,19)
selection=[unit]
const post={x:22,y:19}
squadOrder("Guard",post)
const bug=spawn("Bug",16.2,19,true)
advance(.5)
assert.equal(unit.target,bug)
assert(unit.x<22)
bug.x=11
advance(2)
assert.equal(unit.target,post)
assert(dist(unit,post)<.6)
`))
test("only the killing unit gains rank, capped at five",()=>run(`
const a=spawn("Marine",20,20), b=spawn("Marine",19,20)
const bug=spawn("Bug",18,20,true)
bug.hp=1
attack(a,bug,.1);attack(b,bug,.1)
advance(.3)
assert.equal(a.rank+b.rank,1)
const killer=a.rank?a:b
assert(killer.max>95 && killer.damage>10)
for(let i=0;i<8;i++)credit(killer)
assert.equal(killer.rank,5)
assert.equal(killer.kills,9)
`))
test("a soldier retaliates beyond guard range and returns after the threat dies",()=>run(`
const fighter=spawn("Marine",22,19)
selection=[fighter]
const center={x:22,y:19}
squadOrder("Guard",center)
const source=spawn("Spit",15,19,true)
attack(source,fighter)
advance(.7)
assert.equal(fighter.counter,source)
assert(fighter.x<22)
source.hp=0
advance(2)
assert.equal(fighter.target,center)
`))
test("a bot flees damage and resumes its queue once safe",()=>run(`
const u=bots[0]
selection=[u]
buy("Solar",{x:20,y:21})
const site=u.target, enemy=spawn("Bug",19,24,true)
attack(enemy,u)
advance(.4)
assert(u.escape>time)
enemy.hp=0
advance(1.5)
assert(dist(u,enemy)>2)
advance(20)
assert.equal(site.progress,1)
`))
test("each producer independently rallies newly trained units",()=>run(`
ore=1000;gas=500
for(const [building,kind,p] of [[hq,"Bot",{x:26,y:22}],[spawn("Camp",20,19),"Marine",{x:18,y:19}],[spawn("Forge",22,17),"Rover",{x:24,y:17}]]){
 selection=[building]
 buy("Rally",p)
 buy(kind)
 const trainee=units.at(-1)
 assert.equal(trainee.k,kind)
 assert.equal(trainee.target,building.rally)
 assert.equal(trainee.target.x,p.x)
 advance(4)
 assert(dist(trainee,p)<1)
}
assert.equal(hq.rally.x,26)
`))
test("two independent queues build concurrently and in placement order",()=>run(`
ore=1000
selection=[bots[0]]
buy("Solar",{x:19,y:23})
buy("Camp",{x:18,y:22})
selection=[bots[1]]
buy("Camp",{x:21,y:23})
const [a,b]=bots[0].buildQueue
const [c]=bots[1].buildQueue
advance(5)
assert(a.progress>0 && c.progress>0)
assert.equal(b.progress,0)
advance(22)
assert.equal(a.progress+b.progress+c.progress,3)
assert.equal(bots[0].buildQueue.length,0)
`))
test("Codex wave choices change composition, source and focus",()=>run(`
const tower=spawn("Tower",20,22)
nextPlan={style:"siege",nest:"South",target:"Tower"}
nextWave=.1
tick(.1)
const waveUnits=units.filter(u=>u.waveId===1)
assert(waveUnits.some(u=>u.k==="Spit"))
assert(waveUnits.every(u=>u.y>30&&u.target===tower))
assert.equal(nextPlan,null)
`))

for(const mission of JSON.parse(readFileSync("marsx/title.json")).levels.slice(1)){
 test(mission.name+' has reachable objectives and a distinct win condition',()=>{
  const context={level:mission,assert,terrain(){},finish(){}}
  vm.runInNewContext(code+`
    start(level)
    const workerBot=units.find(u=>u.k==="Bot")
    for(const u of units){
      assert(!rocks.has(idx(u)),u.k+" is on a rock")
      if(u.resource||u.enemy)assert(route(workerBot,u).length,u.k+" unreachable")
    }
    assert.equal(missionResult(level),null)
    time=level.minutes*60
    assert.equal(missionResult(level),level.scenario==="hold")
    time=0
    switch(level.scenario){
      case "harvest": ore=900;gas=240;break
      case "hunt": nestsLeft=0;break
      case "tech": tech=true;spawn("Mech",15,15);spawn("Mech",16,15);break
      case "assault": core.hp=0;break
      case "hold": time=level.minutes*60;break
    }
    assert.equal(missionResult(level),true)
    hq.hp=0
    assert.equal(missionResult(level),false)
  `,context,{timeout:3000})
 })
}
