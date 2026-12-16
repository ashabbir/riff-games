// MarsX duel economy and roster. Coordinates and speeds use Q16.16, time uses ticks.
const Q=65536, tile=n=>Math.floor((n+Q/2)/Q), cell=u=>tile(u.y)*32+tile(u.x)
const stats={
 hq:[1400,0,0,0],worker:[65,40,0,40],solar:[240,60,0,60],
 barracks:[420,110,0,80],marine:[95,45,0,45],rover:[220,115,40,90],
 overcharge:[0,120,80,140]
}
let units,sides,nodes,tick,winner,serial,shots
const soldiers=u=>u.kind==='marine'||u.kind==='rover'
const alive=u=>u.hp>0
function spawn(p,kind,x,y){
 const u={p,kind,x,y,hp:stats[kind][0],id:++serial,queue:[],cool:0,build:0}
 if(kind==='worker')u.job='minerals'
 units.push(u)
 return u
}
function init(seed,config={}){
 units=[];nodes=[];shots=[];tick=serial=0;winner=null
 const offset=(Math.imul(seed,1664525)+1013904223)>>>30
 sides=[0,1].map(p=>{
  const d=p?-Q:Q,x=p?26*Q:5*Q,y=p?(27-offset)*Q:(4+offset)*Q
  const hq=spawn(p,'hq',x,y)
  const minerals={kind:'minerals',x:x-3*d,y:y+2*d},gas={kind:'gas',x:x+3*d,y:y-2*d}
  nodes.push(minerals,gas)
  for(let i=-2;i<2;i++)spawn(p,'worker',x+i*d,y+d)
  for(let i=0;i<(config.army??3);i++)spawn(p,'marine',x+(i%5-2)*d,y+(2+Math.floor(i/5)%3)*d)
  return {hq,mineralNode:minerals,gasNode:gas,m:260,g:30,tech:false,alert:0,order:'defend',goal:{x:x+3*d,y:y+3*d}}
 })
}
function supply(list){
 let used=0,cap=12
 for(const u of list){
  if(soldiers(u)||u.job)used++
  if(u.kind==='solar'&&!u.build)cap+=8
  used+=u.queue.filter(q=>q.kind!=='overcharge').length
 }
 return {used,cap:Math.min(120,cap)}
}
function act({player:p,command:c}){
 const s=sides[p],mine=units.filter(u=>u.p===p),{used,cap}=supply(mine)
 if(c.action==='wait_and_observe')return true
 if(c.action==='command_squad'){
  s.order=c.order
  s.goal=c.order==='retreat'?{x:s.hq.x,y:s.hq.y}:{x:c.target_coords[0]*Q,y:c.target_coords[1]*Q}
  return true
 }
 if(c.action==='assign_workers'){
  const workers=mine.filter(u=>u.job&&u.job!==c.resource_type)
  if(!workers.length)return false
  for(const u of workers.slice(0,c.count))u.job=c.resource_type
  return true
 }
 const k=c.unit_type||c.structure_type||c.upgrade_id,n=c.count||1
 const [,m,g,duration]=stats[k]
 if(s.m<m*n||s.g<g*n)return false
 if(c.structure_type){
  const worker=mine.find(u=>u.job&&!u.busy)
  if(!worker)return false
  let site
  for(let i=0;i<25;i++){
   const x=s.hq.x+(i%5-2)*2*Q,y=s.hq.y+(Math.floor(i/5)-2)*2*Q
   if(![...mine,...nodes].some(u=>u.x===x&&u.y===y)){site=spawn(p,k,x,y);break}
  }
  if(!site)return false
  site.build=duration; worker.busy=site.id
 }else{
  if(c.unit_type&&used+n>cap)return false
  if(c.upgrade_id&&(s.tech||mine.some(u=>u.queue.some(a=>a.kind===k))))return false
  const producer=mine.filter(u=>u.kind===(k==='worker'?'hq':'barracks')&&!u.build&&(!c.building_id||u.id===c.building_id)).sort((a,b)=>a.queue.length-b.queue.length)[0]
  if(!producer||producer.queue.length+n>16)return false
  for(let i=0;i<n;i++)producer.queue.push({kind:k,left:duration})
 }
 s.m-=m*n;s.g-=g*n
 return true
}
function move(u,t,speed){
 const dx=t.x-u.x,dy=t.y-u.y,d=Math.max(Math.abs(dx),Math.abs(dy))
 if(d<=speed){u.x=t.x;u.y=t.y;return}
 u.x+=Math.trunc(dx*speed/d);u.y+=Math.trunc(dy*speed/d)
}
function step(inputs,dt){
 if(winner!==null)return []
 const accepted=inputs.map(act)
 tick++;shots=[]
 const damage=new Map()
 for(const u of units.slice()){
  const s=sides[u.p],q=u.queue[0]
  if(q&&!--q.left){
   u.queue.shift()
   if(q.kind==='overcharge')s.tech=true
   else spawn(u.p,q.kind,u.x,u.y)
  }
  if(u.job){
   const site=u.busy&&units.find(v=>v.id===u.busy)
   if(site){
    move(u,site,Q/8)
    if(cell(u)===cell(site)&&!--site.build)u.busy=0
   }else{
    u.busy=0
    const t=u.cargo?s.hq:u.job==='gas'?s.gasNode:s.mineralNode
    move(u,t,Q/8)
    if(cell(u)===cell(t)){
     if(u.cargo){s[u.cargo]+=10;u.cargo=null}
     else u.cargo=u.job==='gas'?'g':'m'
    }
   }
  }
  if(!soldiers(u))continue
  if(u.cool)u.cool--
  const rover=u.kind==='rover'
  let target,best=((rover?5:4)*Q)**2+1
  for(const v of units)if(v.p!==u.p){
   const dist=(u.x-v.x)**2+(u.y-v.y)**2
   if(dist<best){target=v;best=dist}
  }
  if(target&&!u.cool){
   damage.set(target,(damage.get(target)||0)+(rover?23:10)+(s.tech?5:0))
   shots.push([cell(u),cell(target)]);u.cool=14
  }
  if(!target||s.order==='scout'||s.order==='retreat'){
   const i=u.id%25
   const bound=n=>Math.max(0,Math.min(31*Q,n))
   move(u,{x:bound(s.goal.x+(i%5-2)*Q/2),y:bound(s.goal.y+(Math.floor(i/5)-2)*Q/2)},rover?9830:7537)
  }
 }
 for(const [v,d] of damage){v.hp-=d;sides[v.p].alert=tick+60}
 units=units.filter(alive)
 const [a,b]=sides.map(s=>Math.max(0,s.hq.hp))
 if(!a||!b||tick>=12000)winner=a===b?-1:a>b?0:1
 return accepted
}
function getPlayerView(p){
 const mine=units.filter(u=>u.p===p),s=sides[p],visible=new Set()
 for(const u of mine){
  const x=tile(u.x),y=tile(u.y)
  for(let j=Math.max(0,y-6);j<=Math.min(31,y+6);j++)
   for(let i=Math.max(0,x-6);i<=Math.min(31,x+6);i++)
    if((i-x)**2+(j-y)**2<=36)visible.add(j*32+i)
 }
 const pos=u=>({kind:u.kind,x:u.x/Q,y:u.y/Q})
 const show=u=>({...pos(u),hp:u.hp,max:stats[u.kind][0]})
 return {tick,minerals:s.m,gas:s.g,...supply(mine),tech:s.tech,order:s.order,alert:s.alert>tick,
  friendly:mine.map(u=>({...show(u),id:u.id,build:u.build,job:u.busy?'building':u.job,queue:u.queue})),
  enemies:units.filter(u=>u.p!==p&&visible.has(cell(u))).map(show),
  nodes:nodes.filter(u=>visible.has(cell(u))).map(pos),visible:[...visible],
  shots:shots.filter(pair=>pair.every(i=>visible.has(i))),winner}
}
function isGameOver(){return winner}
function serialize(){return JSON.stringify({units,sides,nodes,tick,winner,serial,shots})}
