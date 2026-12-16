// The socket and latest observations continue running independently of paints.
let socket,views=[{},{}],dirty=new Set()
onmessage=({data})=>{
 if(data.connect){
  socket=new WebSocket(data.connect)
  socket.onopen=()=>socket.send(JSON.stringify(data.request))
  socket.onmessage=e=>{
   const m=JSON.parse(e.data)
   if(m.delta){
    Object.assign(views[m.player],m.delta)
    dirty.add(m.player)
    if(m.turn!=null)postMessage({turn:m.turn})
   }else postMessage(m)
  }
  socket.onclose=()=>postMessage({closed:true})
 }else if(socket?.readyState===1)socket.send(JSON.stringify(data))
}
setInterval(()=>{
 for(const player of dirty)postMessage({player,view:views[player]})
 dirty.clear()
},16)
