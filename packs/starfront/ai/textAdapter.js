function formatObservation(v){
 const pos=u=>u.kind+' @ ('+Math.round(u.x)+','+Math.round(u.y)+') '+u.hp+'/'+u.max
 const buildings=v.friendly.filter(u=>['hq','solar','barracks'].includes(u.kind))
 const join=xs=>xs.join(', ')||'none'
 const counts={}
 for(const u of v.friendly.filter(u=>u.job))counts[u.job]=(counts[u.job]||0)+1
 const army=v.friendly.filter(u=>['marine','rover'].includes(u.kind))
 return [
  'Economy & Supply | '+v.minerals+' minerals, '+v.gas+' gas, '+v.used+'/'+v.cap+' supply. Workers '+JSON.stringify(counts),
  'Friendly Bases & Buildings | '+join(buildings.map(u=>pos(u)+(u.build?' building '+u.build+' ticks':''))),
  'Production & Research Queue | '+join(buildings.flatMap(u=>u.queue.map(q=>q.kind+' '+q.left+' ticks')))+' | Overcharge '+v.tech,
  'Friendly Army & Squads | alpha '+v.order+' '+join(army.map(pos)),
  'Visible Enemy Intel | '+join(v.enemies.map(pos)),
  'Tactical Alerts & Map Regions | '+(v.alert?'UNDER ATTACK':'quiet')+' | '+Math.floor(v.tick/20)+'s | '+join(v.nodes.map(u=>u.kind+' @ '+u.x+','+u.y))
 ].join('\n')
}
