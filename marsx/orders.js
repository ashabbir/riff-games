function command(c) {
  if (!c || !Array.isArray(c.ids) || c.ids.length>256) return;
  const byId = new Map(units.map(u=>[u.id,u]));
  selection=[...new Set(c.ids)].map(id=>byId.get(id)).filter(u=>u&&!u.enemy&&!u.resource);
  const p=Number.isInteger(c.x)&&Number.isInteger(c.y)&&inside(c.x,c.y) ? {x:c.x,y:c.y} : null;
  const t=byId.get(c.target);
  if(level.duel && t?.resource && !visible.has(idx(t)))return;
  if(t && t.enemy && !visible.has(idx(t)))return;
  if(c.action==="Move" && p) moveSelection(p,t);
  else if(c.action==="Attack" && t?.enemy) squadOrder("Attack",t);
  else if(typeof c.action==="string" && c.action!=="Attack" && commands().includes(c.action)) {
    if(!p && !specs[c.action]?.[2] && c.action!=="Tech")return;
    buy(c.action,p);
  }
  selection=[];
}
function snapshot(){
  return {time,ore,gas,shield,kills,nestsLeft,tech,freeDefenses,wave,nextWave,notice,until,
    ping:ping&&{x:ping.x,y:ping.y,until:ping.until},
    units:units.filter(u=>(!u.enemy&&(!level.duel||!u.resource))||visible.has(idx(u))).map(u=>({
      id:u.id,k:u.k,x:u.x,y:u.y,enemy:u.enemy,hp:u.hp,max:u.max,rank:u.rank,kills:u.kills,
      damage:u.damage,progress:u.progress,aim:u.aim,cargo:u.cargo,mine:!!u.mine,
      escape:u.escape,guard:u.guard,rally:u.rally,counter:!!u.counter,pursuit:!!u.pursuit,
      target:u.target&&(!level.duel||visible.has(idx(u.target)))?{x:u.target.x,y:u.target.y,max:u.target.max}:null,
      path:u.path.slice(0,1),queue:u.buildQueue.map(v=>v.id)
    })),
    shots:shots.map(s=>({x:s.x,y:s.y,age:s.age,duration:s.duration,pulse:s.pulse,
      enemy:s.enemy,t:{x:s.t.x,y:s.t.y}}))
  }
}
