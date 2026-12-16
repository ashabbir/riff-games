const {BrowserWindow}=require("electron")
const assert=require("node:assert/strict")
module.exports=async first=>{
 const second=new BrowserWindow({width:1200,height:800,webPreferences:{backgroundThrottling:false,partition:"partner",sandbox:true,contextIsolation:true,nodeIntegration:false}})
 await second.loadFile(require("path").join(__dirname,"test-game/index.html"))
 const run=(win,src)=>win.webContents.executeJavaScript(src)
 async function wait(win,src){
   for(let i=0;i<90;i++){
     if(await run(win,src))return
     await new Promise(r=>setTimeout(r,120))
   }
   throw Error(src+" / "+await run(win,"document.body.innerText.slice(-280)"))
 }
 for(const [win,name] of [[first,"alice"],[second,"bob"]]){
   await wait(win,"window.engineReady&&$('#status').textContent==='Online'")
   await run(win,`$('#multi').click();$('#switch').click();$('input[name=handle]').value='${name}';$('input[name=password]').value=crypto.randomUUID();$('form').requestSubmit();true`)
   await wait(win,"!!$('#createRoom')")
 }
 await run(first,"$('#createRoom').click();true")
 await wait(first,"!!coop?.code")
 const code=await run(first,"coop.code")
 await run(second,`$('input').value='${code}';$('form').requestSubmit();true`)
 await wait(first,"!$('#begin').disabled")
 await run(first,"$('#begin').click();true")
 for(const win of [first,second])await wait(win,"coop.active&&running&&time>.2")
 await run(first,"issue('Cannon',{x:21,y:20});true")
 await wait(second,"units.some(u=>u.k==='Cannon')")
 await run(second,"issue('Bot');true")
 await wait(first,"units.filter(u=>u.k==='Bot').length===5")
 for(const win of [first,second]){
   assert.equal(await run(win,"ore"),220)
   assert.equal(await run(win,"freeDefenses"),1)
 }
 await run(first,"pause();$('#quit').click();true")
 await wait(second,"coop.members.length===1")
 await run(second,"pause();$('#quit').click();true")
 await run(first,"$('#rank').click();true")
 await wait(first,"!!$('.board button')")
 console.log("Two signed-in Electron windows shared a room, construction, resources and production. Host exit and scoreboard passed.")
}
