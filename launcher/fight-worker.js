// prepare.mjs prepends the first-party sim at build time. Never execute downloaded JS here.
let replay,timer,pending=[],playing=false,deadline
const digest=async state=>{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(state))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
async function tick(){
 const batch=pending.splice(0),n=++replay.ticks
 if(batch.length)replay.inputs[n]=batch
 step(batch)
 const winner=isGameOver()
 if(n%100===0||winner!=null)replay.checks[n]=await digest(serialize())
 for(const player of [0,1])postMessage({player,view:getPlayerView(player)})
 if(winner!=null){
  playing=false
  postMessage({state:'GAME_OVER',winner,localReplay:replay,replay:crypto.randomUUID()})
 }else{
  deadline=Math.max(deadline+1000/60,performance.now()-100)
  timer=setTimeout(tick,Math.max(0,deadline-performance.now()))
 }
}
onmessage=async({data:m})=>{
 if(m.request){
  const {config,map,hash}=m.request
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]>>>2
  replay={config,hash,seed:map==null?seed:seed*4+map,pack:'core.billionaire-wars',version:'1.1.0',ticks:0,inputs:{},checks:{}}
  init(replay.seed,config)
  postMessage({id:'local',players:[0,1]})
 }else if(m.seek){
  const r=m.seek
  init(r.seed,r.config)
  for(let n=1;n<=m.tick;n++){
   step(r.inputs[n]||[])
   if(r.checks[n]&&await digest(serialize())!==r.checks[n])return postMessage({error:'Replay desync at '+n})
  }
  postMessage({player:0,view:getPlayerView(0)})
 }else if(m.op==='ready'&&!playing){
  playing=true;deadline=performance.now();postMessage({state:'PLAYING'});tick()
 }else if(playing&&m.commands)for(const command of m.commands)pending.push({player:m.player,command})
}
