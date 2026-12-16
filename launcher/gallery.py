"""Capture the campaign artwork and each map from the prepared MarsX client."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--allow-file-access-from-files','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':800})
    page.set_default_timeout(8000)
    page.on('pageerror',lambda e:print('Error',e))
    page.on('console',lambda m:print(m.type,m.text[:350]) if m.type=='error' else None)
    page.goto(Path('game/index.html').absolute().as_uri(),wait_until='networkidle')
    for attempt in range(60):
        if page.evaluate('!!window.engineReady'):break
        page.wait_for_timeout(100)
    assert page.evaluate('!!window.engineReady')
    def capture(name):
        page.wait_for_timeout(500)
        page.screenshot(path='site/images/marsx-'+str(name)+'.jpg',type='jpeg',quality=88)
        print('Captured',name,flush=True)
    page.evaluate('home.style.display="none";cover()')
    capture('cover')
    for i in range(6):
        page.evaluate('i=>{selectMission(i); start(level)}',i)
        page.wait_for_timeout(650)
        assert page.evaluate('time>0')
        capture(i)
    browser.close()
