import {strict as assert} from 'node:assert'
import {zipSync,unzipSync} from 'fflate'
import {bundle,trusted,hash} from './pack.mjs'
import {verify} from './isolate.mjs'
import WebSocket from 'ws'
import {once} from 'node:events'
const base='http://127.0.0.1:4281'
const bytes=bundle('packs/marsx')
const pack=trusted(bytes)
const files=unzipSync(bytes)
files['riff.manifest.json']=Buffer.from(JSON.stringify({...pack.meta,id:'demo.test'}))
const body=zipSync(files)
const publish=authorization=>fetch(base+'/riff/packs',{method:'POST',headers:{authorization},body})
assert.equal((await publish('')).status,401)
const auth=await fetch(base+'/signup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({handle:'creator',password:'ephemeral-test'})})
const {token}=await auth.json()
assert(token)
assert.equal((await (await publish(token)).json()).hash,hash(body))
assert.equal((await publish(token)).status,409)
const archive=await fetch(base+'/riff/download/'+hash(body))
assert.equal(hash(Buffer.from(await archive.arrayBuffer())),hash(body))
console.log('Authenticated publish, version collision and download passed')
const socket=new WebSocket(base.replace('http','ws')+'/riff/live')
const send=m=>socket.send(JSON.stringify(m))
await once(socket,'open')
send({op:'create',hash:pack.hash})
const timeout=setTimeout(()=>{throw Error('Live replay timeout')},60000)
let id,hq,ended
socket.on('message',raw=>{
 const m=JSON.parse(raw)
 assert(!m.error,m.error)
 if(m.id)send({op:'ready'})
 if(m.player===0&&m.delta?.units&&!hq)hq=m.delta.units[0]
 if(m.state==='PLAYING')send({player:0,commands:[{action:'Bot',ids:[hq.id]}]})
 if(!ended&&m.delta?.tick>=105){
  ended=true
  send({player:1,commands:[{action:'surrender'}]})
 }
 if(m.replay)id=m.replay
})
await once(socket,'close')
assert(id)
const rep=await (await fetch(base+'/riff/replay/'+id)).json()
assert.equal(verify(pack,rep).winner,0)
console.log('Downloaded replay verified at tick',rep.ticks)
clearTimeout(timeout)
