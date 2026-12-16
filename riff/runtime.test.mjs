import test from 'node:test'
import assert from 'node:assert/strict'
import {bundle,trusted,inspect} from './pack.mjs'
import {createSimulation,verify} from './isolate.mjs'
const bytes=bundle('packs/starfront'),pack=trusted(bytes)
const attack={action:'command_squad',order:'attack_move',squad_id:'alpha',target_coords:[26,26]}
test('archive is stable and macro schema is closed',()=>{
 assert.equal(inspect(bundle('packs/starfront')).hash,pack.hash)
 assert(pack.validate(attack))
 for(const c of [{...attack,player:1},{...attack,target_coords:[32,1]},{}])assert(!pack.validate(c))
})
test('visibility and deterministic replay through HQ destruction',()=>{
 const sim=createSimulation(pack,123)
 const inputs={1:[{player:0,command:attack}],2:[{player:0,command:{action:'train_unit',unit_type:'marine',count:1}}]}
 const rep={hash:pack.hash,seed:123,inputs,checks:{}}
 assert.equal(sim.view(0).enemies.length,0)
 assert.equal(sim.view(0).nodes.length,2)
 for(let i=1;i<=12000;i++){
  const ok=sim.step(inputs[i]||[])
  if(i===2)assert.deepEqual(ok,[false])
  if(i%20===0)for(const p of [0,1]){
   const v=sim.view(p)
   for(const u of [...v.enemies,...v.nodes]){
    assert(v.visible.includes(Math.round(u.x)+32*Math.round(u.y)))
    assert(!('id' in u||'queue' in u||'target' in u))
   }
   assert(v.shots.flat().every(c=>v.visible.includes(c)))
  }
  if(i%100===0||sim.winner()!=null)rep.checks[i]=sim.checksum()
  if(sim.winner()!=null){rep.ticks=i;break}
 }
 assert(rep.ticks)
 assert.deepEqual(verify(pack,rep),sim.view(0))
 sim.close()
})
test('110 units in a capped isolate',()=>{
 const sim=createSimulation(pack,4,{army:50})
 const start=performance.now()
 for(let i=0;i<400;i++){sim.step([]);sim.view(0);sim.view(1)}
 const mean=(performance.now()-start)/400
 console.log('Mean ms per step and both views',mean)
 assert(mean<50);sim.close()
})
test('isolate stops runaway initialization',()=>{
 assert.throws(()=>createSimulation({...pack,sim:'function init(){while(true){}}'},0),/timed out/)
})
test('MarsX pack reuses the duel roster, fog, worker training and replay stream',()=>{
 const mars=trusted(bundle('packs/marsx'))
 const sim=createSimulation(mars,42)
 try{
  const a=sim.view(0),b=sim.view(1)
  assert.equal(a.enemies.length,0)
  assert.equal(b.enemies.length,0)
  assert.equal(a.used,7)
  assert.equal(a.units[0].k,'HQ')
  assert(!a.units.some(u=>u.id===b.units[0].id))
  const inputs={1:[{player:0,command:{action:'Bot',ids:[a.units[0].id]}}],40:[{player:1,command:{action:'surrender'}}]}
  for(let i=1;i<=40;i++)sim.step(inputs[i]||[])
  assert.equal(sim.view(0).ore,220)
  assert.equal(sim.view(1).ore,260)
  assert.equal(sim.winner(),0)
  assert.deepEqual(verify(mars,{hash:mars.hash,seed:42,inputs,checks:{40:sim.checksum()},ticks:40}),sim.view(0))
 }finally{sim.close()}
})
