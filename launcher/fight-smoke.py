"""Run after prepare.mjs with the matching local server online."""
from pathlib import Path
from io import BytesIO
from hashlib import sha256
import json
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

launcher=Path('test-game/launcher')
origin=json.loads((launcher/'server.json').read_text())['origin']
active=next(g for g in json.load(urlopen(origin+'/riff/packs')) if g['id']=='core.billionaire-wars')
data=urlopen(origin+'/riff/download/'+active['hash']).read()
assert sha256(data).hexdigest()==active['hash']
with ZipFile(BytesIO(data)) as z:
    pack={key:z.read(name).decode() for key,name in [
        ('renderer','client/renderer.js'),('adapter','ai/textAdapter.js'),('rules','ai/rules.md')]}
    pack['schema']=json.loads(z.read('ai/actions.schema.json'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--allow-file-access-from-files','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda m:print(m.type,m.text[:320]))
    # Simulate only Electron's cache API. The Electron smoke test exercises the real IPC.
    page.add_init_script('if(window===top)window.riff={installed:async()=>[],download:async()=>{},load:async()=>('+json.dumps(pack)+')}')
    page.goto((launcher/'index.html').absolute().as_uri(),wait_until='networkidle')
    page.set_default_timeout(8000)
    for stage in range(4):
        page.click('#fightOpen')
        page.select_option('#map',str(stage))
        page.select_option('#fighter0',str(stage))
        page.select_option('#fighter1',str((stage+1)%4))
        page.click('#start')
        expect(page.locator('#observation')).to_contain_text('Distance')
        game=page.frame_locator('iframe:visible')
        expect(game.locator('canvas')).to_have_count(2)
        page.keyboard.press('u')
        expect(page.locator('#actions')).to_contain_text('use_special')
        page.wait_for_timeout(800)
        page.screenshot(path='/private/tmp/wars-'+str(stage)+'.png')
        print(stage,page.locator('#clock').inner_text(),page.locator('#notice').inner_text())
        assert not errors,errors
        page.click('#leave')
    page.click('#fightOpen')
    page.select_option('#fightClock',index=1)
    page.locator('.slot select').first.select_option('Scripted')
    page.click('#start')
    expect(page.locator('#clock')).to_contain_text('2s',timeout=10000)
    assert not errors,errors
    assert not page.locator('#notice').inner_text()
    print('Tactical match reached',page.evaluate('views[0].tick'))
    browser.close()
