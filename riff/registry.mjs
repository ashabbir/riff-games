import {bundle,trusted,inspect} from './pack.mjs'
export function registry(db){
 db.exec(`CREATE TABLE IF NOT EXISTS bundles(id TEXT,version TEXT,hash TEXT UNIQUE,creator TEXT,metadata TEXT,archive BLOB,downloads INTEGER DEFAULT 0,PRIMARY KEY(id,version));
 CREATE TABLE IF NOT EXISTS replays(id TEXT PRIMARY KEY, body TEXT)`)
 const insert=db.prepare('INSERT OR IGNORE INTO bundles(id,version,hash,creator,metadata,archive) VALUES(?,?,?,?,?,?)')
 function add(bytes,creator,pack){
  const {meta,hash}=pack
  return insert.run(meta.id,meta.version,hash,creator,JSON.stringify(meta),bytes).changes
 }
 const bytes=bundle(process.env.RIFF_DEV||'packs/marsx'),pack=trusted(bytes)
 const packs=new Map([[pack.hash,pack]])
 if(!process.env.RIFF_DEV){
  const wars=bundle('packs/billionaire-wars'),fighter=trusted(wars)
  packs.set(fighter.hash,fighter)
  add(wars,'@riff',fighter)
  if(!db.prepare('SELECT hash FROM bundles WHERE hash=?').get(fighter.hash))throw Error('Bump Billionaire Wars version before replacing an immutable release')
  add(bytes,'@riff',pack)
  if(!db.prepare('SELECT hash FROM bundles WHERE hash=?').get(pack.hash))throw Error('Bump pack version before replacing an immutable release')
 }
 async function route(req,res,path,user,send,check){
  if(path==='/riff/packs'&&req.method==='POST'){
   check(user,'Login required',401)
   const chunks=[];let size=0
   for await(const chunk of req){size+=chunk.length;check(size<=2000000);chunks.push(chunk)}
   const data=Buffer.concat(chunks)
   let candidate
   try{candidate=inspect(data)}catch{check(false,'Invalid archive')}
   check(!candidate.meta.id.startsWith('core.')&&!db.prepare('SELECT 1 FROM bundles WHERE id=? AND creator<>?').get(candidate.meta.id,user),'Reserved pack ID',403)
   check(add(data,user,candidate),'Version already exists',409)
   return send({hash:candidate.hash})
  }
  if(path==='/riff/packs'){
   const rows=db.prepare('SELECT metadata,hash,creator,downloads FROM bundles WHERE id<>?').all('core.starfront-rts')
   const items=rows.filter(r=>![...packs.values()].some(p=>p.meta.id===JSON.parse(r.metadata).id)||packs.has(r.hash)).map(({metadata,...row})=>({...JSON.parse(metadata),...row,playable:packs.has(row.hash)}))
   if(process.env.RIFF_DEV)items.unshift({...pack.meta,hash:pack.hash,playable:true,creator:'local',downloads:0})
   return send(items)
  }
  if(path==='/riff/active')return send({meta:pack.meta,hash:pack.hash})
  const key=path.split('/').pop()
  if(path==='/riff/replay/'+key){
   const row=db.prepare('SELECT body FROM replays WHERE id=?').get(key)
   check(row,'Replay unavailable',404)
   res.setHeader('Content-Disposition','attachment; filename="match.riffrep"')
   return send(JSON.parse(row.body))
  }
  if(path==='/riff/download/'+key){
   if(process.env.RIFF_DEV&&key===pack.hash){
    res.setHeader('Content-Type','application/octet-stream')
    return res.end(bytes)
   }
   const row=db.prepare('UPDATE bundles SET downloads=downloads+1 WHERE hash=? RETURNING archive').get(key)
   check(row,'Pack unavailable',404)
   res.setHeader('Content-Type','application/octet-stream')
   return res.end(row.archive)
  }
  check(false,'Unknown route',404)
 }
 return {pack,packs,route}
}
