const {BrowserWindow,screen}=require('electron')
const path=require("node:path")
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
module.exports=async first=>{
 const {x,y,width,height}=screen.getPrimaryDisplay().workArea
 const w=Math.floor(width/2)
 const second=new BrowserWindow({width:w,height,show:false,webPreferences:{backgroundThrottling:false,partition:"duel-guest",contextIsolation:true,sandbox:true,nodeIntegration:false}})
 await second.loadFile(path.join(__dirname,"test-game/index.html"))
 const players=[first,second],names=["Atlas","Vega"]
 const run=(win,s)=>win.webContents.executeJavaScript(s)
 async function wait(win,s){
   for(let n=0;n<150;n++){
     if(await run(win,s))return
     await sleep(120)
   }
   throw Error(s+" · "+await run(win,"document.body.innerText.slice(-250)"))
 }
 for(const [i,win] of players.entries()){
   win.setMinimumSize(320,320)
   win.setBounds({x:x+i*w,y,width:w,height})
   win.webContents.setZoomFactor(Math.min(w/1120,1))
   win.setTitle("riff: MarsX    •    PLAYER "+(i+1)+"   /   "+names[i])
   win.show()
   await wait(win,"window.engineReady && $('#status').textContent==='Online'")
   await run(win,`$('#multi').click();$('#switch').click();$('input[name=handle]').value='${names[i]}';$('input[name=password]').value=crypto.randomUUID();$('form').requestSubmit();true`)
   await wait(win,"!!$('#duelRoom')")
 }
 await run(first,"$('#duelRoom').click();true")
 await wait(first,"!!coop?.code")
 const code=await run(first,"coop.code")
 await run(second,`$('input').value='${code}';$('form').requestSubmit();true`)
 await wait(first,"!$('#begin').disabled")
 await run(first,"$('#begin').click();true")
 for(const win of players)await wait(win,"coop?.active&&hq&&time>.2")
 const bases=await Promise.all(players.map(win=>run(win,"({x:hq.x,y:hq.y,map:level.name})")))
 console.log("Starting sites",bases)
 for(const [i,win] of players.entries()){
   await run(win,`
     X=62;Y=31;
     window.manual=false;
     window.addEventListener('pointerdown',()=>{window.manual=true},{once:true});
     selection=units.filter(u=>u.k==='Marine'&&!u.enemy);
     sendOrder('Move',{x:47,y:47});
     say("PLAYER ${i+1} · ${names[i]} · Moving to center",6);
     true`)
 }
 let contact=false, dispatched=false, leader=0
 for(let n=0;n<1250;n++){
   if(players.some(w=>w.isDestroyed()))return
   const state=await Promise.all(players.map(win=>run(win,`(()=>{
     if(!coop?.active)return {end:true,result:$('#content h2')?.textContent}
     const squad=units.filter(u=>u.k==='Marine'&&!u.enemy)
     const rivals=units.filter(u=>u.enemy)
     const lead=squad[0]||hq
     if(!window.manual){
       cam.x+=(lead.x-cam.x)*.55;cam.y+=(lead.y-cam.y)*.55
       selection=squad
     }
     return {time,alive:squad.length,contact:rivals.length,manual:window.manual,damage:units.some(u=>u.hp<u.max)}
   })()`)))
   if(state.every(s=>s.end)){console.log("Duel finished",state);return}
   if(!contact&&state.some(s=>s.contact&&s.damage)){
     contact=true;console.log("Combat verified",state)
     for(const [i,win] of players.entries())require("node:fs").writeFileSync('/private/tmp/duel-'+i+'.png',(await win.webContents.capturePage()).toPNG())
   }
   if(!dispatched&&(state.some(s=>s.alive===0)||state[0].time>55)){
     dispatched=true
     leader=state[1].alive>state[0].alive?1:0
     for(const [i,win] of players.entries()){
       if(state[i].manual||state[i].end)continue
       if(i===leader)await run(win,`selection=units.filter(u=>u.k==='Bot'&&!u.enemy);issue('Camp',{x:hq.x,y:hq.y-4});true`)
     }
   }
   if(dispatched&&n%12===0&&!state[leader].manual&&!state[leader].end){
     await run(players[leader],`(()=>{
       const camp=units.find(u=>u.k==='Camp'&&u.progress===1&&!u.enemy)
       if(camp&&ore>=45&&supply()<cap()){selection=[camp];issue('Marine')}
       selection=units.filter(u=>u.k==='Marine'&&!u.enemy)
       const rival=units.find(u=>u.k==='HQ'&&u.enemy)
       if(selection.length)sendOrder('Move',${JSON.stringify({x:bases[1-leader].x,y:bases[1-leader].y})},rival)
     })()`)
   }
   await sleep(150)
 }
}
