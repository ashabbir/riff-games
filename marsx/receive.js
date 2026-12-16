function receiveState(s){
  const prior=new Map(units.map(v=>[v.id,v]));
  const list=[];
  if(s.wave>wave)soundtrack.play("wave");
  for(const v of s.units){
    if(!prior.has(v.id)&&!v.enemy&&specs[v.k][2])soundtrack.announce(v.k);
    const u=prior.get(v.id)||spawn(v.k,v.x,v.y,v.enemy);
    if(v.hp<u.hp)soundtrack.play(v.enemy?"shot":"alien",u);
    Object.assign(u,v);
    list.push(u);prior.delete(v.id);
  }
  for(const u of prior.values())u.hp=0;
  const byId=new Map(list.map(u=>[u.id,u]));
  for(const u of list)u.buildQueue=u.queue.map(id=>byId.get(id)).filter(Boolean);
  units=list;
  hq=units.find(u=>u.k==="HQ"&&!u.enemy);
  selection=selection.filter(u=>u.hp>0);
  ({time,ore,gas,shield,kills,nestsLeft,tech,freeDefenses,wave,nextWave,ping,shots}=s);
  if(s.until>until){notice=s.notice;until=s.until}
  reveal();
}
