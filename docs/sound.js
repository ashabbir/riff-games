// The host owns the mix. Downloaded renderers never need access to it.
const sound=(()=>{
 const toggle=document.getElementById('sound')
 let ctx,bus,timer,previous,muted=localStorage.getItem('arcade-muted')==='yes'
 function apply(){
  toggle.textContent=muted?'Sound off':'Sound on'
  toggle.setAttribute('aria-pressed',String(!muted))
  if(bus)bus.gain.setTargetAtTime(muted||document.hidden?0:.65,ctx.currentTime,.01)
 }
 function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext()
   bus=ctx.createGain()
   bus.connect(ctx.destination)
   apply()
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }
 for(const event of ['keydown','pointerdown','click'])document.addEventListener(event,unlock,true)
 document.addEventListener('visibilitychange',apply)
 function note(hz,end=hz,length=.18,type='sine',volume=.24,delay=0){
  if(!ctx||muted||document.hidden)return
  const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain()
  o.type=type
  o.frequency.setValueAtTime(hz,t)
  o.frequency.exponentialRampToValueAtTime(end,t+length)
  g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(volume,t+.006)
  g.gain.exponentialRampToValueAtTime(.0001,t+length)
  o.connect(g).connect(bus)
  o.start(t);o.stop(t+length)
 }
 function stop(){
  clearInterval(timer)
  previous=null
  if(bus){
   bus.disconnect()
   bus=ctx.createGain()
   bus.connect(ctx.destination)
   apply()
  }
 }
 function start(theme){
  unlock();stop()
  const [base,beat,pattern]=[
   [110,310,[0,7,12,15,10,7,3,7]],
   [98,240,[0,12,7,10,0,5,8,12]],
   [147,460,[0,4,7,14,12,9,7,4]],
   [82,400,[0,7,12,14,3,10,7,5]],
   [73,200,[0,12,0,7,3,15,10,7]]
  ][theme]
  let i=0
  function pulse(){
   const f=base*2**(pattern[i]/12)
   note(f,f,beat/550,'triangle',.11)
   if(i%4===0)note(base*2,base/2,.26,'sine',.2)
   if(i%4===3)note(f*3,f*3,.32,'sine',.05)
   i=(i+1)%8
  }
  pulse();timer=setInterval(pulse,beat)
  note(330,660,.32)
 }
 function finish(win){
  stop()
  ;(win?[392,494,587,784]:[294,220,147]).forEach((f,i)=>note(f,f,.45,'triangle',.35,i*.105))
 }
 function match(view){
  const old=previous
  previous=view
  if(!old||view.tick<=old.tick)return
  if(view.fighters){
   if(view.fighters.some((f,i)=>f.hp<old.fighters[i].hp))note(230,38,.24,'triangle',.55)
   else if(view.phase!==old.phase)note(660,330,.5)
   else if(view.fighters.some((f,i)=>f.pose!==old.fighters[i].pose))note(160,420,.09,'triangle')
  }else if(view.used>old.used)note(440,880)
  else if(view.minerals>old.minerals)note(760,960,.12,'sine',.12)
  if(view.shots?.length>old.shots?.length)note(680,80,.16,'sawtooth',.09)
 }
 toggle.onclick=()=>{muted=!muted;localStorage.setItem('arcade-muted',muted?'yes':'no');apply();note(520,780)}
 apply()
 return {start,stop,note,finish,match}
})()
