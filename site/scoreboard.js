async function scoreboard(container,server,game,mode="solo",page=1){
 const root=document.createElement("section")
 root.className="board"
 container.replaceChildren(root)
 function add(tag,text,parent=root){
   const el=document.createElement(tag)
   el.textContent=text;parent.append(el);return el
 }
 add("h2",game.name+" scores")
 const tabs=add("div","")
 for(const [id,label] of [["solo","Solo"],["coop","Co-op"],["duel","1v1"],["codex","Vs Codex"],["gemini","Vs Gemini"]]){
   if(game.id!=="marsx"&&id!=="solo")continue
   const b=add("button",label,tabs)
   b.disabled=id===mode
   b.onclick=()=>scoreboard(container,server,game,id)
 }
 const message=add("p","Loading scores…")
 try{
   const query=new URLSearchParams({title:game.id,mode,page})
   const response=await fetch(server+"/scores?"+query)
   if(!response.ok)throw Error()
   const {rows,total}=await response.json()
   message.textContent=total?(mode==="duel"?"Duel wins":mode==="coop"?"Best score per team":"Best score per player"):"No scores yet. Finish a match to set the first score."
   for(const row of rows){
     const line=add("div","")
     add("strong","#"+row.rank,line)
     add("div",row.handle,line)
     add("span",row.points.toLocaleString(),line)
   }
   if(total>10){
     const nav=add("div","")
     const prev=add("button","Previous",nav)
     prev.disabled=page===1
     prev.onclick=()=>scoreboard(container,server,game,mode,page-1)
     add("div",page+" / "+Math.ceil(total/10),nav)
     const next=add("button","Next",nav)
     next.disabled=page*10>=total
     next.onclick=()=>scoreboard(container,server,game,mode,page+1)
   }
 }catch{message.textContent="Scores unavailable. Check the Riff server."}
}
