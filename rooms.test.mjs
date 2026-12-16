import test from 'node:test'
import assert from 'node:assert/strict'
import {createRooms} from './rooms.mjs'
const title={id:"marsx",levels:[{seed:152,wave:90,minutes:12}]}
function room(mode,arena){
 let now=10
 const results=[]
 const r=createRooms((...args)=>results.push(args),()=>now,arena)
 const {code}=r.request(title,'host',{action:'create',mode})
 const send=(user,action,props={})=>r.request(title,user,{code,action,...props})
 function advance(seconds){
  for(let i=0;i<seconds*2;i++){
   now+=500
   r.sweep()
   if(i%20===0)for(const name of ['host','guest'])send(name,'sync')
   if(results.length)break
  }
 }
 return {results,send,advance,code,r}
}
test('private room membership, host permissions, capacity and host migration',()=>{
 const {send,r,code}=room()
 assert.throws(()=>send('host','start'))
 assert.throws(()=>send('other','sync'))
 assert.throws(()=>r.request({id:'other'},'host',{code,action:'join'}))
 for(const u of ['guest','third','fourth'])send(u,'join')
 assert.throws(()=>send('fifth','join'))
 assert.throws(()=>send('guest','start'))
 send('host','leave')
 assert.equal(send('guest','start').host,'guest')
 assert.throws(()=>send('late','join'))
})
test('shared server state, duplicate command prevention and team scoring',()=>{
 const {results,send,advance}=room()
 send('guest','join')
 const data=send('host','start')
 const hq=data.state.units.find(u=>u.k==='HQ')
 const train={orders:[{ids:[hq.id],action:'Bot'}],seq:1}
 send('guest','sync',train)
 send('guest','sync',train)
 assert.equal(send('host','sync').state.ore,220)
 send('host','sync',{orders:[{ids:[],action:'Tower',x:20,y:20}],seq:1})
 assert.equal(send('guest','sync').state.freeDefenses,1)
 advance(721)
 assert.equal(results.length,1)
 assert.equal(results[0][1],"guest + host")
 assert(results[0][2]>0)
 assert.equal(send('guest','sync').result.points,results[0][2])
})

test('duel keeps bases hidden and separate and awards only the HQ destroyer',()=>{
 const {send,advance,results}=room('duel',()=>({
   level:{duel:true,map:0,name:'Caldera',minutes:15,seed:7219,wave:9999},
   starts:[{x:12,y:12},{x:83,y:12}]
 }))
 send('guest','join')
 assert.throws(()=>send('third','join'))
 const a=send('host','start').state,b=send('guest','sync').state
 const ids=s=>s.units.filter(u=>u.k==='Marine').map(u=>u.id)
 assert.equal(ids(a).length,3)
 assert.equal(ids(b).length,3)
 assert.ok(!a.units.some(u=>u.enemy))
 const move=(user,ids,x,y)=>send(user,'sync',{seq:1,orders:[{action:'Move',ids,x,y}]})
 move('guest',[...ids(a),...ids(b)],83,30)
 assert.ok(send('host','sync').state.units.every(u=>!u.path.length))
 advance(12)
 move('host',ids(a),83,12)
 advance(150)
 assert.deepEqual(results,[['marsx','host',1,'duel']])
 assert.equal(send('host','sync').result.win,true)
 assert.equal(send('guest','sync').result.win,false)
})
test('random duel starts stay far apart on the same map',()=>{
 for(let i=0;i<30;i++){
   const {send}=room('duel')
   send('guest','join')
   const a=send('host','start'),b=send('guest','sync')
   assert.ok(a.level.map>=0&&a.level.map<13)
   assert.equal(a.level.map,b.level.map)
   const [p,q]=[a,b].map(r=>r.state.units.find(u=>u.k==='HQ'))
   assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=65)
 }
})
test('host selects a validated built-in mission or duel map',()=>{
 const r=createRooms(()=>{})
 const game={id:'marsx',levels:[...title.levels,{name:'Valles Gate',scenario:'hold',seed:491,wave:55,minutes:8}]}
 assert.throws(()=>r.request(game,'x',{action:'create',mission:999}))
 assert.throws(()=>r.request(game,'x',{action:'create',mode:'duel',map:13}))
 for(const [host,args] of [['alice',{mission:1}],['bob',{mode:'duel',map:12}]]){
  const {code}=r.request(game,host,{action:'create',...args})
  r.request(game,host+'2',{action:'join',code})
  const match=r.request(game,host,{action:'start',code})
  assert.equal(match.level.name,host==='alice'?'Valles Gate':'Broken Spine')
  assert.deepEqual(match.level,r.request(game,host+'2',{action:'sync',code}).level)
 }
})
