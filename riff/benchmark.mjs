import WebSocket from 'ws'
const origin=process.env.RIFF_SERVER||'http://127.0.0.1:4281'
if(!origin.startsWith('http://127.0.0.1:'))throw Error('Run with a dedicated local server')
const {hash}=await (await fetch(origin+'/riff/active')).json()
const sockets=[]
const results=await Promise.all(Array.from({length:32},()=>new Promise((resolve,reject)=>{
 const s=new WebSocket(origin.replace('http','ws')+'/riff/live')
 sockets.push(s)
 const timer=setTimeout(()=>reject(Error('Room launch timed out')),10000)
 let start
 s.on('open',()=>s.send(JSON.stringify({op:'create',hash})))
 s.on('message',raw=>{
  const msg=JSON.parse(raw)
  if(msg.error)reject(Error(msg.error))
  if(msg.id)s.send('{"op":"ready"}')
  if(msg.state==='LAUNCHING')start=performance.now()
  if(msg.state==='PLAYING'){clearTimeout(timer);resolve(Math.round(performance.now()-start))}
 })
})))
sockets.forEach(s=>s.close())
results.sort((a,b)=>a-b)
console.log('32-room launch to playing (ms)',{median:results[15],p95:results[30],max:results[31]})
