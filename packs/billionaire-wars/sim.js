// Metres and animation clocks are Q16.16. Whole-tick countdowns use exact frame indices.
const Q=65536, q=n=>Math.round(n*Q), clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
const names=['Chainsaw Tush','Liz Zuk','Laughing Man','Jen Ray-Trace']
const moves=['Let That Sink In','Cold-Blooded Spit','Prime Cackle','Thermal Throttle']
const endings=['Severance Package','Apex Reptile','Same-Day Delivery','1000x Upscale']
const reach=[2.4,1.65,2,2.2].map(q), ranges=[3,1.8,9,5].map(q)
let game
function fighter(id,p,boss=false){
 const max=boss?125:100
 return {id,max,hp:max,x:q(p?8:4),y:0,meter:0,guard:100,slow:0,wins:0,
  state:'Neutral',pose:'Idle',move:null,plan:null,stun:0,air:0,flash:0,blocking:'',idle:0}
}
function init(seed,config={}){
 const ids=[0,1,2]
 for(let i=2,n=seed;i>0;i--){
  const j=n%(i+1);n=Math.floor(n/(i+1))
  ;[ids[i],ids[j]]=[ids[j],ids[i]]
 }
 const ladder=!!config.ladder,pick=config.fighters||[0,1]
 game={tick:0,round:1,clock:5940,stage:ladder?ids[0]:seed%4,ladder,order:[...ids,3],bout:0,
  f:[fighter(pick[0],0),fighter(ladder?ids[0]:pick[1],1)],shots:[],pools:[],
  phase:'Fight',left:0,victor:null,winner:null}
}
function serialize(){return JSON.stringify(game)}
function isGameOver(){return game.winner}
const gap=()=>Math.abs(game.f[0].x-game.f[1].x)
function gain(f,n){f.meter=Math.min(100,f.meter+n)}
function push(p,d){const f=game.f[p];f.x=clamp(f.x+(p?-d:d),q(.4),q(11.6))}
function interrupt(f,state,frames){
 f.state=f.pose=state;f.stun=frames;f.move=f.plan=null;f.blocking=''
}
function command(p,c){
 const g=game,f=g.f[p]
 if(g.phase==='Finish Him!'){
  if(p!==g.victor)return false
  if(c.action==='trigger_fatality'&&gap()<=ranges[f.id]){
   g.phase='Fatality';g.left=144
   for(const a of g.f)a.state=a.pose='Fatality'
   return true
  }
  if(c.action==='execute_combo'&&gap()<=reach[f.id]){endRound(p);return true}
  if(c.action!=='approach_and_pressure')return false
 }else if(g.phase!=='Fight'||c.action==='trigger_fatality')return false
 if(c.guard==='combo_breaker'){
  if(f.state!=='Hitstun'||f.meter<50)return false
  f.meter-=50;interrupt(f,'Neutral',0);interrupt(g.f[1-p],'Hitstun',14);push(1-p,-q(2))
  return true
 }
 if(c.variant==='ex_meter'&&f.meter<50)return false
 f.idle=0
 f.plan={...c,left:c.guard?20:c.distance==='step_back'?10:c.distance?18:c.style==='walk'?64:36}
 return true
}
function begin(f,c){
 const special=!!c.variant,ex=c.variant==='ex_meter'
 if(ex)f.meter-=50
 const start=special?[21,12,15,18][f.id]-(ex?7:0):[9,4,6,7][f.id]+(c.height==='overhead'?4:0)
 f.move={start,elapsed:0,special,ex,height:c.height||['overhead','high','high','low'][f.id],hit:0,
  count:special?1:[2,3,2,2][f.id],interval:[13,8,10,11][f.id]}
 f.pose=special?moves[f.id]:c.height
 f.plan=null
}
function advance(p,hits){
 const g=game,f=g.f[p],speed=f.slow?q(.7):Q
 if(f.slow)f.slow--
 if(f.flash)f.flash--
 if(f.air){
  f.air--
  const t=36-f.air
  f.y=Math.round(q(1.6)*t*(36-t)/324)
 }
 if(f.stun){f.stun--;return}
 f.blocking=''
 if(!f.move){
  f.state='Neutral';f.pose='Idle'
  const c=f.plan
  if(!c||c.guard){
   f.blocking=c?.guard||(++f.idle<=20?'stand_block':'')
   f.pose=c?.guard==='crouch_block'?'Crouch guard':c?'Guard':f.blocking?'Ready':'Idle'
  }else if(c.style||c.distance){
   if(c.style==='jump_in'&&c.left===36&&!f.air)f.air=35
   const d=c.distance==='full_backdash'?.17:c.style==='dash'?.16:.086
   const travel=Math.round(speed*d*[.91,1.15,1,.97][f.id])
   push(p,c.distance?-travel:Math.min(travel,Math.max(0,gap()-q(1))))
   f.pose=f.air?'Jump':c.distance?'Retreat':'Walk'
   if(c.style&&gap()<=reach[f.id]-q(.3)&&!f.air){
    if(g.phase==='Fight'&&c.style!=='walk')begin(f,{height:c.style==='jump_in'?'overhead':'high'})
    else f.plan=null
   }
  }else begin(f,c)
  if(c&&--c.left<=0)f.plan=null
 }
 const m=f.move
 if(!m)return
 m.elapsed+=speed
 const t=Math.floor(m.elapsed/Q)-m.start,last=(m.count-1)*m.interval
 f.state=t<0?'Startup':t>=last+3?'Recovery':t%m.interval<3?'Active':'Startup'
 if(f.state==='Active'&&m.hit===Math.floor(t/m.interval)){
  const id=f.id
  if(m.special||id===3&&m.height==='high'){
   const kind=m.special?id:4
   g.shots.push({p,kind,x:f.x,y:q(1),age:0,ex:m.ex,height:m.height})
   m.hit++
  }else if(gap()<=reach[id]&&Math.abs(g.f[1-p].y-f.y)<q(m.height==='low'?.5:1.4)){
   hits.push({p,height:m.height,damage:[11,7,10,10][id],last:++m.hit===m.count})
  }else if(t%m.interval===2)m.hit++
 }
 if(t>=last+(m.special?26:15)){f.move=null;f.state='Neutral';f.pose='Idle'}
}
function projectile(s,hits){
 const g=game,target=g.f[1-s.p],k=s.kind,t=++s.age
 const back=k===4&&t>27
 s.x+=(s.p?-1:1)*(back?-1:1)*q([.18,.22,.18,.16,.19][k])
 if(k===0)s.y=q(1)+Math.floor(q(.003)*t*(38-t))
 if(k===3)s.y=q(.25)
 const hit=Math.abs(s.x-target.x)<q(.62)&&s.y>=target.y&&s.y<target.y+q(2.3)
 if(hit)hits.push({p:s.p,height:s.height,damage:[19,12,14,13,6][k]+(s.ex?5:0),kind:k,last:true})
 if(k===1&&(hit||t===22))g.pools.push({x:s.x,left:s.ex?300:210})
 return !hit&&s.x>=0&&s.x<=q(12)&&s.y>=0&&t<[48,22,68,75,54][k]
}
function strike({p,height,damage,kind,last}){
 const f=game.f[p],b=game.f[1-p],special=kind!=null&&kind!==4
 let blocked=b.blocking===(height==='low'?'crouch_block':'stand_block')&&!b.air
 if(blocked){
  b.guard=Math.max(0,b.guard-(kind===0?70:special?20:8))
  gain(b,8)
  if(!b.guard){blocked=false;b.guard=50}
 }
 const loss=blocked?(special?3:0):damage
 b.hp=Math.max(0,b.hp-loss);b.flash=6
 gain(f,loss+(special?6:0))
 const guard=b.blocking
 interrupt(b,blocked?'Blockstun':'Hitstun',blocked?(f.id===0?12:7):last?20:14)
 if(blocked)b.blocking=guard
 if(kind===3&&!blocked)b.slow=240
 push(1-p,-q(kind===2?2.7:last?.72:.08))
}
function endRound(p){
 const g=game
 g.victor=p;g.f[p].wins++
 g.phase=g.f[p].wins===2?'Match won':'Round won';g.left=100
}
function next(){
 const g=game
 if(g.phase==='Fatality'||g.phase==='Finish Him!')return endRound(g.victor)
 const won=g.phase==='Match won'
 if(won){
  if(!g.ladder||g.victor===1||g.bout===3){g.winner=g.victor;return}
  g.stage=g.order[++g.bout];g.round=1
 }else g.round++
 g.f=g.f.map((old,p)=>({...fighter(p&&g.ladder?g.stage:old.id,p,!!(p&&g.ladder&&g.bout===3)),wins:won?0:old.wins}))
 g.clock=5940;g.phase='Fight';g.victor=null
}
function step(batch){
 const g=game
 if(g.winner!=null)return batch.map(()=>false)
 g.tick++
 const accepted=batch.map(({player,command:c})=>command(player,c))
 if(g.phase!=='Fight'){
  if(g.phase==='Finish Him!')advance(g.victor,[])
  if(--g.left<=0)next()
  return accepted
 }
 const hits=[]
 for(let p=0;p<2;p++){
  const f=g.f[p]
  if((5940-g.clock)%(f.max===125?48:60)===0)gain(f,1)
  if(g.clock%12===0)f.guard=Math.min(100,f.guard+1)
  advance(p,hits)
 }
 g.shots=g.shots.filter(s=>projectile(s,hits))
 hits.forEach(strike)
 g.pools=g.pools.filter(h=>{
  if(h.left%15===0)for(const f of g.f)if(!f.y&&Math.abs(f.x-h.x)<=q(1.15))f.hp=Math.max(0,f.hp-2)
  return --h.left>0
 })
 const [a,b]=g.f
 g.clock--
 if(!a.hp||!b.hp||!g.clock){
  g.shots=[];g.pools=[]
  const p=a.hp===b.hp?(g.round+g.stage)%2:Number(b.hp>a.hp)
  if(g.f[p].wins===1&&!g.f[1-p].hp&&g.f[p].hp){
   g.phase='Finish Him!';g.left=240;g.victor=p
   g.f.forEach((f,i)=>{interrupt(f,i===p?'Neutral':'Dazed',0);f.y=f.air=0})
  }else endRound(p)
 }
 return accepted
}
function getPlayerView(player){
 const {tick,phase,left,round,clock,stage,bout,ladder,victor,winner,f,shots,pools}=game
 const v=victor==null?null:f[victor]
 return {player,tick,phase,left,round,clock,stage,bout,ladder,victor,winner,distance:gap()/Q,
  inRange:phase==='Finish Him!'&&gap()<=ranges[v.id],ending:v?endings[v.id]:'',
  fighters:f.map(({id,x,y,hp,max,meter,guard,wins,state,pose,slow,flash})=>({id,name:names[id],x:x/Q,y:y/Q,hp,max,meter,guard,wins,state,pose,slow,flash})),
  shots:shots.map(({kind,x,y,p,ex})=>({kind,x:x/Q,y:y/Q,p,ex})),pools:pools.map(({x,left})=>({x:x/Q,left}))}
}
