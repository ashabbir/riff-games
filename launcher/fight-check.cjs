module.exports=async function checkFights(win,js,until,click){
 const wc=win.webContents
 const leaks=[]
 wc.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(req,done)=>{
  if(req.frame&&req.frame!==wc.mainFrame)leaks.push(req.url)
  done({})
 })
 try{
  for(let i=0;i<4;i++){
   await click('fightOpen')
   await until('!document.querySelector("#details").hidden&&!document.querySelector("#start").disabled')
   await js(`document.querySelector('#map').value='${i}';document.querySelector('#fighter0').value='${i}';document.querySelector('#fighter1').value='${(i+1)%4}'`)
   if(!await js("document.querySelector('#slots option[value=Ollama]').textContent.includes('local-check')"))throw Error('Profile missing in fighter')
   await click('start')
   await until('document.querySelector("#observation").textContent.includes("Distance")')
   const frame=wc.mainFrame.frames.find(f=>f.url==='about:srcdoc')
   if(!frame)throw Error('Missing game frame')
   await until('document.querySelector("#clock").textContent.includes("1s")')
   const audit=await frame.executeJavaScript(`({
    csp:document.querySelector('meta').content,
    canvas:document.querySelectorAll('canvas').length,
    bridge:typeof window.riff, node:typeof require
   })`)
   if(!audit.csp.includes("connect-src 'none'")||audit.canvas!==2||audit.bridge!=='undefined'||audit.node!=='undefined')throw Error(JSON.stringify(audit))
   await js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyU'}))")
   const fps=await frame.executeJavaScript(`new Promise(resolve=>{
    let n=0,start
    function sample(t){
     start??=t
     if(t-start>=2000)return resolve(1000*n/(t-start))
     n++;requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
   })`)
   console.log('Billionaire Wars arena',i,'rAF fps',fps.toFixed(1))
   await click('leave')
  }
  if(leaks.length)throw Error('Frame requests '+leaks.join(','))
  console.log('Fight frame isolation checks passed')
 }finally{wc.session.webRequest.onBeforeRequest(null)}
}
