const {execFile}=require('node:child_process')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const speak=require('node:util').promisify(execFile)
const phrases={
  Marine:["Daniel","Hoo-rah!",136],Bot:["Samantha","Bot online.",184],
  Drone:["Samantha","Drone deployed.",203],Rover:["Daniel","Rover ready.",186],
  Mech:["Daniel","Systems armed.",157]
}
const cache=new Map()
async function generate([voice,text,rate]){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'marsx-voice-'))
 const file=path.join(dir,"line.wav")
 try{
  const args=['-r',String(rate),'-o',file,'--file-format=WAVE','--data-format=LEI16@22050',text]
  try{await speak('/usr/bin/say',['-v',voice,...args],{timeout:5000})}
  catch{await speak('/usr/bin/say',args,{timeout:5000})}
  return new Uint8Array(await fs.readFile(file))
 }finally{
  await fs.rm(file,{force:true})
  await fs.rmdir(dir)
 }
}
module.exports=(_,key)=>{
 if(!Object.hasOwn(phrases,key))return null
 if(!cache.has(key))cache.set(key,generate(phrases[key]).catch(()=>null))
 return cache.get(key)
}
