function formatObservation(v){
 const line=f=>f.name+' | HP '+f.hp+'/'+f.max+' | Super '+f.meter+' | Guard '+f.guard+' | Wins '+f.wins+
  '\n'+f.state+' · '+f.pose+(f.slow?' · slowed '+(f.slow/60).toFixed(1)+'s':'')
 const me=v.fighters[v.player],them=v.fighters[1-v.player]
 const offset=x=>((x-me.x)*(v.player?-1:1)).toFixed(1)+'m forward'
 return ['Round '+v.round+'/3 | '+Math.ceil(v.clock/60)+'s | '+v.phase,
  'Self · '+line(me),'Opponent · '+line(them),'Distance '+v.distance.toFixed(1)+'m',
  ...v.pools.map(h=>'Acid '+offset(h.x)+' · '+(h.left/60).toFixed(1)+'s'),
  ...v.shots.map(s=>['Sink','Acid','Cackle','Heat','Wafer'][s.kind]+' '+offset(s.x)),
  v.phase==='Finish Him!'?(v.victor===v.player?(v.inRange?'Fatality in range!':'Approach now'):'Dazed')+' '+(v.left/60).toFixed(1)+'s':''].join('\n')
}
