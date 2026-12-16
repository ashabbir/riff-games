import {readFileSync} from 'node:fs'
import {trusted,bundle} from './pack.mjs'
import {verify} from './isolate.mjs'
import assert from 'node:assert/strict'
const pack=trusted(bundle('packs/billionaire-wars'))
let checks=0
for(let i=0;i<20;i++){
 const r=JSON.parse(readFileSync(process.argv[2]+'/'+i+'.riffrep'))
 assert.ok(r.checks[r.ticks])
 assert.equal(verify(pack,r).winner,0)
 checks+=Object.keys(r.checks).length
}
console.log(process.platform,process.arch,pack.hash,checks,'matching checkpoints over 20 matches')
