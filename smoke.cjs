const fs=require('node:fs')
module.exports=async win=>{
 const run=s=>win.webContents.executeJavaScript(s)
 const wait=async s=>{
   for(let i=0;i<100;i++){
    if(await run(s))return
    await new Promise(r=>setTimeout(r,150))
   }
   throw Error('Timed out: '+s+' '+await run('JSON.stringify({running,time,paused,hidden:document.hidden,coop:!!coop,modal:panel.open,stats:world.stats()})'))
 }
 await wait("document.querySelector('#status').textContent==='Online' && window.engineReady")
 if(process.env.TEST_HANDLE){
   await require('./connect-check.cjs')(win)
   await run(`
     document.querySelector('[name=handle]').value=${JSON.stringify(process.env.TEST_HANDLE)};
     document.querySelector('[name=password]').value=${JSON.stringify(process.env.TEST_PASSWORD)};
     document.querySelector('form').requestSubmit();true`)
   await wait('lobby.user && !panel.open')
   await run("document.querySelector('#play').click();true")
 } else await run(`document.querySelector('#play').click();document.querySelector('#switch').click();document.querySelector('[name=handle]').value='pilot'+Date.now();document.querySelector('[name=password]').value=crypto.randomUUID();document.querySelector('form').requestSubmit();true`)
 await wait('running&&time>2.2')
 const click = async (expression,clickCount=1) => {
   const coords=await run(expression)
   for(const type of ["mouseMove","mouseDown","mouseUp"])
     win.webContents.sendInputEvent({type,x:Math.round(coords.x),y:Math.round(coords.y),button:"left",clickCount})
 }
 await click("({x:W-312,y:H-30})")
 await wait("ghost==='Cannon'")
 await click("screen({x:23,y:21})")
 await wait("freeDefenses===1")
 await click("({x:W-190,y:H-30})")
 await wait("ghost==='Tower'")
 await click("screen({x:21,y:23})")
 await wait("freeDefenses===0 && ore===260 && gas===30 && units.some(u=>u.k==='Cannon') && units.some(u=>u.k==='Tower')")
 console.log("Both starting defenses deployed by mouse without cost")
 await click("({x:W-190,y:H-80})")
 await wait("ghost==='Rally'")
 await click("screen({x:25,y:22})")
 await wait("hq.rally?.x===25")
 await click("({x:W-312,y:H-125})")
 await wait("units.some(u=>u.k==='Bot'&&u.target===hq.rally)")
 await click("(()=>{const p=screen(units.find(u=>u.k==='Bot'));p.y-=12;return p})()")
 await wait("selection[0]?.k==='Bot'")
 for(const x of [19,18]){
   await click("({x:W-312,y:H-125})")
   await wait("ghost==='Solar'")
   await click("screen({x:"+x+",y:22})")
   await wait("ghost===null")
 }
 await wait("selection[0].buildQueue.length===2")
 console.log("Rally destination, new worker and two queued sites passed")
 await run("spawn('Marine',19,19); spawn('Marine',19,18); spawn('Tank',15,19,true); true")
 await new Promise(r=>setTimeout(r,150))
 const firstMarine="(()=>{const p=screen(units.find(u=>u.k==='Marine'));p.y-=12;return p})()"
 await click(firstMarine)
 await new Promise(r=>setTimeout(r,80))
 await click(firstMarine,2)
 await new Promise(r=>setTimeout(r,100))
 console.log(await run("({picked:selection.map(u=>u.k),pos:mouse,unit:hit(mouse)?.k,mode:ghost})"))
 await wait("selection.length===2&&selection.every(soldier)")
 await click("({x:W-190,y:H-80})")
 await wait("ghost==='Attack'")
 await click("(()=>{const p=screen(units.find(u=>u.k==='Tank'));p.y-=15;return p})()")
 await wait("selection.every(u=>u.pursuit)")
 await click("({x:W-70,y:H-80})")
 await wait("ghost==='Guard'")
 await click("screen({x:19,y:20})")
 await wait("selection.every(u=>u.guard?.x===19&&!u.pursuit)")
 console.log("Double-click, attack and guard passed")
 console.log(await run('world.stats()'))
 await wait('soundtrack.peak()>.001')
 await run("pause(); document.querySelector('.mixer button').click();true")
 await new Promise(r=>setTimeout(r,500))
 if(await run("soundtrack.peak()>.0001"))throw Error("Output not muted")
 await run("document.querySelector('.mixer button').click();true")
 await wait("soundtrack.peak()>.001")
 for(const bus of ['music','ambience','effects','voices']){
   await run(`document.querySelectorAll('.mixer input').forEach(el=>{
     el.value=el.parentNode.textContent==='${bus}'?75:0;
     el.dispatchEvent(new Event('input'))
   }); true`)
   await new Promise(r=>setTimeout(r,460))
   if(bus==='voices'){
     await wait("soundtrack.hasVoice('Bot')")
     await run("soundtrack.announce('Marine')")
     await wait("soundtrack.hasVoice('Marine')")
   }
   if(bus==='effects')await run("soundtrack.play('wave');true")
   await wait('soundtrack.peak()>.0005')
   console.log(bus,await run('soundtrack.peak()'))
 }
 await run("document.querySelector('#resume').click();true")
 await run("X=86;Y=43;cam={x:20,y:20};spawn('Bug',22,20,true);spawn('Spit',21,19,true);spawn('Tank',23,19,true);true")
 await wait("world.stats().remains>0")
 console.log(await run("world.stats()"))
 fs.writeFileSync('/private/tmp/riff-3d.png' ,(await win.webContents.capturePage()).toPNG())
 await run("spawn('Mech',20,20);spawn('Forge',22,19);spawn('Tower',24,21);spawn('Tank',17,20,true);spawn('Rover',19,19);spawn('Marine',18,22);spawn('Solar',19,25);spawn('Camp',25,23);true")
 await wait('world.stats().remains>=2')
 fs.writeFileSync('/private/tmp/riff-base.png',(await win.webContents.capturePage()).toPNG())
 const ok=await run(`(async()=>{
   const json={title:title.id,name:"Local test",levels:[{name:"Dunes",seed:5,minutes:11,wave:65}]}
   await api("pack",json)
   const mine=await api("lobby")
   const other=()=>fetch(origin+"/lobby").then(r=>r.json())
   if((await other()).packs.length!==0)return false
   await api("publish",{id:mine.packs[0].id})
   await api("score",{points:150})
   const results=await other()
   return results.packs.length===1 && results.scores[0].points===150 && world.stats().triangles>10000
 })()`)
 if(!ok)throw Error('Desktop integration failed')
 console.log('3D game, login, pack sharing and score verified')
}
