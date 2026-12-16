function formatObservation(v){
 const list=group=>group.map(u=>u.k+' #'+u.id+' ('+Math.round(u.x)+','+Math.round(u.y)+') '+Math.ceil(u.hp)+'hp'+(u.mine?' mining':'')).join(', ')||'none'
 const own=v.units.filter(u=>!u.enemy&&!['Ore','Gas'].includes(u.k))
 const structures=own.filter(u=>['HQ','Camp','Forge','Solar','Cannon','Tower'].includes(u.k))
 return [
  'Economy · '+v.ore+' ore / '+v.gas+' gas / '+v.used+' of '+v.cap+' supply',
  'Colony · '+list(structures),
  'Construction · '+list(structures.filter(u=>u.progress<1))+' · Tech '+!!v.tech,
  'Units · '+list(own.filter(u=>!structures.includes(u))),
  'Visible enemy · '+list(v.enemies),
  v.level.name+' · '+Math.floor(v.time)+'s · '+list(v.units.filter(u=>['Ore','Gas'].includes(u.k)))+' · '+(v.time<v.until?v.notice:'')
 ].join('\n')
}
