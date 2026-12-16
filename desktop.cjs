const {app,BrowserWindow,WebContentsView,Menu,ipcMain,dialog}=require('electron')
const path=require('node:path')
const preview=!app.isPackaged&&process.argv.includes('--preview')
if(preview)app.setPath('userData',path.join(app.getPath('appData'),'riff-marsx-preview'))
const testing=!app.isPackaged&&process.argv.includes('--smoke')
const checking=!app.isPackaged&&process.argv.includes('--riff-check')
if(testing||checking) app.setPath('userData',require('fs').mkdtempSync(path.join(app.getPath('temp'),'riff-test-')))
let win,gameView
ipcMain.handle("unit-voice",require("./voices.cjs"))
const providers=require("./providers.cjs")
const {plan}=require("./codex.cjs")
let match=null
function localFrame(event){
 return (event.senderFrame===win.webContents.mainFrame||event.senderFrame===gameView?.webContents.mainFrame) && event.senderFrame?.url.startsWith("file:")
}
ipcMain.handle("opponent-status",async(event,id)=>{
 if(!localFrame(event)||!providers.valid(id))return "missing"
 return providers.status(id)
})
ipcMain.handle("opponent-login",async(event,id)=>{
 if(!localFrame(event)||!providers.valid(id))return "missing"
 const name=providers.names[id],service=id==="codex"?"ChatGPT":"Google"
 const {response}=await dialog.showMessageBox(win,{
   type:"question",buttons:["Continue to "+service,"Cancel"],cancelId:1,
   message:"Sign in to "+name+" on this Mac?",
   detail:"Your browser handles sign-in. This uses the same account as the local "+(id==="codex"?"Codex":"Antigravity")+" CLI. Signing in may change the account used by other apps."
 })
 return response===0?providers.login(id):"cancelled"
})
ipcMain.handle("opponent-start",async(event,id)=>{
 if(!localFrame(event)||!providers.valid(id))return "missing"
 const state=await providers.status(id)
 if(state!=="ready")return state
 const name=providers.names[id]
 const {response}=enabledAccount(id)?{response:0}:await dialog.showMessageBox(win,{type:"question",buttons:["Play vs "+name,"Cancel"],cancelId:1,
   message:"Use your "+name+" account for this match?",
   detail:"One request per swarm wave, up to 15. Only numeric match stats go into the game prompt. This counts toward your "+name+" usage."})
 if(response!==0)return "cancelled"
 match={id,remaining:15}
 return "ready"
})
ipcMain.on("opponent-stop",event=>{if(localFrame(event))match=null})
ipcMain.handle("opponent-plan",async(event,stats)=>{
 if(!localFrame(event)||!match?.remaining)return null
 match.remaining--
 try{return await plan(stats,match.id)}catch{return null}
})
function launcherFrame(event){
 return localFrame(event)&&event.senderFrame.url===require('node:url').pathToFileURL(path.join(__dirname,'game/launcher/index.html')).href
}
const enabledAccount=require('./launcher/providers.cjs')(launcherFrame)
require('./launcher/agent.cjs')(launcherFrame)
function fitGame(){
 if(!gameView)return
 const [width,height]=win.getContentSize()
 gameView.setBounds({x:0,y:124,width,height:Math.max(1,height-124)})
}
function closeGame(notify=true){
 if(!gameView)return
 const view=gameView
 gameView=null;match=null
 win.contentView.removeChildView(view)
 view.webContents.close()
 if(notify)win.webContents.send('riff-return')
}
ipcMain.handle('riff-marsx',async(event,hash)=>{
 if(!launcherFrame(event)||gameView)return
 const entry=openCampaign(event,hash)
 const view=new WebContentsView({webPreferences:{
  preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,
  nodeIntegration:false,backgroundThrottling:false,devTools:!app.isPackaged
 }})
 gameView=view
 const wc=view.webContents
 wc.setWindowOpenHandler(()=>({action:'deny'}))
 wc.on('will-navigate',event=>event.preventDefault())
 wc.on('will-attach-webview',event=>event.preventDefault())
 wc.on('render-process-gone',()=>{if(gameView===view)closeGame()})
 try{
  await wc.loadFile(entry)
  if(view!==gameView)return
  win.contentView.addChildView(view);fitGame();wc.focus()
 }catch(err){if(gameView===view)closeGame();throw err}
})
ipcMain.handle('riff-home',event=>{
 if(!localFrame(event))return
 if(gameView)closeGame(!launcherFrame(event))
 else if(!launcherFrame(event))win.loadFile(path.join(__dirname,'game/launcher/index.html'))
})
const openCampaign=require('./launcher/library.cjs')(launcherFrame,require('./game/launcher/server.json'))
async function launch(){
 win=new BrowserWindow({width:1440,height:900,minWidth:1000,minHeight:680,backgroundColor:'#100e13',show:false,
 webPreferences:{backgroundThrottling:false,preload:path.join(__dirname,"preload.cjs"),sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:!app.isPackaged}})
 win.on('resize',fitGame)
 win.on('close',()=>closeGame(false))
 win.webContents.on('did-start-navigation',(_event,_url,inPlace,isMainFrame)=>{if(isMainFrame&&!inPlace)closeGame(false)})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-attach-webview',e=>e.preventDefault())
 win.webContents.on('will-frame-navigate',e=>{if(!['about:srcdoc','about:blank'].includes(e.url))e.preventDefault()})
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.session.setPermissionRequestHandler((_,__,reply)=>reply(false))
 Menu.setApplicationMenu(Menu.buildFromTemplate([{role:'appMenu'},{role:'editMenu'},{label:'View',submenu:[{label:'Riff Launcher',accelerator:'CmdOrCtrl+L',click:()=>gameView?closeGame():win.loadFile(path.join(__dirname,'game/launcher/index.html'))},{role:'togglefullscreen'},...(preview?[{role:'reload'}]:[])]},{role:'windowMenu'}]))
 win.once('ready-to-show',()=>win.show())
 if(testing||checking) win.webContents.on('console-message',(event,level,message)=>console.log(event.message||message||level))
 await win.loadFile(path.join(__dirname,testing?(process.argv.includes('--connect-check')?'game/index.html':'test-game/index.html'):'game/launcher/index.html'))
 if(checking)return require('./launcher/check.cjs')(win,()=>gameView?.webContents).then(()=>app.exit(0),err=>{console.error(err);app.exit(1)})
 if(testing&&process.argv.includes("--duel-demo"))return require("./duel-demo.cjs")(win).catch(e=>console.error(e))
 if(testing) require(process.argv.includes('--accounts')?'./provider-smoke.cjs':process.argv.includes('--duo')?'./multiplayer-smoke.cjs':process.argv.includes('--connect-check')?'./connect-check.cjs':'./smoke.cjs')(win).then(()=>app.exit(0),e=>{console.error(e);app.exit(1)})
}
app.whenReady().then(launch)
app.on('window-all-closed',()=>app.quit())
