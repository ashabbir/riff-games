// Inked 2D cutouts, joint animation and a full-screen shader pass.
const T=globalThis.THREE, ink='#0a0920',white='#fff7da'
const stages=['THE LAUNCHPAD','THE SERVER CAGE','THE MEGA-WAREHOUSE','THE FAB']
const palette=['#ff6336','#baff2d','#ffcb39','#36ffca']
const {sin,cos,PI,abs,min,max}=Math
let c,ctx,canvas,hud,renderer,scene,camera,screen,view,raf,art,W=1200,H=760,ground=615,scale,center,background,lastStage
const paths=new Map()
function path(s,fill,line=ink,width=4){
 if(!paths.has(s))paths.set(s,new Path2D(s))
 const p=paths.get(s)
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p)}
}
function poly(points,fill,line,width=3){
 c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 c.closePath();c.fillStyle=fill;c.fill()
 if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
}
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function oval(x,y,w,h,col,line,width=3){
 c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI)
 if(col){c.fillStyle=col;c.fill()}
 if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
}
function at(x,y,angle=0,sx=1,sy=sx){c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy)}
function pop(){c.restore()}
function light(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
 rect(x-r,y-r,2*r,2*r,g)
}
function grad(y,h,...colors){
 const g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function label(text,x,y,size,color=white,align='center'){
 c.font='italic 1000 '+size+'px Arial';c.textAlign=align;c.fillStyle=color;c.fillText(text,x,y)
}
function backdrop(k){
 lastStage=k
 background=document.createElement('canvas');background.width=1800;background.height=900
 const old=c;c=background.getContext('2d')
 const col=palette[k]
 rect(0,0,1800,650,grad(0,620,...[['#171333','#b04066','#ffb167'],['#090928','#213481','#1fcec8'],['#181031','#80345e','#ff9c5a'],['#090c26','#09526b','#76ffda']][k]))
 if(k===0){
  light(915,350,410,'#ffb24baa');oval(915,350,156,156,'#fff3bc')
  for(let j=0;j<11;j++)rect(740,373+j*13,360,j*.9,'#f08864')
  for(let i=0;i<36;i++){
   const x=(i*733)%1900-90,y=110+(i*97)%370
   poly([x,y,x+250,y-9,x+100,y-15,x+54,y-31], '#ffddd732')
  }
  for(const x of [395,1150,1480]){
   at(x,525)
   path('M-34 0L-32-285Q-29-355 0-391Q33-341 32-285L35 0Z','#f6c7ad','#40213e',6)
   path('M0-380Q28-286 0 0H33V-280Z','#97627c',null)
   rect(-33,-215,67,36,'#362039');rect(-35,-86,72,67,'#39213d')
   for(let j=0;j<7;j++)rect(-86,-300+j*45,52,6,'#39213d')
   pop()
  }
 }else if(k===3){
  for(let i=0;i<5;i++){
   oval(900,312,305-i*34,305-i*34,null,i%2?'#53ffdda8':'#08233d',i%2?3:16)
  }
  for(let i=0;i<48;i++){
   at(900,312,i*PI/24);rect(-3,-300,6,26,col);pop()
  }
 }else{
  for(let x=0;x<1800;x+=152){
   rect(x,0,143,560,'#151830')
   for(let i=0;i<14;i++){
    const y=i*41
    rect(x+5,y,133,36,k===1?'#213455':'#9b5453')
    if(k===1){
     for(let j=0;j<12;j++)rect(x+10+j*10,y+6,4,23,(j+i+x)%7?'#101c3b':'#43efda')
     rect(x+9,y+32,70,2,'#6cbaff')
    }else{
     rect(x+57,y,22,36,'#c77b62');rect(x+11,y+12,29,14,'#f4bd7d')
     rect(x,y+34,150,9,'#462341')
    }
   }
   rect(x,0,4,556,k===1?'#4796c6':'#ff9d44')
  }
  rect(0,0,1800,580,k===1?'#13144470':'#2d104475')
  if(k===1)for(let x=-550;x<2000;x+=54){
   poly([x,0,x+3,0,x+505,550,x+502,550],'#06122692')
   poly([x+500,0,x+503,0,x+3,550,x,550],'#06122692')
  }
 }
 for(let i=0;i<46;i++){
  const x=i*43-40,y=436+(i*113)%89
  rect(x,y,49,144,'#18122f');rect(x+5,y-16,4,21,'#201938')
  for(let j=0;j<5;j++)rect(x+j*8,y+7,4,4,j%3?'#87647e':col)
 }
 for(const x of [65,315,605,1260,1555,1710]){
  rect(x,0,13,571,'#15152b');rect(x+55,0,10,571,'#15152b')
  for(let j=0;j<10;j++){
   const y=j*60
   poly([x,y,x+8,y,x+60,y+54,x+60,y+62], '#181731')
   rect(x,y,62,4,ink)
  }
  rect(x+61,120,4,290,col);light(x+62,250,87,col+'44')
 }
 rect(0,490,1800,12,ink);rect(0,490,1800,3,col)
 rect(0,547,1800,353,grad(547,300,'#14122c','#343451','#0b0a20'))
 for(let x=-500;x<2300;x+=105){
  poly([x,550,x+2,550,x*2-897,900,x*2-902,900],'#08091c')
  rect(x,560,72,5,col)
 }
 for(const y of [583,610,660,750,860]){rect(0,y,1800,5,ink);rect(0,y+5,1800,1,'#8784a0')}
 for(let i=0;i<220;i++)rect((i*379)%1800,569+(i*67)%280,5+i%38,1,'#ccbadd28')
 c=old
}
function stage(v,t){
 const k=v.stage,col=palette[k]
 if(k!==lastStage)backdrop(k)
 const shift=-(center-6)*34
 rect(0,0,W,H,'#121024')
 c.drawImage(background,-300+shift,ground-615)
 for(let i=0;i<70;i++){
  const x=(i*971+1800+shift+t*(.2+i%3*.27))%1500-150,y=ground-((t*(.6+i%5*.21)+i*173)%660)
  rect(x,y,2+i%4,2,col+'a0')
 }
 if(k===2)for(let j=0;j<13;j++)rect(j*110-t*1.7%110,ground-80,84,7,'#ffc34e')
 if(k===3)for(let j=0;j<6;j++){
  at(600+shift,ground-303,t*.008+j*PI/3)
  rect(-40,-177,80,6,'#91ffdf');pop()
 }
}
const faces=['#f49466','#b96646','#83503e','#e7a288']
function head(id,t,hit){
 const skin=faces[id],col=palette[id]
 path('M-27-7L-22-38Q-7-53 23-37L29-18L39-7L31-4L30 8L20 24L-4 20L-23 3Z',skin)
 path('M-22-26L12-23L1-4L18 17L-3 17L-21 0Z','#602c44',null)
 path('M8-16L29-13L19-7L11-10Z',white,ink,2)
 rect(21,-14,4,6,ink)
 path('M5-22L31-16L9-16Z',ink,null)
 if(id===0){
  path('M-22-5L-39-14L-27-19L-48-39L-18-35L-32-54L-9-46L-14-63L14-48L39-52L25-30L-7-26L-15-3Z','#382031')
  path('M-28-36L0-38L-10-46L26-41L6-34Z','#eb7e51',null)
  path('M-16-7L6 6L31 1L29 18L13 34L-8 25Z','#361f32')
  path('M9 7L28 5L23 11Z',white,null)
 }else if(id===1){
  path('M-25-3L-42-23L-25-24L-38-48L-13-41L-16-61L1-49L16-60L33-43L25-30L-9-24Z','#171635')
  path('M-26-42L-1-38L23-51L14-37L-3-33Z',col,null)
  path('M-31-30L27-35L30-28L-26-19Z',col,ink,2)
  for(let j=0;j<2;j++)poly([-24,-24,-64,-26+sin(t*.16)*8,-115,-14-j*29+sin(t*.18)*11,-60,-17,-22,-18],col,ink,2)
  path('M10 6L30 3',null,ink,3)
 }else if(id===2){
  path('M-24-12Q-47-48-16-55Q4-73 25-48Q46-48 32-29Q14-23 6-35L-13-18Z','#282044')
  path('M-25-41Q-5-59 15-45L-6-47Z','#9b73ce',null)
  path('M1-5Q19 4 34-5Q28 24 13 13Z',white,ink,3)
  path('M7 4L31 4',null,ink,1.5)
 }else{
  path('M-21 3L-46-12L-32-17L-56-42L-25-38L-35-60L-6-48L7-61L43-44L23-24L3-35L-14-25Z','#e4f4fd')
  path('M-35-37L-8-30L-13-7L-29-19Z','#5e78a2',null)
  path('M-18-21L35-18L27-5L8-6L3-14L-18-16Z',col,ink,3)
  path('M11 8L28 6',null,ink,3)
 }
 oval(-14,-5,6,9,skin,ink,2)
 if(hit)path('M8-12L26-9',null,ink,4)
}
function limb(x,y,X,Y,r,base,shade,edge){
 const length=Math.hypot(X-x,Y-y)
 at(x,y,Math.atan2(y-Y,x-X)+PI/2,r/24,length/90)
 path('M-23 1Q-24-18-5-21Q19-24 24-2Q29 18 19 42L15 90Q2 105-14 92L-21 49Q-30 18-23 1Z',base,ink,4)
 path('M-21-5Q-23 20-2 29L-14 36L8 51L-2 55L5 91L-12 89L-19 46Z',shade,null)
 path('M3-17Q24-10 22 13L15 28L15 7Z',edge,null)
 path('M-15 65L7 70L-15 59Z',ink,null)
 pop()
}
function boot(x,y,angle,col){
 at(x,y,angle)
 path('M-17-24L13-24L24-9L50 1Q58 7 53 15L-18 15Z','#252743')
 path('M-15 8L55 7L53 15L-16 15Z',col,ink,2)
 path('M-9-14L17-17L26-6L3-3Z','#8889ab',null)
 pop()
}
function hand(x,y,theta,col){
 at(x,y,theta)
 path('M-19-12L-3-24L19-22L26-12L24 6L12 16L-13 14Z',col)
 path('M-13-9L6-12L13 0L-4 5L-9 14L-18 12Z','#482747',ink,2)
 path('M-1-19L17-19L21-11L14-13L1-12Z',white,null)
 pop()
}
// Smooth the drawing only. Combat positions always come from the current snapshot.
const joints=[{},{}]
let dt=1,lastTime=0
function fighter(f,p,v,t){
 function tween(key,to,rate=.42){
  const old=joints[p][key]??to
  return joints[p][key]=to+(old-to)*Math.pow(1-rate,dt)
 }
 const id=f.id,col=palette[id],skin=faces[id],coat=['#454164',skin,'#813bb2','#263651'][id]
 const s=scale/165,dir=p?-1:1,walk=['Walk','Retreat'].includes(f.pose),hit=f.state==='Hitstun',block=f.pose.includes('guard')||f.pose==='Guard'||f.state==='Blockstun'
 const strike=f.state==='Active',wind=f.state==='Startup',low=f.pose==='low',high=f.pose==='overhead',hurt=f.flash>0
 const b=sin(t*.105+p),step=walk?sin(t*.36):0,jump=f.y>.01
 const end=v.phase==='Fatality',winner=end&&v.victor===p,u=1-v.left/144,loser=end&&!winner
 const style=end?v.fighters[v.victor].id:-1
 let x=world(f.x)
 if(winner&&id===0)x+=dir*scale*(v.distance+.85)*min(1,u*1.9)
 if(winner&&id===1)x+=dir*scale*(v.distance-.48)*min(1,u*2)
 oval(x,ground,112*s,14*s,'#090621b0')
 if(loser&&u>.62&&style===3)return
 at(x,ground-f.y*scale,0,s*dir,s)
 if((loser&&u>.57&&style!==3)||(!f.hp&&v.phase.endsWith('won'))){
  c.translate(-30,-44);c.rotate(-1.46)
 }
 const crouch=f.pose==='Crouch guard'||low&&wind||winner&&id===1&&u<.38
 const hip=tween("hip",-161+b*4+(crouch?56:0)+(walk?abs(step)*10:0)+(jump?18:0))
 const bodyX=tween("torso",hit?-17:wind?-10:strike?30:step*8,strike?.78:.38)
 const kick=strike&&low
 const cloth=['#393654','#752343','#382757','#1d2943'][id]
 function leg(front){
  const d=front?1:-1,k=front&&kick
  const foot=tween("foot"+d,k?206:d*(84+step*47)+(jump?d*9:0),k?.82:.52)
  const y=tween("ankle"+d,k?-95:jump?(front?-82:-38):-15-(walk?max(0,d*cos(t*.36))*48:0),k?.85:.52)
  const knee=k?110:(foot+bodyX)*.5+36+(crouch?24:0),ky=k?-125:(hip+y)*.5-13-(jump?25:0)
  limb(bodyX+d*15,hip,knee,ky,33,cloth,'#17152e',front?col:'#856582')
  limb(knee,ky,foot,y,23,id===1?skin:cloth,'#17152e',front?'#9287bb':'#513d67')
  at(knee,ky);path('M-19-9L12-19L24-7L12 14L-8 16Z',id===1?skin:'#36395a',ink,3)
  path('M-11-8L13-16L18-10Z',col,null);pop()
  boot(foot,y,k?-.38:jump?.32:0,col)
 }
 leg(false);leg(true)
 const lean=tween('lean',hit?-.42:f.state==='Dazed'?.23*sin(t*.12):wind?-.22:strike?.37:walk?.28:.1+.035*b,strike?.75:.35)
 at(bodyX,hip,lean,id===0?1.14:1,1)
 if(id===3)for(let i=0;i<2;i++){
  at(-75-i*19,-112+i*77+sin(t*.1+i)*9,t*.22)
  oval(0,0,35,35,ink,col,3)
  for(let j=0;j<6;j++){c.rotate(PI/3);path('M0 0Q-6-25 12-29L19-19Q4-11 0 0','#7495b0',null)}
  oval(0,0,8,8,col);pop()
 }
 function arm(front){
  const d=front?1:-1,attack=(strike&&!low||winner)&&front
  const ax=front?-28:28,ay=-112
  let hx=front?39:99,hy=front?-120:-157
  if(id===1){hx-=10;hy-=16}
  if(id===2&&!front){hx+=22;hy+=38}
  if(block){hx=front?51:65;hy=front?-173:-138}
  if(wind&&front){hx=-65;hy=high?-222:-75}
  if(attack){hx=155;hy=high?-163:-112}
  if(hit){hx=-35-d*48;hy=-60}
  if(id===0&&front&&!attack&&!wind){hx=36;hy=-68}
  hx+=sin(t*.117+d)*5;hy+=cos(t*.13+d)*5
  hx=tween('hx'+d,hx,attack?.81:.38)
  hy=tween('hy'+d,hy,attack?.81:.38)
  const ex=attack?64:(ax+hx)/2-14,ey=attack?hy+12:max(ay,hy)+62
  limb(ax,ay,ex,ey,id===0?31:25,id===1?skin:coat,id===1?'#6d2941':'#221c3e',col)
  limb(ex,ey,hx,hy,21,id===1?skin:'#403855',id===1?'#763441':'#17152c',col)
  if(id===0&&front){
   at(hx,hy,attack?.03:-.32+b*.06)
   path('M18-20L134-17Q158 0 135 17L17 20Z','#cddaea',ink,6)
   for(let i=0;i<12;i++)for(const a of [-1,1])poly([30+i*9,a*16,39+i*9,a*16,37+i*9,a*23],ink)
   rect(20,-5,111,10,'#485776')
   for(let i=0;i<5;i++)rect(29+i*19+t*2%19,-3,9,6,col)
   path('M-25-25L21-31L46-16L40 25L-29 23Z',col)
   path('M-16-20L3-45L24-46L34-25',null,ink,9);pop()
  }
  hand(hx,hy,attack?.48:-.45,col)
 }
 arm(false)
 path('M-29 7L-42-65Q-84-128-34-143L-14-151L21-149Q71-139 58-94L35-38L30 9Z',coat)
 path('M-32-135L-13-103L-18-85L11-72L-12-71L7-49L-5-42L5-4L-26 0L-38-68L-52-103Z',id===1?'#783344':'#201933',null)
 path('M-43-123Q-31-148 10-141L-11-132Z',col,null)
 if(id===1){
  path('M-19-96Q7-83 21-95L24-114L27-94L54-100M22-85L18-27M-4-68L17-64L37-74M-6-47L16-43L31-49',null,'#64263b',4)
  path('M-4-122L15-114L21-106L-9-112Z','#ffab69',null)
 }else{
  path('M-28-152L4-123L28-147L42-127L19-40L-3-92Z',id===2?white:'#151629')
  path('M-45-160L-6-136L17-61L-22-105L-15-111Z',col)
  path('M41-151L29-130L16-67L54-118L45-120Z',col)
  if(id===2)path('M5-126L19-124L16-112L26-77L14-63L7-110Z','#ff4c6a',ink,2)
 }
 path('M-32-19L33-23L35-3L-32 4Z',ink)
 path('M-5-18L19-20L20-5L-3-4Z',col,ink,2)
 if(!(loser&&style===1&&u>.56)){
  at(10,-173+b*3,hit?-.36:wind?-.12:.04)
  head(id,t,hit);pop()
 }
 arm(true);pop();pop()
 if(hurt){
  const r=(7-f.flash)*12
  at(x+dir*35*s,ground-221*s,0,s)
  light(0,0,130,'#ffb534bb')
  for(let i=0;i<14;i++){c.rotate(2.4);poly([r,0,r+24+(i%4)*16,4,r,8],i%2?white:'#ffad28')}
  pop()
 }
 if(strike&&!low){
  at(x,ground-240*s,0,s*dir,s)
  path('M10-100Q206-97 244 18Q187-70 10-100',col,null)
  path('M75-78Q217-56 247 39Q203-41 75-78',white,null);pop()
 }
}
function world(x){return W/2+(x-center)*scale}
function effects(v,t){
 const uni=screen.uniforms
 uni.wave.value.set(-5,-5);uni.heat.value=-5
 for(const a of v.shots){
  const x=world(a.x),y=ground-a.y*scale
  at(x,y,0,scale/165*(a.p?-1:1),scale/165)
  light(0,0,92,palette[a.kind%4]+'99')
  if(a.kind===0){
   c.rotate(t*.12);path('M-48-16H48Q45 33 0 33Q-45 29-48-16Z',white)
   path('M-28-17V-38Q-25-57-7-46L-4-34',null,'#cadfff',8)
  }else if(a.kind===1){
   for(let i=0;i<12;i++)oval(-i*11,8*sin(t*.4+i),17-i,13-i*.8,i%2?white:'#baff21')
  }else if(a.kind===2){
   uni.wave.value.set(x/W,1-y/H)
   for(let i=0;i<4;i++){c.translate(-27,0);path('M-18-102Q63 0-18 102Q40 0-18-102','#ffef71',null)}
  }else if(a.kind===3){
   uni.heat.value=x/W
   for(let j=0;j<7;j++)poly([-j*19,44,10-j*19,-58+38*sin(j+t*.23),20-j*19,42],j%2?'#ff542b':'#ffca33')
  }else{c.rotate(t*.4);oval(0,0,48,12,'#64ffe6',white)}
  pop()
 }
 if(v.phase!=='Fatality')return
 const target=v.fighters[1-v.victor],id=v.fighters[v.victor].id,u=1-v.left/144
 at(world(target.x),ground,0,v.victor?-1:1,1)
 if(id===3){
  for(let i=0;i<=8;i++){rect(-98+i*24,-405,2,405,'#52ffbbaa');rect(-98,-405+i*50,194,2,'#52ffbb')}
  for(let i=0;i<80;i++)rect(sin(i*4)*105,-(i*53+u*300)%440,9,9,'#58ffc9')
 }else if(id===2){
  c.translate((u-.53)*1900,0)
  path('M-234-30L-239-102L-165-115L-116-189L62-190L146-117L249-94L252-30Z','#dd453c',ink,8)
  path('M-143-119L-104-174L-28-175L-28-119ZM-14-175L54-175L121-119L-14-119Z','#95d0ee')
  rect(-226,-65,467,11,ink);rect(192,-91,47,15,white)
  for(const x of [-148,149]){oval(x,-42,48,48,ink);oval(x,-42,27,27,'#97a4bc')}
 }else light(0,-230,260,'#ff8133bb')
 pop()
}
function draw(v){
 const W=1200,H=600
 ctx.clearRect(0,0,W,H)
 function label(text,x,y,size,align='center',color='white'){
  ctx.fillStyle=color;ctx.textAlign=align;ctx.font='italic 900 '+size+'px Arial';ctx.fillText(text,x,y)
 }
 ctx.fillStyle='#081220dc';ctx.fillRect(0,0,W,99)
 v.fighters.forEach((f,p)=>{
  const x=p?1168:32,d=p?-1:1,a=p?'right':'left',color=p?'#ff9163':'#55f4dc'
  label(f.name.toUpperCase(),x,34,26,a)
  label('◆'.repeat(f.wins),x+d*285,33,19,a,'#ffcf47')
  for(const [y,val,max,h,c] of [[44,f.hp,f.max,19,color],[67,f.guard,100,4,'#eee'],[77,f.meter,100,9,'#68afff']]){
   ctx.fillStyle='#34384c';ctx.fillRect(x,y,d*465,h);ctx.fillStyle=c;ctx.fillRect(x,y,d*465*val/max,h)
  }
  label(f.hp+' HP   /   '+f.meter+' EX',x+d*452,33,15,p?'left':'right',color)
  label((f.state==='Neutral'?'':f.state+' · ')+f.pose+(f.slow?' · SLOW '+Math.ceil(f.slow/60):''),x,125,19,a)
 })
 label(Math.ceil(v.clock/60),600,56,53)
 label('ROUND '+v.round,600,82,17)
 label((v.ladder?'BOUT '+(v.bout+1)+' / 4    •    ':'')+stages[v.stage],600,577,18)
 if(v.phase!=='Fight'){
  const text=v.phase==='Fatality'?v.ending:v.phase==='Finish Him!'?v.phase+'  '+Math.ceil(v.left/60)+'  '+(v.inRange?'★':'→'):v.fighters[v.victor].name+' · '+v.phase
  label(text.toUpperCase(),600,193,44,'center','#ffcf47')
 }
}
function paint(now=0){
 dt=min(3,max(.2,(now-lastTime)*.06));lastTime=now
 raf=requestAnimationFrame(paint)
 if(!view||!canvas.clientHeight||!canvas.clientWidth)return
 const v=view,t=v.tick
 const ratio=canvas.clientHeight/canvas.clientWidth
 H=Math.round(W*ratio)
 if(art.height!==H){
  art.width=hud.width=W;art.height=hud.height=H;renderer.setSize(W,H,false)
  screen.uniforms.image.value.dispose();screen.uniforms.image.value=texture()
 }
 ground=H*.83
 center=(v.fighters[0].x+v.fighters[1].x)/2
 const air=max(...v.fighters.map(f=>f.y))
 const fit=min((H-151)/(v.phase==='Fatality'?2.75:3.08),W/(v.distance+2.9),(ground-H*.18)/(2.51+air))
 scale=scale?min(fit,scale+(fit-scale)*min(1,.16*dt)):fit
 c.lineJoin='round';c.lineCap='round'
 c.save()
 if(v.fighters.some(f=>f.flash>=4))c.translate(sin(t*2)*6,cos(t*3)*3)
 stage(v,t)
 for(const h of v.pools){
  const x=world(h.x)
  oval(x,ground,scale*1.15,12,'#8fff00',white)
  for(let j=0;j<13;j++)oval(x+sin(j*9)*scale,ground-(t+j*19)%36,4,4,'#aaff39')
 }
 v.fighters.forEach((f,p)=>fighter(f,p,v,t))
 effects(v,t);c.restore()
 screen.uniforms.time.value=t/60
 screen.uniforms.image.value.needsUpdate=true
 renderer.render(scene,camera)
 ctx.setTransform(1,0,0,H/600,0,0);draw(v)
}
function texture(){
 const tex=new T.CanvasTexture(art)
 tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
 return tex
}
function mount(surface){
 canvas=surface;art=document.createElement('canvas');c=art.getContext('2d')
 hud=document.createElement('canvas')
 hud.style.cssText='position:absolute;inset:0;background:transparent;pointer-events:none'
 document.body.append(hud);ctx=hud.getContext('2d')
 renderer=new T.WebGLRenderer({canvas,alpha:false})
 camera=new T.OrthographicCamera(-1,1,1,-1,0,2);camera.position.z=1
 scene=new T.Scene()
 screen=new T.ShaderMaterial({
  uniforms:{image:{value:texture()},time:{value:0},wave:{value:new T.Vector2()},heat:{value:-5}},
  vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 p;uniform sampler2D image;uniform float time,heat;uniform vec2 wave;
  void main(){
   vec2 uv=p,off=p-wave;
   float ring=exp(-abs(length(off)-.13)*100.);
   uv+=off*ring*.1;
   uv.x+=.012*sin(135.*p.y+time*23.)*exp(-15.*abs(p.x-heat))*(1.-smoothstep(.15,.65,p.y));
   vec3 rgb=texture2D(image,uv).rgb;
   vec3 bloom=vec3(0.);
   for(int i=0;i<8;i++){
    float a=float(i)*.7854;
    bloom+=max(texture2D(image,uv+vec2(cos(a),sin(a))*.004).rgb-.7,0.);
   }
   rgb+=bloom*.092;
   rgb*=1.-.47*dot(p-.5,p-.5);
   rgb+=.018*(fract(sin(dot(floor(gl_FragCoord.xy),vec2(96.7,21.1)))*43758.)-.5);
   gl_FragColor=vec4(rgb,1.);
  }`
 })
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),screen));paint()
}
function onStateUpdate(v){
 if(!view||v.tick<view.tick||v.tick-view.tick>12||v.round!==view.round||v.bout!==view.bout){
  joints[0]={};joints[1]={};scale=0
 }
 view=v
}
function unmount(){
 cancelAnimationFrame(raf);screen.uniforms.image.value.dispose();screen.dispose()
 scene.children[0].geometry.dispose();renderer.dispose();hud.remove()
}
