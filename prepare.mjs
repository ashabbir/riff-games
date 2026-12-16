import {compatibleFights} from './riff/fight-compat.mjs'
import {bundle,inspect} from './riff/pack.mjs'
import {campaign} from './riff/campaign.mjs'
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const out=process.env.RIFF_TEST?'test-game/':'game/'
mkdirSync(out,{recursive:true})
const title={id:'marsx',...JSON.parse(read('marsx/title.json'))}
const config={origin:process.env.RIFF_SERVER||'http://127.0.0.1:'+(process.env.PORT||4173),title,titles:[title]}
writeFileSync(out+'config.js','const config='+JSON.stringify(config))
for(const file of ['site/scoreboard.js','site/scoreboard.css','online.js','style.css','client.js','marsx/receive.js','marsx/arenas.js','marsx/game.js','marsx/audio.js','marsx/art.js','marsx/world.js','node_modules/three/build/three.module.min.js','node_modules/three/build/three.core.min.js','node_modules/three/LICENSE']){
 copyFileSync(file,out+file.split('/').pop())
}
copyFileSync('index.html',out+'index.html')

writeFileSync(out+'rounded.js',read('node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js').replace("from 'three'","from './three.module.min.js'"))

const host=new URL(process.env.RIFF_SERVER||'http://127.0.0.1:'+(process.env.PORT||4173)).origin
mkdirSync(out+'launcher',{recursive:true})
writeFileSync(out+'launcher/server.json',JSON.stringify({origin:host,campaign:campaign().digest}))
for(const file of ['index.html','app.js','fighting.js','style.css','worker.js','frame.js','brand.js'])
 copyFileSync('launcher/'+file,out+'launcher/'+file)
writeFileSync(out+'launcher/fight-worker.js',read('packs/billionaire-wars/sim.js')+'\n;'+read('launcher/fight-worker.js'))
const fight=inspect(bundle('packs/billionaire-wars'))
writeFileSync(out+'launcher/runtime.js','const runtime='+JSON.stringify({
 fightHash:fight.hash,olderFights:compatibleFights(fight),origin:host,dev:!!process.env.RIFF_DEV,geometry:read(out+'rounded.js'),core:read(out+'three.core.min.js'),three:read(out+'three.module.min.js'),frame:read('launcher/frame.js')
}))

copyFileSync('site/riff.svg',out+'launcher/riff.svg')
for(const file of ['arcade.css','arcade.js','sound.js'])
 copyFileSync('docs/'+file,out+'launcher/'+file)
