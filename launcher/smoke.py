"""Run after prepare.mjs with the matching local server online."""
from pathlib import Path
from io import BytesIO
from hashlib import sha256
import json
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

launcher=Path('game/launcher')
origin=json.loads((launcher/'server.json').read_text())['origin']
active=json.load(urlopen(origin+'/riff/active'))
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
    expect(page.locator('#gameName')).to_have_text('MarsX')
    page.screenshot(path='/private/tmp/library.png')
    page.click('#download')
    page.click('#installed')
    page.click('#arena')
    page.click('#start')
    expect(page.locator('#observation')).to_contain_text('Colony')
    game=page.frame_locator('iframe:visible')
    expect(game.locator('canvas')).to_have_count(2)
    page.wait_for_timeout(1400)
    page.screenshot(path='/private/tmp/match.png')
    hud=game.locator('canvas:not([data-engine])')
    hud.click(position={'x':360,'y':210},timeout=4500)
    hud.press('z')
    hud.click(position={'x':410,'y':285},timeout=4500)
    expect(page.locator('#actions')).to_contain_text('Cannon')
    expect(page.locator('#observation')).to_contain_text('Cannon')
    expect(page.locator('#notice')).to_be_empty()
    page.click('#leave')
    page.click('#arena')
    page.locator('#slots select').first.select_option('Scripted')
    page.click('#start')
    expect(page.locator('#observation')).to_contain_text('Colony')
    page.select_option('#perspective','1')
    page.click('#pause')
    assert page.locator('#pause').inner_text()=='Resume'
    page.click('#leave')
    assert not errors, errors
    browser.close()
