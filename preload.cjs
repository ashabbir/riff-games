const {contextBridge,ipcRenderer}=require("electron")
contextBridge.exposeInMainWorld("opponent",{
 status:id=>ipcRenderer.invoke("opponent-status",id),
 login:id=>ipcRenderer.invoke("opponent-login",id),
 start:id=>ipcRenderer.invoke("opponent-start",id),
 stop:()=>ipcRenderer.send("opponent-stop"),
 plan:stats=>ipcRenderer.invoke("opponent-plan",stats)
})

contextBridge.exposeInMainWorld("unitVoice",k=>ipcRenderer.invoke("unit-voice",k))
if(process.isMainFrame)contextBridge.exposeInMainWorld('riff',{
 profiles:options=>ipcRenderer.invoke('riff-profiles',options),
 ai:options=>ipcRenderer.invoke('riff-ai',options),
 home:()=>ipcRenderer.invoke('riff-home'),
 onHome:fn=>ipcRenderer.on('riff-return',()=>fn()),
 installed:()=>ipcRenderer.invoke('riff-installed'),
 load:hash=>ipcRenderer.invoke('riff-load',hash),
 legacy:hash=>ipcRenderer.invoke('riff-marsx',hash),
 download:hash=>ipcRenderer.invoke('riff-download',hash),
 agent:(slot,data)=>ipcRenderer.invoke('riff-agent',slot,data)
})
