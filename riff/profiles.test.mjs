import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import vm from 'node:vm'

test('Launcher profile persists across restarts and never returns the credential to games',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'riff-profile-test-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const native=createRequire(import.meta.url)
 const source=readFileSync(new URL('../launcher/providers.cjs',import.meta.url),'utf8')
 const handlers={},launcher={}
 function boot(){
  const module={}
  const electron={
   ipcMain:{handle(name,fn){handlers[name]=fn}},
   app:{getPath:()=>dir},
   safeStorage:{isEncryptionAvailable:()=>true,encryptString:()=>Buffer.from('ciphertext'),decryptString:()=> 'sample-token'}
  }
  vm.runInNewContext(source,{module,require:name=>name==='electron'?electron:native(name),
   fetch:async(url,opts)=>{
    assert.equal(opts.headers.Authorization,'Bearer sample-token')
    assert.ok(!opts.body.includes('sample-token'))
    return {ok:true,json:()=>({choices:[{message:{content:'ok'}}]})}
   },AbortSignal})
  return module.exports(event=>event===launcher)
 }
 boot()
 const settings=options=>handlers['riff-profiles'](launcher,options)
 const profile={provider:'OpenAI',model:'test-model',persona:'tester'}
 assert.throws(()=>handlers['riff-profiles']({}, {op:'list'}),/Launcher only/)
 settings({op:'save',...profile,key:'sample-token'})
 settings({op:'seat',i:1,value:'OpenAI'})
 settings({op:'interval',value:9})
 settings({op:'account',id:'codex',enabled:true})
 const enabled=boot()
 assert.ok(enabled('codex'))
 const current=settings({op:'list'})
 assert.equal(current.interval,9)
 assert.equal(current.seats[1],'OpenAI')
 assert.equal(current.profiles[0].persona,'tester')
 assert.ok(!JSON.stringify(current).includes('sample-token'))
 assert.equal(readFileSync(join(dir,'OpenAI.key'),'utf8'),'ciphertext')
 assert.equal((await handlers['riff-ai'](launcher,{...profile,prompt:'arena'})).text,'ok')
 settings({op:'remove',provider:'OpenAI'})
 assert.equal(settings({op:'list'}).seats[1],'Scripted')
 assert.ok(!existsSync(join(dir,'OpenAI.key')))
})
