"""Measure Web Audio output in Chrome after preparing test-game with a live server."""
import json
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

launcher = Path('test-game/launcher')
origin = json.loads((launcher/'server.json').read_text())['origin']
packs = {}
for item in json.load(urlopen(origin+'/riff/packs')):
    if not item['playable']:
        continue
    with ZipFile(BytesIO(urlopen(origin+'/riff/download/'+item['hash']).read())) as archive:
        pack = {key: archive.read(name).decode() for key, name in [
            ('renderer','client/renderer.js'), ('adapter','ai/textAdapter.js'), ('rules','ai/rules.md')]}
        pack['schema'] = json.loads(archive.read('ai/actions.schema.json'))
        packs[item['hash']] = pack

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--allow-file-access-from-files','--enable-unsafe-swiftshader'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script('if(window===top)window.riff={installed:async()=>[],download:async()=>{},load:async h=>('+json.dumps(packs)+')[h]}')
    page.add_init_script("""if(window===top){
      const connect=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(dest,...args){
        if(dest===this.context.destination){
          window.meter=this.context.createAnalyser()
          connect.call(this,meter)
          return connect.call(meter,dest)
        }
        return connect.call(this,dest,...args)
      }
      window.peak=()=>{
        if(!window.meter)return 0
        const data=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
      }
    }""")
    page.goto((launcher/'index.html').resolve().as_uri(),wait_until='networkidle')
    page.set_default_timeout(8000)
    def wait_for(expression):
        for _ in range(160):
            if page.evaluate(expression):
                return
            page.wait_for_timeout(50)
        raise AssertionError((expression, errors, page.locator('#notice').inner_text()))
    def audible(name):
        wait_for('peak()>.01')
        print(name,'peak',page.evaluate('peak()'))
    def silent():
        page.wait_for_timeout(220)
        assert page.evaluate('peak()') < .0001
    for i in range(3):
        card = page.locator('#arcade button').nth(i)
        card.click()
        page.keyboard.press('Space')
        audible(card.inner_text())
        page.click('#arcAudio')
        silent()
        page.click('#arcAudio')
        audible('resumed')
        page.click('#arcExit')
        silent()
    for game, button in [('MarsX','#download'),('Billionaire Wars','#fightOpen')]:
        page.click(button)
        if game=='MarsX':
            page.click('#arena')
        page.click('#start')
        wait_for("phase==='PLAYING' && views[0]?.tick>2")
        audible(game)
        page.click('#sound')
        silent()
        page.click('#sound')
        audible('resumed')
        page.click('#leave')
        silent()
    assert not errors, errors
    browser.close()
