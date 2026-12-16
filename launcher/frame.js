// Runs only inside an opaque-origin, script-only iframe.
window.addEventListener('message',async e=>{
 const port=e.ports[0],{core,three,renderer,adapter,geometry}=e.data
 if(!port)return
 const url=source=>URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
 try{
  if(e.data.observeOnly){
   const ai=await import(url(adapter+'\nexport {formatObservation}'))
   port.onmessage=({data})=>port.postMessage({text:ai.formatObservation(data.observe),player:data.player})
   return
  }
  const moduleURL=url(three.replaceAll('./three.core.min.js',url(core)))
  const THREE=await import(moduleURL)
  globalThis.riffGeometry=await import(url(geometry.replaceAll('./three.module.min.js',moduleURL)))
  globalThis.THREE=THREE
  const surface=document.querySelector('canvas')
  const client=await import(url(renderer+'\nexport {mount,onStateUpdate,unmount}'))
  const ai=await import(url(adapter+'\nexport {formatObservation}'))
  let order='attack_move'
  globalThis.THREE=THREE
  client.mount(surface,{menu:()=>port.postMessage({menu:true}),command:command=>port.postMessage({command}),order:()=>order})
  port.onmessage=({data})=>{
   if(data.order)order=data.order
   if(data.view)client.onStateUpdate(data.view)
   if(data.observe)port.postMessage({text:ai.formatObservation(data.observe),player:data.player})
   if(data.close)client.unmount()
  }
  port.postMessage({ready:true})
 }catch(err){port.postMessage({error:String(err)})}
},{once:true})
