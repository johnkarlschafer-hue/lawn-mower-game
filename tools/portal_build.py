#!/usr/bin/env python3
"""Make the packages for game sites (run from the project folder:  python3 tools/portal_build.py).

  dist/grass-routes-crazygames.zip  a full copy of the game for CrazyGames: the 3D engine is included
                                    (no outside downloads) and it talks to the CrazyGames SDK.
                                    Upload a new one whenever there's an update worth sharing.
  dist/grass-routes-newgrounds.zip  a small "window" onto grass-routes.pages.dev: it updates by itself
                                    every time you git push.
Needs npm (to fetch the 3D engine the first time)."""
import os, re, shutil, subprocess, sys, tarfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
CACHE = os.path.join(DIST, '.cache')
THREE, SHIMS = '0.160.0', '1.10.0'
# the parts of the 3D engine's extras the game uses (and the ones they need themselves)
JSM = ['geometries', 'environments', 'utils', 'objects', 'postprocessing', 'shaders', 'math']

def fetch(pkg):
    os.makedirs(CACHE, exist_ok=True)
    name = pkg.replace('@', '-', 1) if not pkg.startswith('@') else pkg
    tgz = os.path.join(CACHE, name.split('/')[-1] + '.tgz')
    if not os.path.exists(tgz):
        out = subprocess.check_output(['npm', 'pack', pkg, '--silent'], cwd=CACHE, text=True).strip().splitlines()[-1]
        os.rename(os.path.join(CACHE, out), tgz)
    d = tgz[:-4]
    if not os.path.isdir(d):
        with tarfile.open(tgz) as t: t.extractall(d, filter='data')
    return os.path.join(d, 'package')

def zipdir(src, dst):
    if os.path.exists(dst): os.remove(dst)
    with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(src):
            for f in files:
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, src))

def crazygames():
    out = os.path.join(DIST, 'crazygames')
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(os.path.join(out, 'lib'))
    three, shims = fetch('three@' + THREE), fetch('es-module-shims@' + SHIMS)
    shutil.copy(os.path.join(three, 'build', 'three.module.js'), os.path.join(out, 'lib', 'three.module.js'))
    for d in JSM:
        shutil.copytree(os.path.join(three, 'examples', 'jsm', d), os.path.join(out, 'lib', 'jsm', d))
    shutil.copy(os.path.join(shims, 'dist', 'es-module-shims.js'), os.path.join(out, 'lib', 'es-module-shims.js'))
    for d in ('lang', 'fonts'):
        shutil.copytree(os.path.join(ROOT, d), os.path.join(out, d))
    html = open(os.path.join(ROOT, 'index-3d.html'), encoding='utf-8').read()
    html = html.replace('https://cdn.jsdelivr.net/npm/three@%s/build/three.module.js' % THREE, './lib/three.module.js')
    html = html.replace('https://cdn.jsdelivr.net/npm/three@%s/examples/jsm/' % THREE, './lib/jsm/')
    html = html.replace('https://cdn.jsdelivr.net/npm/es-module-shims@%s/dist/es-module-shims.js' % SHIMS, './lib/es-module-shims.js')
    if 'cdn.jsdelivr.net' in html: sys.exit('A jsdelivr link is left in index-3d.html: update this script.')
    sdk = ('<script>window.__PORTAL = "crazygames";</script>\n'
           '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n')
    html = html.replace('<script type="importmap">', sdk + '<script type="importmap">', 1)
    html = re.sub(r'<link rel="manifest"[^>]*>\s*', '', html)
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
    zipdir(out, os.path.join(DIST, 'grass-routes-crazygames.zip'))

WRAPPER = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no, viewport-fit=cover">
<title>Grass Routes</title>
<style>html, body { margin: 0; height: 100%; background: #2f4a2a; overflow: hidden; }
iframe { position: fixed; inset: 0; width: 100%; height: 100%; border: 0; }</style>
</head><body>
<!-- the game itself lives at grass-routes.pages.dev, so this page always shows the newest version -->
<iframe src="https://grass-routes.pages.dev/index-3d" allow="fullscreen; autoplay; gamepad; clipboard-write" allowfullscreen></iframe>
</body></html>
"""

def newgrounds():
    out = os.path.join(DIST, 'newgrounds')
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    open(os.path.join(out, 'index.html'), 'w').write(WRAPPER)
    zipdir(out, os.path.join(DIST, 'grass-routes-newgrounds.zip'))

if __name__ == '__main__':
    crazygames(); newgrounds()
    for f in ('grass-routes-crazygames.zip', 'grass-routes-newgrounds.zip'):
        print(f, os.path.getsize(os.path.join(DIST, f)) // 1024, 'KB')
