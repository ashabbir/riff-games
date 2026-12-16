import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {trusted,bundle} from './pack.mjs'
import {verify} from './isolate.mjs'
const base='http://127.0.0.1:'+(process.env.PORT||4298)
const pack=trusted(bundle('packs/billionaire-wars'))
const catalog=await (await fetch(base+'/riff/packs')).json()
assert.ok(catalog.some(g=>g.playable&&g.hash===pack.hash))
const timeout=setTimeout(()=>{throw Error('Online fight timed out')},45000)
const views=[]
async function connect(op,id){
 const s=new WebSocket(base.replace('http','ws')+'/riff/live')
 const v={};views.push(v)
 const send=data=>s.send(JSON.stringify(data))
 await once(s,'open')
 send({op,id,hash:pack.hash,online:true,listed:true,map:3,config:{fighters:[1,3],ladder:true}})
 return new Promise(resolve=>s.on('message',raw=>{
  const m=JSON.parse(raw)
  assert.ok(!m.error,m.error)
  if(m.id){
   assert.deepEqual(m.players,op==='create'?[0]:op==='join'?[1]:[])
   send({op:'ready'});resolve({id:m.id,s})
  }
  if(m.delta){
   Object.assign(v,m.delta)
   assert.equal(v.ladder,false)
   assert.equal(v.stage,3)
   assert.equal(v.fighters[1].max,100)
   assert.equal(v.fighters[0].id,1)
   if(op==='create'&&v.tick&&v.tick%12===0){
    const command=v.inRange?{action:'trigger_fatality'}:v.distance>1.5?{action:'approach_and_pressure',style:'dash'}:{action:'execute_combo',height:'low'}
    send({player:0,commands:[command]})
   }
  }
  if(m.replay)v.replay=m.replay
 }))
}
const host=await connect('create')
const watch=await connect('watch',host.id)
const guest=await connect('join',host.id)
await Promise.all([host,guest,watch].map(({s})=>once(s,'close')))
assert.ok(views[0].replay)
assert.deepEqual(views[0],views[1])
assert.deepEqual(views[0],{...views[2],player:0})
const rep=await (await fetch(base+'/riff/replay/'+views[0].replay)).json()
assert.equal(verify(pack,rep).winner,0)
clearTimeout(timeout)
console.log('Two clients, spectator, normalized boss and downloaded replay passed at tick',rep.ticks)
