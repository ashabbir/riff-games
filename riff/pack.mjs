import {campaign} from './campaign.mjs'
import {readFileSync,lstatSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {zipSync,unzipSync} from 'fflate'
import Ajv from 'ajv'
export const hash=data=>createHash('sha256').update(data).digest('hex')
export const files=['riff.manifest.json','sim.js','client/renderer.js','ai/rules.md','ai/actions.schema.json','ai/textAdapter.js']
const source=name=>readFileSync(new URL('../marsx/'+name+'.js',import.meta.url),'utf8')
const arenas=source('arenas')
export function bundle(folder){
 const entries={}
 for(const name of files){
  const path=join(folder,name)
  if(!lstatSync(path).isFile()||lstatSync(path).size>512000)throw Error('Invalid '+name)
  entries[name]=readFileSync(path)
 }
 // Compose the first-party pack from the original sources. Never resolve includes from uploads.
 if(resolve(folder)===resolve('packs/marsx')){
  const meta=JSON.parse(entries['riff.manifest.json'])
  meta.maps=JSON.parse(arenas.match(/const arenaNames=(\[[^;]+\]);/)[1])
  entries['riff.manifest.json']=Buffer.from(JSON.stringify(meta))
  entries['client/campaign.json']=Buffer.from(campaign().data)
  const prepend=(name,parts)=>entries[name]=Buffer.from([...parts,entries[name]].join('\n;\n'))
  prepend('sim.js',[arenas,source('game'),source('duel'),source('orders')])
  prepend('client/renderer.js',[arenas,source('game'),source('art'),source('receive'),
    source('world').replace("import('./three.module.min.js')","Promise.resolve(THREE)").replace("await import('./rounded.js')","globalThis.riffGeometry").replace('window.engineReady=true','window.engineReady=true; if(latest)onStateUpdate(latest)')])
 }
 return Buffer.from(zipSync(entries,{mtime:new Date(2000,0,1)}))
}
export function inspect(bytes){
 if(bytes.length>2000000)throw Error('Pack too large')
 const seen=new Set()
 const entries=unzipSync(bytes,{filter:f=>{
  if((!files.includes(f.name)&&f.name!=='client/campaign.json')||seen.has(f.name)||f.originalSize>512000||f.originalSize<1)throw Error('Invalid pack entry')
  seen.add(f.name);return true
 }})
 const [manifest,sim,renderer,rules,actions,adapter]=files.map(k=>new TextDecoder('utf8',{fatal:true}).decode(entries[k]||new Uint8Array()))
 const meta=JSON.parse(manifest),schema=JSON.parse(actions)
 if(!/^[a-z][a-z0-9.-]{2,63}$/.test(meta.id)||!/^\d+\.\d+\.\d+$/.test(meta.version)||
 !['name','author','id','version'].every(k=>typeof meta[k]==='string'&&meta[k].length&&meta[k].length<=80)||
 !['three_webgl','three_webgpu','2d_canvas'].includes(meta.renderer)||meta.players!==2||
 !['realtime_async','turn_locked'].includes(meta.clock)||!Number.isInteger(meta.tickRate)||meta.tickRate<1||meta.tickRate>60||
 !Array.isArray(meta.tags)||!meta.tags.every(t=>typeof t==='string')||!rules.trim()||
 !['init','step','getPlayerView','isGameOver'].every(k=>sim.includes('function '+k+'('))||
 !['mount','onStateUpdate','unmount'].every(k=>renderer.includes('function '+k+'('))||
 !adapter.includes('function formatObservation(')||/\b(Date|fetch|require|process|eval|WebAssembly|performance|import)\b|Math\s*\.\s*(random|sin|cos)/.test(sim.startsWith(arenas)?sim.slice(arenas.length):sim)||
 !schema.oneOf?.length)throw Error('Invalid Riff contract')
 return {meta,sim,renderer,rules,schema,adapter,hash:hash(bytes)}
}
// Compile only operator-approved schemas.
export function trusted(bytes){
 const pack=inspect(bytes)
 pack.validate=new Ajv({strict:true}).compile(pack.schema)
 return pack
}
