(()=>{
 const games=[
  ['Halo Drift','#75ebdc','REFLEX','Reverse direction to catch gold. Dodge red spikes.'],
  ['Cloudline','#ffab79','TIMING','Drop each floor onto the tower. Perfect drops restore width.'],
  ['Bloom Circuit','#c7acff','PUZZLE','Open every flower. Tapping flips it and its four neighbors.']
 ]
 const root=document.getElementById('arcade'),dialog=document.createElement('dialog')
 dialog.className='arc'
 dialog.innerHTML='<div><button id="arcExit">← Exit</button><b></b><button id="arcAudio"></button></div><canvas width="600" height="600" tabindex="0"></canvas><p></p><div><output></output><button id="arcRetry">Restart</button></div>'
 document.body.append(dialog)
 const canvas=dialog.querySelector('canvas'),c=canvas.getContext('2d'),tau=Math.PI*2
 const audio=document.getElementById('sound'),audioButton=dialog.querySelector('#arcAudio')
 audioButton.onclick=()=>{audio.click();audioButton.textContent=audio.textContent;canvas.focus()}
 dialog.querySelector('#arcExit').onclick=()=>dialog.close()
 dialog.querySelector('#arcRetry').onclick=()=>openGame(mode)
 let mode,tint,score,end,frame,last,state
 function circle(g,x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=color;g.fill()
 }
 function flower(g,x,y,r,color){
  for(let i=0;i<6;i++)circle(g,x+Math.cos(i*tau/6)*r*.55,y+Math.sin(i*tau/6)*r*.55,r*.39,color)
  circle(g,x,y,r*.32,'#ffda70')
 }
 function card([name,color,genre],id){
  const b=document.createElement('button')
  b.style.setProperty('--tint',color)
  b.innerHTML='<small>0'+(id+1)+' / '+genre+'</small><canvas width="480" height="260"></canvas><strong>'+name+'</strong>Play now ↗'
  const g=b.querySelector('canvas').getContext('2d')
  g.translate(240,130)
  const ink='#12192c'
  if(id===0){
   g.rotate(-.4)
   for(let i=0;i<3;i++){
    g.beginPath();g.ellipse(0,0,168-i*27,80-i*14,0,0,tau);g.strokeStyle=ink;g.lineWidth=4;g.stroke()
   }
   circle(g,0,0,55,ink);circle(g,142,-43,27,'#fff6cd');circle(g,-113,60,16,ink)
  }else if(id===1){
   for(let i=0;i<6;i++){
    const x=[-110,-90,-90,-75,-75,-16][i]
    g.fillStyle=i===5?'#fff5ca':ink;g.fillRect(x,87-i*40,182-i*9,33)
    g.fillStyle=color
    for(let j=0;j<5;j++)g.fillRect(x+10+j*25,97-i*40,12,12)
   }
  }else for(let i=-1;i<=1;i++)flower(g,i*120,Math.abs(i)*42-22,i?57:87,i?ink:'#fff5dc')
  b.onclick=()=>openGame(id)
  root.append(b)
 }
 games.forEach(card)
 function filterGames(){
  const term=document.getElementById('search')?.value.toLowerCase().trim()||''
  const filter=document.getElementById('filter')?.value||'All games'
  Array.from(root.children).forEach((b,i)=>{
   b.hidden=!['All games','Arcade','2D'].includes(filter)||!games[i].join(' ').toLowerCase().includes(term)
  })
  root.hidden=!root.querySelector('button:not([hidden])')
 }
 window.filterArcade=filterGames
 function flip(i){
  for(const j of [i,i-4,i+4,i%4?i-1:-1,i%4<3?i+1:-1])
   if(j>=0&&j<16)state.cells[j]=!state.cells[j]
 }
 function openGame(id){
  cancelAnimationFrame(frame)
  mode=id;tint=games[id][1];score=0;end=''
  dialog.querySelector('b').textContent=games[id][0]
  dialog.querySelector('p').textContent=games[id][3]+(id===2?' Use arrows and Space or tap.':' Tap or press Space.')
  audioButton.textContent=audio.textContent
  state={angle:0,dir:1,target:2,spike:4,x:0,floors:[{x:185,w:230}],cursor:0,cells:Array(16).fill(true)}
  if(id===2){
   // Scramble by legal moves so every board is solvable.
   do{for(let i=0;i<16;i++)if(Math.random()<.4)flip(i)}while(state.cells.every(Boolean))
  }
  if(!dialog.open)dialog.showModal()
  canvas.focus();sound.start(id);last=performance.now();loop(last)
 }
 dialog.onclose=()=>{cancelAnimationFrame(frame);sound.stop()}
 function finish(win){
  end=win?'Garden complete!':mode?'Tower complete':'Orbit lost'
  sound.finish(win)
 }
 function action(){
  if(end)return openGame(mode)
  const s=state
  if(mode===0){
   s.dir*=-1;sound.note(300,520,.12)
  }else if(mode===1){
   const top=s.floors.at(-1),offset=s.x-top.x
   if(Math.abs(offset)>=top.w)return finish(false)
   const perfect=Math.abs(offset)<10
   const w=perfect?Math.min(230,top.w+12):top.w-Math.abs(offset)
   const x=perfect?Math.min(top.x,600-w):Math.max(s.x,top.x)
   s.floors.push({x,w});if(s.floors.length>12)s.floors.shift()
   score++;s.dir=score%2?-1:1;s.x=s.dir<0?600-w:0
   sound.note(120,55,.23,'triangle',.45)
   sound.note(330*2**((score%12)/12),perfect?990:440,.36)
  }else{
   flip(s.cursor);score++
   sound.note(260*2**(s.cursor/12),state.cells[s.cursor]?880:220,.32)
   if(s.cells.every(Boolean))finish(true)
  }
 }
 canvas.onpointerdown=e=>{
  const r=canvas.getBoundingClientRect()
  if(mode===2&&!end){
   const x=Math.floor(((e.clientX-r.left)*600/r.width-40)/130)
   const y=Math.floor(((e.clientY-r.top)*600/r.height-40)/130)
   if(x<0||x>3||y<0||y>3)return
   state.cursor=y*4+x
  }
  action()
 }
 canvas.onkeydown=e=>{
  if(e.repeat)return
  if(e.code==='Space'){e.preventDefault();action()}
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.code]
  if(delta&&mode===2){e.preventDefault();state.cursor=(state.cursor+delta+16)%16;sound.note(440,370,.07)}
 }
 function orbit(s,dt){
  s.angle+=dt*s.dir*Math.min(4,1.12+score*.14)
  const near=a=>Math.cos(a-s.angle)>.987
  if(near(s.spike))finish(false)
  else if(near(s.target)){
   score++;sound.note(520,1040,.28)
   s.target=s.angle+s.dir*(1.8+Math.random()*2.6)
   s.spike=s.angle+s.dir*(Math.random()<.5?.95:-.95)
  }
  c.translate(300,300)
  for(let i=0;i<96;i++)circle(c,211*Math.cos(i*tau/96),211*Math.sin(i*tau/96),2,'#67899e')
  circle(c,0,0,124,'#1b3144');circle(c,-22,-24,90,'#233e51')
  for(let i=14;i>=0;i--){
   const a=s.angle-s.dir*i*.033
   c.globalAlpha=1-i/15;circle(c,211*Math.cos(a),211*Math.sin(a),16-i,tint)
  }
  c.globalAlpha=1
  circle(c,211*Math.cos(s.target),211*Math.sin(s.target),18,'#ffda70')
  c.translate(211*Math.cos(s.spike),211*Math.sin(s.spike))
  for(let i=0;i<4;i++){c.rotate(tau/8);c.fillStyle='#ff526a';c.fillRect(-5,-25,10,50)}
 }
 function tower(s,dt){
  const w=s.floors.at(-1).w
  s.x+=dt*s.dir*Math.min(540,150+score*18)
  if(s.x<0||s.x>600-w){s.dir*=-1;s.x=Math.max(0,Math.min(600-w,s.x))}
  for(let i=0;i<15;i++){
   const h=30+(i*73)%170
   c.fillStyle='#233049';c.fillRect(i*42,600-h,40,h)
  }
  const floor=(x,w,i,color)=>{
   const y=550-i*40
   c.fillStyle=color;c.fillRect(x,y,w,38)
   c.fillStyle='#18243c'
   for(let j=8;j<w-15;j+=24)c.fillRect(x+j,y+10,13,18)
  }
  s.floors.forEach(({x,w},i)=>floor(x,w,i,i%2?tint:'#ff795a'))
  floor(s.x,w,s.floors.length,'#fff2c6')
 }
 function garden(s){
  s.cells.forEach((on,i)=>{
   const x=105+i%4*130,y=105+Math.floor(i/4)*130
   circle(c,x,y,61,i===s.cursor?'white':'#33405a')
   circle(c,x,y,57,'#202c44')
   if(on)flower(c,x,y,50,tint)
   else circle(c,x,y,16,'#536184')
  })
 }
 function label(value,y,size){
  c.fillStyle='white';c.font='bold '+size+'px system-ui';c.textAlign='center';c.fillText(value,300,y)
 }
 function loop(now){
  const dt=document.hidden?0:Math.min(.04,(now-last)/1000)
  last=now
  c.fillStyle='#111b31';c.fillRect(0,0,600,600)
  for(let i=1;i<90;i++)circle(c,i*137%600,i*i*17%600,i%3*.7,'#61768b')
  c.save();[orbit,tower,garden][mode](state,end?0:dt);c.restore()
  if(mode===0)label(score,324,72)
  dialog.querySelector('output').textContent=['Stars','Floors','Moves'][mode]+'  '+score
  if(end){
   c.fillStyle='#070d20dd';c.fillRect(0,0,600,600)
   label(end,270,44);label('Tap to play again',340,25)
  }else frame=requestAnimationFrame(loop)
 }
})()
