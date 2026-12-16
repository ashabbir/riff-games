const assert=require("node:assert/strict")
const {dialog}=require("electron")
module.exports=async win=>{
 const wc=win.webContents,run=s=>wc.executeJavaScript(s)
 const wait=async s=>{
  for(let i=0;i<80;i++){if(await run(s))return;await new Promise(r=>setTimeout(r,150))}
  throw Error("Timed out "+s)
 }
 await run("$('#versus').click();true")
 await wait("document.querySelectorAll('.connected').length===2")
 console.log(await run("$('#providers').innerText"))
 assert.equal(await run("window.opponent.status('bogus')"),"missing")
 await run("$('#refreshAccounts').click();true")
 await wait("document.querySelectorAll('.connected').length===2")
 const old=dialog.showMessageBox
 let cancels=0
 dialog.showMessageBox=async()=>{cancels++;return {response:1}}
 try{
  for(const id of ['codex','gemini']){
   await run(`document.querySelector('[data-provider="${id}"] .login').click();true`)
   await wait(`!document.querySelector('[data-provider="${id}"] .login').disabled`)
   assert.equal(await run(`window.opponent.start('${id}')`),'cancelled')
  }
  assert.equal(cancels,4)
  assert.equal(await run("window.opponent.plan({})"),null)
 }finally{dialog.showMessageBox=old}
 console.log("Real status, refresh, sign-in button cancellation and play cancellation passed")
}
