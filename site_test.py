from playwright.sync_api import sync_playwright
from pathlib import Path
from secrets import token_hex
from subprocess import run, Popen
import os, time
from urllib.request import urlopen

url = 'http://127.0.0.1:4174'
server = Popen(['node', 'server.mjs'], env=dict(os.environ, PORT='4174', DB=':memory:'))
handle, password = 'pilot'+token_hex(4), token_hex(16)
try:
    time.sleep(.5)
    assert server.poll() is None
    assert urlopen(url+'/download').headers['Content-Type']=='application/x-apple-diskimage'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(url, wait_until="networkidle")
        assert page.locator('#games h2').inner_text()=='MarsX'
        assert page.locator('.shots img').count()==7
        page.screenshot(path='/private/tmp/riff-web.png')
        for button in page.locator('.shots button').all():
            button.click()
            page.locator('.gallery img').evaluate('img=>img.decode()')
        assert page.locator('.caption').inner_text()=='Olympus Breach'
        with page.expect_download(timeout=30000) as download:
            page.click('#download')
        file=download.value
        assert file.suggested_filename=='Riff-Launcher-arm64.dmg'
        assert file.path().stat().st_size == Path('dist',file.suggested_filename).stat().st_size
        page.click('text=Scoreboard')
        page.wait_for_selector('.board button')
        page.click('text=Co-op')
        page.wait_for_selector('text=No scores yet',timeout=5000)
        page.click('dialog>button')
        def submit(join=False):
            page.click('#switch')
            if join:
                page.click('#changeAuth')
            page.fill('[name=handle]',handle)
            page.fill('[name=password]',password)
            page.click('form button')
            page.wait_for_selector('text='+handle)
        submit(True)
        page.reload()
        assert page.locator('#games h2').inner_text()=='MarsX'
        page.click('#switch')
        page.wait_for_selector('#access',state='hidden')
        assert page.request.get(url+'/web/library').status==401
        submit()
        assert not errors, errors
        print("Web signup, refresh, download, logout and login passed")
        browser.close()
    if os.getenv('WEB_ONLY'): raise SystemExit(0)
    run(['node','prepare.mjs'],env=dict(os.environ,RIFF_SERVER=url,RIFF_TEST="1"),check=True)
    run(['node_modules/.bin/electron','.','--smoke'],env=dict(os.environ,TEST_HANDLE=handle,TEST_PASSWORD=password),check=True,timeout=60)
    run(['node_modules/.bin/electron','.','--smoke','--duo'],check=True,timeout=70)
finally:
    server.terminate()
    server.wait()
