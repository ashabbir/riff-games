// One loopback endpoint per external seat. The capability is never sent to a pack.
const {WebSocketServer}=require('ws')
const {randomBytes}=require('node:crypto')
const {ipcMain}=require('electron')
module.exports=function install(allowed){
 const seats=new Map()
 ipcMain.handle('riff-agent',async(e,slot,data)=>{
  if(!allowed(e)||![0,1].includes(slot))throw Error('Invalid seat')
  let seat=seats.get(slot)
  if(!data){
   if(seat){for(const s of seat.server.clients)s.terminate();seat.server.close();seats.delete(slot)}
   return
  }
  if(!seat){
   const path='/'+randomBytes(24).toString('hex')
   const server=new WebSocketServer({host:'127.0.0.1',port:0,path,maxPayload:16384,verifyClient:({origin})=>!origin})
   seat={server,queue:[]}
   seats.set(slot,seat)
   server.on('connection',s=>{
    s.on('error',()=>s.terminate())
    s.on('message',raw=>{
     try{
      const msg=JSON.parse(raw)
      if(Array.isArray(msg.commands)&&msg.commands.length+seat.queue.length<=16)seat.queue.push(...msg.commands)
     }catch{}
    })
    if(seat.last)s.send(seat.last)
   })
   await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)})
   seat.url='ws://127.0.0.1:'+server.address().port+path
  }
  seat.last=JSON.stringify(data)
  for(const s of seat.server.clients)if(s.readyState===1&&s.bufferedAmount<65536)s.send(seat.last)
  return {url:seat.url,commands:seat.queue.splice(0)}
 })
}
