import assert from 'node:assert/strict'
import WebSocket from 'ws'
const origin=process.env.RIFF_SERVER||'http://127.0.0.1:4281'
const {hash}=await (await fetch(origin+'/riff/active')).json()
function client(op,id){
 const socket=new WebSocket(origin.replace('http','ws')+'/riff/live',{origin:'null'})
 const data={socket,frames:0,view:{}}
 socket.on('open',()=>socket.send(JSON.stringify({op,id,hash,online:true})))
 socket.on('message',raw=>{
  const m=JSON.parse(raw)
  if(m.id){data.id=m.id;socket.send('{"op":"ready"}')}
  if(m.error)console.log(m.error)
  if(m.delta){Object.assign(data.view,m.delta);data.frames++}
 })
 return data
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const a=client('create')
await wait(350)
assert(a.id)
const b=client('join',a.id),c=client('watch',a.id)
await wait(1600)
for(const seat of [a,b,c]){
 console.log(seat.frames,seat.view.tick,seat.view.units?.[0]?.k)
 seat.socket.close()
 assert(seat.frames>20)
 assert.equal(seat.view.enemies.length,0)
}
assert.equal(a.view.units[0].x,c.view.units[0].x)
assert.notDeepEqual(a.view.units[0],b.view.units[0])
