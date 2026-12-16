const {ipcMain,app}=require('electron')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {unzipSync}=require('fflate')
module.exports=function library(allowed,{origin,campaign}){
 const dir=path.join(app.getPath('userData'),'packs')
 const valid=hash=>typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)
 const file=hash=>path.join(dir,hash+'.riffpack')
 const verify=(bytes,hash)=>bytes.length<=2000000&&createHash('sha256').update(bytes).digest('hex')===hash
 ipcMain.handle('riff-installed',event=>{
  if(!allowed(event)||!fs.existsSync(dir))return []
  return fs.readdirSync(dir).filter(f=>f.endsWith('.riffpack')).map(f=>f.slice(0,-9)).filter(valid)
 })
 ipcMain.handle('riff-download',async(event,hash)=>{
  if(!allowed(event)||!valid(hash))throw Error('Invalid download')
  const res=await fetch(origin+'/riff/download/'+hash,{redirect:'error',signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error('Download failed')
  const parts=[];let size=0
  for await(const chunk of res.body){
   if((size+=chunk.length)>2000000)throw Error('Pack too large')
   parts.push(chunk)
  }
  const data=Buffer.concat(parts)
  if(!verify(data,hash))throw Error('Pack hash mismatch')
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(file(hash)+'.part',data)
  fs.renameSync(file(hash)+'.part',file(hash))
 })
 function verified(event,hash){
  if(!allowed(event)||!valid(hash))throw Error('Invalid game')
  const data=fs.readFileSync(file(hash))
  if(!verify(data,hash))throw Error('Damaged download')
  return data
 }
 ipcMain.handle('riff-load',(event,hash)=>{
  const data=verified(event,hash)
  const keys=['client/renderer.js','ai/textAdapter.js','ai/rules.md','ai/actions.schema.json']
  const entries=unzipSync(data,{filter:f=>keys.includes(f.name)&&f.originalSize<=512000})
  const [renderer,adapter,rules,schema]=keys.map(k=>Buffer.from(entries[k]).toString('utf8'))
  return {renderer,adapter,rules,schema:JSON.parse(schema)}
 })

 return function openCampaign(event,hash){
  const archive=verified(event,hash)
  const files=unzipSync(archive,{filter:f=>f.name==='client/campaign.json'&&f.originalSize<=512000})
  const bytes=files['client/campaign.json']
  if(!bytes||!verify(bytes,campaign))throw Error('Download the matching Riff Launcher from your server.')
  const assets=JSON.parse(Buffer.from(bytes).toString())
  const folder=path.join(dir,hash)
  fs.mkdirSync(folder,{recursive:true})
  const title={id:'marsx',...JSON.parse(assets['title.json'])}
  assets['config.js']='const config='+JSON.stringify({title,titles:[title],origin})
  for(const [name,content] of Object.entries(assets)){
   if(path.basename(name)!==name)throw Error('Invalid campaign file')
   fs.writeFileSync(path.join(folder,name),content)
  }
  for(const file of ['three.module.min.js','three.core.min.js','rounded.js'])
   fs.copyFileSync(path.join(__dirname,'..','game',file),path.join(folder,file))
  return path.join(folder,'index.html')
 }
}
