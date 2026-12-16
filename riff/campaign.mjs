import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

// The desktop pins the exact first-party campaign before it can run with legacy IPC.
export function campaign(){
 const files=['index.html','client.js','style.css','online.js','site/scoreboard.js','site/scoreboard.css',
  ...['game.js','art.js','audio.js','world.js','arenas.js','receive.js','title.json'].map(name=>'marsx/'+name)]
 const data=JSON.stringify(Object.fromEntries(files.map(file=>[file.split('/').pop(),readFileSync(new URL('../'+file,import.meta.url),'utf8')])))
 return {data,digest:createHash('sha256').update(data).digest('hex')}
}
