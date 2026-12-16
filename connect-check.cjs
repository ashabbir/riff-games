module.exports=async win=>{
 const wc=win.webContents, run=s=>wc.executeJavaScript(s)
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const click=async selector=>{
  const pos=await run(`(()=>{const b=document.querySelector('${selector}').getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()`)
  for(const type of ['mouseMove','mouseDown','mouseUp'])wc.sendInputEvent({type,...pos,button:'left',clickCount:1})
  await sleep(300)
 }
 wc.on('will-navigate',e=>console.log('navigation prevented:',e.defaultPrevented))
 wc.on('did-finish-load',()=>console.log('reloaded'))
 await sleep(1100)
 await click('#server')
 console.log('Server dialog:',await run("document.querySelector('input').value"))
 await click('form button')
 await sleep(1500)
 const state=await run("({status:$('#status').textContent,dialog:panel.open,screen:$('#content h2')?.textContent,error:$('output').textContent,saved:localStorage.getItem('riff-server')})")
 console.log(state)
 if(state.screen!=='Sign in'||!state.dialog)throw Error('Connect failed to open sign-in')
}
