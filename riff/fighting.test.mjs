import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import vm from 'node:vm'
import {bundle,trusted,hash} from './pack.mjs'
import {createSimulation,verify} from './isolate.mjs'
const pack=trusted(bundle('packs/billionaire-wars'))
const move=(command,player=0)=>({player,command})
const special=move({action:'use_special',variant:'normal'})
const low=move({action:'execute_combo',height:'low'})
const dash=move({action:'approach_and_pressure',style:'dash'})
const finish=move({action:'trigger_fatality'})
function fixture(id){
 const ctx=vm.createContext({})
 vm.runInContext(pack.sim+';init(0,{fighters:['+id+',1]});globalThis.g=game',ctx)
 return ctx
}
for(let id=0;id<4;id++){
 test('Special and recovery '+id,()=>{
  const ctx=fixture(id),g=ctx.g
  if(id===0)g.f[0].x=65536
  assert.equal(ctx.step([special])[0],true)
  for(let n=0;n<65;n++)ctx.step([])
  assert.equal(g.f[0].state,'Neutral')
  assert.ok(g.f[1].hp<100)
  if(id===1)assert.ok(g.pools[0].left>150)
  if(id===2)assert.ok(g.f[1].x>10*65536)
  if(id===3)assert.ok(g.f[1].slow>180)
 })
 test('Deciding KO, range, cinematic and match end '+id,()=>{
  const ctx=fixture(id),g=ctx.g
  assert.equal(ctx.step([finish])[0],false)
  g.f[0].wins=1;g.f[1].hp=0;g.f[1].x=5*65536
  ctx.step([])
  assert.equal(g.left,240)
  assert.equal(ctx.step([finish])[0],true)
  assert.equal(g.phase,'Fatality')
  for(let n=0;n<244;n++)ctx.step([])
  assert.equal(ctx.isGameOver(),0)
 })
}
test('Ladder includes each contender once and boss modifiers only in the final',()=>{
 const ctx=fixture(0)
 ctx.init(23,{ladder:true,fighters:[2,1]})
 const stages=[]
 for(let i=0;i<4;i++){
  const v=ctx.getPlayerView(0)
  stages.push(v.stage)
  assert.equal(v.fighters[1].max,i===3?125:100)
  for(let n=0;n<2;n++){
   ctx.endRound(0)
   for(let t=0;t<100;t++)ctx.step([])
  }
 }
 assert.deepEqual(stages.slice(0,3).sort(),[0,1,2])
 assert.equal(stages[3],3);assert.equal(ctx.isGameOver(),0)
})
test('Schema and symmetric visibility',()=>{
 assert.ok(pack.validate(low.command))
 assert.ok(!pack.validate({...low.command,player:1}))
 const ctx=fixture(2)
 ctx.step([low])
 const a=ctx.getPlayerView(0),b=ctx.getPlayerView(1)
 assert.deepEqual({...a,player:1},{...b})
 for(const key of ['plan','move','blocking','stun'])assert.ok(!(key in a.fighters[0]))
})
test('20 complete matches replay against isolated-vm with every checkpoint',()=>{
 const start=performance.now()
 let frames=0
 for(let seed=0;seed<20;seed++){
  const ctx=fixture(0),config={fighters:[seed%4,Math.floor(seed/4)%4]}
  ctx.init(seed,config)
  const rep={hash:pack.hash,config,seed,ticks:0,inputs:{},checks:{}}
  while(ctx.isGameOver()==null&&rep.ticks<19000){
   const v=ctx.getPlayerView(0),n=++rep.ticks
   const batch=n%12?[]:[v.phase==='Finish Him!'&&v.inRange?finish:v.distance>1.5?dash:low]
   if(batch.length)rep.inputs[n]=batch
   ctx.step(batch)
   if(n%100===0||ctx.isGameOver()!=null)rep.checks[n]=hash(ctx.serialize())
  }
  assert.equal(ctx.isGameOver(),0)
  assert.deepEqual(verify(pack,rep),JSON.parse(JSON.stringify(ctx.getPlayerView(0))))
  if(process.env.RIFF_REPLAY_OUT)writeFileSync(process.env.RIFF_REPLAY_OUT+'/'+seed+'.riffrep',JSON.stringify(rep))
  frames+=rep.ticks
 }
 console.log(frames,'frames verified in',Math.round(performance.now()-start),'ms')
})
test('Sim plus two views under one frame on average',()=>{
 const sim=createSimulation(pack,1),start=performance.now()
 try{
  for(let n=0;n<600;n++){sim.step(n%60?[]:[special]);sim.view(0);sim.view(1)}
  const avg=(performance.now()-start)/600
  console.log('Fighter simulation and views',avg,'ms')
  assert.ok(avg<1000/60)
 }finally{sim.close()}
})
