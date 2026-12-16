import {WebSocketServer} from 'ws'
import {randomBytes,randomInt} from 'node:crypto'
import {Worker} from 'node:worker_threads'
const token=()=>randomBytes(16).toString('hex')
const send=(socket,msg)=>{if(socket.readyState===1)socket.send(JSON.stringify(msg))}
export function arena(server,db,packs){
 if(!(packs instanceof Map))packs=new Map([[packs.hash,packs]])
 const rooms=new Map()
 const wss=new WebSocketServer({server,path:'/riff/live',maxPayload:16384})
 const run=({validate,...data},options)=>new Worker(new URL('./runner.mjs',import.meta.url),{workerData:{pack:data,...options},execArgv:[]})
 function create(pack,online,listed,map,options){
  const {validate}=pack
  const config={}
  if(pack.meta.id==='core.billionaire-wars'){
   const fighters=options?.fighters??[0,1]
   if(!Array.isArray(fighters)||fighters.length!==2||fighters.some(i=>!Number.isInteger(i)||i<0||i>3))throw Error('Invalid fighters')
   config.tactical=!online&&options?.tactical===true
   config.fighters=fighters
   config.ladder=!online&&options?.ladder===true&&fighters[0]!==3
  }
  const count=pack.meta.maps?.length
  if(map!=null&&(!count||!Number.isInteger(map)||map<0||map>=count))throw Error('Unknown map')
  const id=token(),seed=map==null?randomInt(2147483647):randomInt(Math.floor(2147483647/count))*count+map
  const members=new Set(),seats=[token(),token()],ready=new Set()
  const rep={seed,config,hash:pack.hash,pack:pack.meta.id,version:pack.meta.version,ticks:0,inputs:{},checks:{}}
  let state='IDLE',worker,timer,deadline,busy=false,views,turn=0
  const queues=[[],[]]
  const broadcast=msg=>members.forEach(s=>send(s,msg))
  function phase(value){state=value;broadcast({state})}
  function expire(ms,why){
   clearTimeout(deadline)
   deadline=setTimeout(()=>finish(null,why),ms)
  }
  function finish(winner,error){
   if(!rooms.has(id))return
   clearTimeout(timer);clearTimeout(deadline)
   const replay=winner!=null?token():null
   if(replay)db.prepare('INSERT INTO replays VALUES(?,?)').run(replay,JSON.stringify(rep))
   phase('GAME_OVER');broadcast({winner,error,replay})
   rooms.delete(id);worker?.terminate()
   for(const s of members)s.close()
   members.clear()
  }
  function stream(s){
   if(s.bufferedAmount>262144)return
   for(const p of s.players.length?s.players:[0]){
    const view=views[p],last=s.previous[p]||{},delta={}
    for(const [k,v] of Object.entries(view))if(JSON.stringify(v)!==JSON.stringify(last[k]))delta[k]=v
    s.previous[p]=view
    send(s,{player:p,delta,turn})
   }
  }
  function advance(){
   if(state!=='PLAYING'||busy)return
   // Stop only at decision boundaries. Both seats must commit before either input runs.
   if(config.tactical&&rep.ticks%30===0&&['Fight','Finish Him!'].includes(views[0].phase)&&queues.some(q=>!q.length))return
   const locked=pack.meta.clock==='turn_locked'
   if(locked&&!queues[turn].length)return
   const batch=queues.flatMap((q,player)=>locked&&player!==turn?[]:q.splice(0).map(command=>({player,command})))
   if(batch.length)rep.inputs[rep.ticks+1]=batch
   busy=true;worker.postMessage(batch)
  }
  function play(){
   if(!views||ready.size!==2||state==='PLAYING')return
   clearTimeout(deadline)
   phase('STREAMING');members.forEach(stream);phase('PLAYING')
   if(!timer){
    const interval=1000/pack.meta.tickRate
    let due=performance.now()+interval
    function pulse(){
     advance()
     const now=performance.now()
     due=Math.max(now,due+interval)
     timer=setTimeout(pulse,Math.max(0,Math.round(due-now)))
    }
    timer=setTimeout(pulse,interval)
   }
   if(pack.meta.clock==='turn_locked')expire(30000,'Turn timeout')
  }
  function launch(){
   phase('LAUNCHING')
   worker=run(pack,{seed,config})
   phase('LOADING')
   worker.on('error',()=>finish(null,'Simulation stopped'))
   worker.on('message',msg=>{
    if(!rooms.has(id))return
    views=msg.views;busy=false
    if(!msg.tick){phase('CONNECTING');play();return}
    rep.ticks=msg.tick
    if(msg.checksum)rep.checks[msg.tick]=msg.checksum
    if(pack.meta.clock==='turn_locked'&&msg.accepted.some(Boolean)){
     turn=1-turn;expire(30000,'Turn timeout')
    }
    const batch=rep.inputs[msg.tick]||[]
    for(const s of members){
     stream(s)
     msg.accepted.forEach((ok,i)=>{
      if(!ok&&s.players.includes(batch[i].player))send(s,{rejected:batch[i].command.action,player:batch[i].player})
     })
    }
    if(msg.winner!=null)finish(msg.winner)
   })
   expire(30000,'Connection timeout')
  }
  const room={listed,hash:pack.hash,join(s,m){
   let players=[]
   if(m.resume&&seats.includes(m.resume))players=online?[seats.indexOf(m.resume)]:[0,1]
   else if(m.op==='create')players=online?[0]:[0,1]
   else if(m.op==='join'&&online&&!room.claimed)players=[1]
   else if(m.op!=='watch')throw Error('Seat unavailable')
   if(members.size>=20||players.some(p=>[...members].some(other=>other.players.includes(p))))throw Error('Room full')
   if(players.includes(1))room.claimed=true
   s.players=players;s.previous={};members.add(s)
   send(s,{id,players,resume:seats[players[0]],hash:pack.hash,state})
   if(state==='IDLE')launch()
   if(views)stream(s)
   s.once('close',()=>{
    members.delete(s)
    for(const p of players)ready.delete(p)
    if(players.length&&rooms.has(id)){
     if(!online&&!members.size)return finish(null,'Left match')
     phase('PAUSED');expire(30000,'Disconnected')
    }
   })
   s.handle=msg=>{
    if(msg.op==='ready'){players.forEach(p=>ready.add(p));play();return}
    const {player:p,commands}=msg
    if(state!=='PLAYING'||!players.includes(p)||!Array.isArray(commands)||!commands.length||
      (config.tactical&&(busy||rep.ticks%30||msg.tick!==rep.ticks||queues[p].length||commands.length!==1))||
      commands.length+queues[p].length>16||!commands.every(c=>validate(c))||
      (pack.meta.clock==='turn_locked'&&(turn!==p||queues[p].length)))throw Error('Invalid action batch')
    queues[p].push(...commands)
   }
  }}
  rooms.set(id,room)
  return room
 }
 wss.on('connection',(s,req)=>{
  if(req.headers.origin&&!['null','file://'].includes(req.headers.origin))return s.close()
  s.on('error',()=>s.terminate())
  s.on('message',raw=>{
   try{
    const m=JSON.parse(raw)
    if(s.handle)return s.handle(m)
    if(m.op==='catalog')return send(s,{rooms:[...rooms].filter(([,r])=>r.listed).map(([id,r])=>({id,hash:r.hash,open:!r.claimed}))})
    if(m.op==='list')return send(s,{rooms:[...rooms].filter(([,r])=>r.listed&&!r.claimed&&(!m.hash||r.hash===m.hash)).map(([id])=>id)})
    const pack=packs.get(m.hash)
    if(!pack)throw Error('Pack mismatch')
    if(m.op==='seek'){
     const row=db.prepare('SELECT body FROM replays WHERE id=?').get(m.replay)
     if(!row||!Number.isInteger(m.tick))throw Error('Replay unavailable')
     const job=run(pack,{replay:JSON.parse(row.body),until:m.tick,player:0})
     s.handle=()=>{}
     job.once('message',view=>{send(s,{player:0,delta:view});s.close()})
     job.once('error',()=>s.close())
     s.once('close',()=>job.terminate())
     return
    }
    if(m.op==='create'&&rooms.size>=32)throw Error('Arena full')
    const room=m.op==='create'?create(pack,m.online,m.online&&m.listed,m.map,m.config):rooms.get(m.id)
    if(room?.hash!==pack.hash)throw Error('Unknown room')
    room.join(s,m)
   }catch(e){send(s,{error:e.message})}
  })
 })
}
