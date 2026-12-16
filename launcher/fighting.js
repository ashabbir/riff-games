const fighting=()=>pack?.meta.id==='core.billionaire-wars'
const isLadder=()=>fighting()&&$('mode').value==='local'&&$('format').selectedIndex===1
function formatFight(){
 const ladder=isLadder()
 $('fightClock').disabled=$('mode').value!=='local'
 $('format').disabled=$('mode').value!=='local'
 if($('format').disabled)$('format').selectedIndex=0
 $('secondPick').hidden=ladder
 $('mapLabel').hidden=ladder||!pack.meta.maps?.length
 const boss=$('fighter0').options[3]
 if(boss)boss.disabled=ladder&&!localStorage.getItem('riff-wars-cleared')
 if(boss?.disabled&&boss.selected)$('fighter0').selectedIndex=0
}
function fightOptions(){
 return {fighters:[0,1].map(p=>$('fighter'+p).selectedIndex),ladder:isLadder()}
}
function fightDelay(v){
 return v.ladder&&v.bout===3?150:[950,525,300,150][$('difficulty').selectedIndex]
}
function fightBot(v){
 const f=v.fighters[v.player],r=v.fighters[1-v.player],d=v.distance
 const approach={action:'approach_and_pressure',style:v.tick%3?'dash':'jump_in'}
 if(v.phase==='Finish Him!')return v.victor===v.player?[v.inRange?{action:'trigger_fatality'}:approach]:[]
 if(v.phase!=='Fight')return []
 const hard=fightDelay(v)<=300
 if(f.state==='Hitstun'&&f.meter>=50&&hard)return [{action:'defend',guard:'combo_breaker'}]
 if(f.state!=='Neutral')return []
 if(hard&&v.pools.some(h=>Math.abs(h.x-f.x)<1)&&d<2)return [{action:'retreat_and_space',distance:'full_backdash'}]
 if(hard&&v.shots.some(s=>s.p!==v.player&&Math.abs(s.x-f.x)<3))return [{action:'defend',guard:r.id===3?'crouch_block':'stand_block'}]
 if(d>1.55&&(v.tick%4===0||hard&&f.id===3))return [{action:'use_special',variant:f.meter>=50?'ex_meter':'normal'}]
 if(d>1.55)return [approach]
 const height=hard?(r.pose==='Crouch guard'?'overhead':'low'):['low','high','low','overhead'][v.tick%4]
 return [{action:'execute_combo',height}]
}
const controls=[
 ['KeyA','KeyD','KeyW','KeyJ','KeyK','KeyL','KeyS','KeyX','KeyU','KeyI','KeyO','KeyF'],
 ['ArrowLeft','ArrowRight','ArrowUp','Digit1','Digit2','Digit3','ArrowDown','Digit0','Digit4','Digit5','Digit6','Enter']
]
function fightInput(seat,i){
 const p=players.length===1?selected:seat,a=agents[p]
 if(!a||!(a.provider==='Human'||a.paused))return
 const action=i===0?'retreat_and_space':i<3?'approach_and_pressure':i<6?'execute_combo':i<8||i===10?'defend':i<10?'use_special':'trigger_fatality'
 const field=['distance','style','style','height','height','height','guard','guard','variant','variant','guard'][i]
 const value=['full_backdash','dash','jump_in','high','low','overhead','stand_block','crouch_block','normal','ex_meter','combo_breaker'][i]
 dispatch(p,[field?{action,[field]:value}:{action}])
}
window.addEventListener('keydown',e=>{
 if(!fighting()||phase!=='PLAYING'||e.metaKey||e.ctrlKey||e.altKey)return
 if(e.code==='Escape')return mainMenu()
 controls.forEach((keys,p)=>{
  const i=keys.indexOf(e.code.replace('Numpad','Digit'))
  if(i<0)return
  e.preventDefault()
  if(!e.repeat||i===6||i===7)fightInput(p,i)
 })
})
const held=new Map()
function padsLoop(){
 requestAnimationFrame(padsLoop)
 if(!fighting()||phase!=='PLAYING')return
 for(const pad of navigator.getGamepads()){
  if(!pad||pad.index>1)continue
  ;[14,15,12,0,1,2,6,7,3,4,5,9].forEach((button,i)=>{
   const key=pad.index*20+i
   if(!pad.buttons[button]?.pressed)held.delete(key)
   else if(!held.has(key)||[6,7].includes(i)&&performance.now()-held.get(key)>250){
    fightInput(pad.index,i);held.set(key,performance.now())
   }
  })
 }
}
requestAnimationFrame(padsLoop)
