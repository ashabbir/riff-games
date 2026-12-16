"""Run an isolated desktop integration test without touching the player's database."""
import os
import subprocess
import time
from urllib.request import urlopen

url = 'http://127.0.0.1:4174'
server = subprocess.Popen(['node', 'server.mjs'], env=dict(os.environ, PORT='4174', DB=':memory:'))
try:
    for _ in range(50):
        time.sleep(.1)
        if server.poll() is not None:
            raise RuntimeError('Test server failed to start')
        try:
            with urlopen(url+'/lobby', timeout=1) as response:
                break
        except OSError:
            continue
    else:
        raise TimeoutError('No test server')
    subprocess.run(['node', 'prepare.mjs'], env=dict(os.environ, RIFF_SERVER=url,RIFF_TEST="1"), check=True)
    subprocess.run(['node_modules/.bin/electron', '.', '--smoke'], timeout=60, check=True)
finally:
    if server.poll() is None:
        server.terminate()
        server.wait()

