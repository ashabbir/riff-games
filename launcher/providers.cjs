const {safeStorage,app,ipcMain}=require('electron')
const fs=require('node:fs')
const path=require('node:path')
const endpoints={
 OpenAI:'https://api.openai.com/v1/chat/completions',
 Gemini:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
 Anthropic:'https://api.anthropic.com/v1/messages',
 Ollama:'http://127.0.0.1:11434/v1/chat/completions',
 'LM Studio':'http://127.0.0.1:1234/v1/chat/completions'
}
const cliProviders={'Codex CLI':'codex','Gemini CLI':'gemini'}
async function probeLocal(url,parse){
 try{
  const r=await fetch(url,{signal:AbortSignal.timeout(1500)})
  if(!r.ok)return {running:false,models:[]}
  return {running:true,models:parse(await r.json())}
 }catch{return {running:false,models:[]}}
}
async function readHttpError(provider,response){
 let detail=''
 try{
  const raw=await response.text()
  try{
   const j=JSON.parse(raw)
   detail=j?.error?.message||(typeof j?.error==='string'?j.error:j?.message)||''
  }catch{detail=raw}
 }catch{}
 detail=String(detail||'').replace(/\s+/g,' ').trim().slice(0,180)
 return provider+' HTTP '+response.status+(detail?' · '+detail:'')
}
module.exports=function install(allowed){
 const next=new Map()
 const file=path.join(app.getPath('userData'),'arena-profiles.json')
 const prefs=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{profiles:[],seats:['Human','Scripted'],accounts:[],interval:5}
 const isCli=p=>Object.hasOwn(cliProviders,p)
 const cloud=p=>Object.hasOwn(endpoints,p)&&!endpoints[p].startsWith('http:')
 const keyPath=p=>path.join(app.getPath('userData'),p+'.key')
 const known=p=>typeof p==='string'&&(Object.hasOwn(endpoints,p)||isCli(p))
 const validModel=m=>typeof m==='string'&&m.trim()&&m.length<=120
 const validSeat=v=>['Human','Scripted','External WS','Codex CLI','Gemini CLI'].includes(v)||prefs.profiles.some(a=>a.provider===v)
 ipcMain.handle('riff-profiles',(event,options)=>{
  if(!allowed(event))throw Error('Launcher only')
  const {op,provider,model,persona,key,i,value,id,enabled}=options
  if(op==='list')return prefs
  if(op==='probe'){
   return (async()=>{
    const cli=require('../providers.cjs')
    const [codex,gemini,ollama,lmStudio]=await Promise.all([
     cli.status('codex').catch(()=>'missing'),
     cli.status('gemini').catch(()=>'missing'),
     probeLocal('http://127.0.0.1:11434/api/tags',d=>(d.models||[]).map(m=>m.name).filter(Boolean)),
     probeLocal('http://127.0.0.1:1234/v1/models',d=>(d.data||[]).map(m=>m.id).filter(Boolean))
    ])
    let geminiModels=[]
    if(gemini==='ready'){try{geminiModels=await cli.geminiModels(require('node:os').tmpdir())}catch{}}
    return {codex,gemini,geminiModels,ollama,lmStudio}
   })()
  }
  if(op==='save'&&known(provider)&&validModel(model)&&typeof persona==='string'&&persona.length<=1200){
   if(cloud(provider)){
    if(!safeStorage.isEncryptionAvailable())throw Error('Keychain unavailable')
    fs.mkdirSync(path.dirname(file),{recursive:true})
    if(key){
     if(typeof key!=='string'||key.length>4096)throw Error('Invalid API key')
     fs.writeFileSync(keyPath(provider),safeStorage.encryptString(key),{mode:0o600})
    }
    if(!fs.existsSync(keyPath(provider)))throw Error('Enter an API key')
   }
   prefs.profiles=prefs.profiles.filter(a=>a.provider!==provider)
   prefs.profiles.push({provider,model:model.trim(),persona})
  }else if(op==='remove'&&known(provider)){
   if(cloud(provider)&&fs.existsSync(keyPath(provider)))fs.unlinkSync(keyPath(provider))
   prefs.profiles=prefs.profiles.filter(a=>a.provider!==provider)
   prefs.seats=prefs.seats.map((p,n)=>p===provider?['Human','Scripted'][n]:p)
  }else if(op==='seat'&&[0,1].includes(i)&&validSeat(value)){
   prefs.seats[i]=value
  }else if(op==='interval'&&Number.isInteger(value)&&value>=3&&value<=30){
   prefs.interval=value
  }else if(op==='account'&&['codex','gemini'].includes(id)&&typeof enabled==='boolean'){
   prefs.accounts=prefs.accounts.filter(p=>p!==id)
   if(enabled)prefs.accounts.push(id)
  }else throw Error('Check the model and profile settings')
  fs.mkdirSync(path.dirname(file),{recursive:true})
  fs.writeFileSync(file+'.tmp',JSON.stringify(prefs),{mode:0o600})
  fs.renameSync(file+'.tmp',file)
  return prefs
 })
 ipcMain.handle('riff-ai',async(event,{provider,model,prompt,interval,seat,test})=>{
  if(!allowed(event)||!known(provider))throw Error('Choose a saved AI profile')
  const saved=prefs.profiles.find(a=>a.provider===provider)
  const effectiveModel=model||saved?.model||(isCli(provider)?'auto':'')
  if(!isCli(provider)&&(!saved||saved.model!==effectiveModel))throw Error('Choose a saved AI profile')
  if(typeof prompt!=='string'||prompt.length>64000)throw Error('Observation too large')
  const throttleKey=provider+':'+(seat??0)
  if(!test){
   const wait=(next.get(throttleKey)||0)-Date.now()
   if(wait>0)return {wait}
   next.set(throttleKey,Date.now()+Math.max(3000,Math.min(30000,Number(interval)||3000)))
  }
  if(isCli(provider)){
   const cli=require('../providers.cjs')
   const id=cliProviders[provider]
   const state=await cli.status(id)
   if(state!=='ready')throw Error(state==='missing'?'Install the '+(id==='codex'?'Codex':'Antigravity')+' CLI first':'Sign in to '+provider+' in AI settings first')
   const res=await cli.cliPrompt(id,prompt,{model:effectiveModel,timeout:test?30000:35000})
   if(res.limited){
    next.set(throttleKey,Date.now()+60000)
    return {limited:true,message:res.message}
   }
   return {text:res.text,tokens:res.tokens||0,model:res.model}
  }
  let secret
  if(cloud(provider)){
   if(!safeStorage.isEncryptionAvailable())throw Error('Keychain unavailable')
   secret=safeStorage.decryptString(fs.readFileSync(keyPath(provider)))
  }
  const headers={'Content-Type':'application/json'}
  const body={model:effectiveModel,messages:[{role:'user',content:prompt}]}
  if(provider==='Anthropic'){
   Object.assign(headers,{'x-api-key':secret,'anthropic-version':'2023-06-01'})
   body.max_tokens=1024
  }else{
   if(secret)headers.Authorization='Bearer '+secret
   if(provider==='OpenAI'&&/^(o[1-9]|gpt-5|gpt-6)/i.test(effectiveModel))body.max_completion_tokens=1600
   else body.max_tokens=provider==='Gemini'?2400:1000
   if(provider!=='LM Studio')body.response_format={type:'json_object'}
  }
  let response
  try{
   response=await fetch(endpoints[provider],{method:'POST',redirect:'error',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(30000)})
  }catch(e){
   if(provider==='Ollama'||provider==='LM Studio')throw Error(provider+' is not reachable on localhost. Start '+provider+' first.')
   throw Error(provider+' request failed: '+(e.message||'network error'))
  }
  if(response.status===429){
   const msg=await readHttpError(provider,response)
   next.set(throttleKey,Date.now()+60000)
   return {limited:true,message:msg}
  }
  if(!response.ok)throw Error(await readHttpError(provider,response))
  const result=await response.json()
  const text=provider==='Anthropic'
   ?(result.content?.find(c=>c.type==='text')?.text??result.content?.[0]?.text??'')
   :(result.choices?.[0]?.message?.content??'')
  if(!text)throw Error(provider+' returned an empty response')
  return {text,
   tokens:result.usage?.total_tokens??((result.usage?.input_tokens||0)+(result.usage?.output_tokens||0))}
 })
 return id=>prefs.accounts.includes(id)
}
