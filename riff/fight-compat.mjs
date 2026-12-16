import {hash} from './pack.mjs'
// The 1.0 archive used the same simulation. Keep exact hash checks for all other builds.
const original='492ffd871a32a2d0833ed749e6bc4359d51619daa7a347b73869f9a3cbb215b8'
export function compatibleFights(pack){
 return pack.meta.id==='core.billionaire-wars'&&pack.meta.tickRate===60&&
  hash(pack.sim)==='59758c8c4415f369b5b42bfc630e4496da519546a40d027ef0b75c17c659b0c9'?[original]:[]
}
