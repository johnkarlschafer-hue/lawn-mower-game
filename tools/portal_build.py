#!/usr/bin/env python3
"""Make the packages for game sites (run from the project folder:  python3 tools/portal_build.py).

  dist/grass-routes-crazygames.zip  a full copy of the game for CrazyGames: the 3D engine is included
                                    (no outside downloads) and it talks to the CrazyGames SDK.
                                    Upload a new one whenever there's an update worth sharing.
  dist/grass-routes-newgrounds.zip  the same complete copy for Newgrounds (without the CrazyGames SDK).
                                    Upload a new one when there's an update worth sharing.
Needs npm (to fetch the 3D engine the first time)."""
import os, re, shutil, subprocess, sys, tarfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
CACHE = os.path.join(DIST, '.cache')
THREE, SHIMS, ESBUILD = '0.160.0', '1.10.0', '0.24.2'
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

def clear(path):
    """Get rid of last time's build. Where deleting isn't allowed, move it into dist/_old instead."""
    if not os.path.exists(path): return
    try:
        shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    except OSError:
        import time
        old = os.path.join(DIST, '_old'); os.makedirs(old, exist_ok=True)
        os.rename(path, os.path.join(old, time.strftime('%Y%m%d-%H%M%S-') + os.path.basename(path)))

def zipdir(src, dst):
    clear(dst)
    with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(src):
            for f in files:
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, src))

def esbuild_bin():
    """The esbuild tool (it packs the game and the 3D engine into one small file). Fetched once, like the engine."""
    import platform
    osname = {'Linux': 'linux', 'Darwin': 'darwin', 'Windows': 'win32'}.get(platform.system())
    arch = {'x86_64': 'x64', 'AMD64': 'x64', 'arm64': 'arm64', 'aarch64': 'arm64'}.get(platform.machine())
    if not osname or not arch: return None
    pkg = fetch('@esbuild/%s-%s@%s' % (osname, arch, ESBUILD))
    exe = os.path.join(pkg, 'esbuild.exe' if osname == 'win32' else os.path.join('bin', 'esbuild'))
    if osname != 'win32': os.chmod(exe, 0o755)
    return exe

def bundle(html, three, out):
    """Pack the game's code and the parts of the 3D engine it uses into one minified file, game.min.js.
    One download instead of ~45, and about half the size: the game starts faster."""
    exe = esbuild_bin()
    if not exe: return None
    work = os.path.join(CACHE, 'bundle')
    os.makedirs(work, exist_ok=True)
    if not os.path.isdir(os.path.join(work, 'node_modules', 'three')):
        shutil.copytree(three, os.path.join(work, 'node_modules', 'three'))
    a = html.index('<script type="module">'); b = html.index('</script>', a)
    js = html[a + len('<script type="module">'):b]
    open(os.path.join(work, 'game.js'), 'w', encoding='utf-8').write(js)
    subprocess.check_call([exe, 'game.js', '--bundle', '--minify', '--keep-names', '--format=esm', '--target=es2020',
                           '--outfile=' + os.path.join(out, 'game.min.js'), '--log-level=warning'], cwd=work)
    html = html[:a] + '<script type="module" src="game.min.js"></script>' + html[b + len('</script>'):]
    html = re.sub(r'<!--[^>]*older iPhones[^>]*-->\s*', '', html, flags=re.S)
    html = re.sub(r'<script async src="[^"]*es-module-shims[^"]*"></script>\s*', '', html)
    html = re.sub(r'<script type="importmap">.*?</script>\s*', '', html, flags=re.S)
    html = re.sub(r'<!-- start fetching all the engine.*?-->\s*', '', html, flags=re.S)
    html = re.sub(r'<link rel="modulepreload"[^>]*>\s*', '', html)      # (everything is in one file here)
    return html

# CrazyGames wants saves to go through their "Data module" (so progress follows a player who signs in, on any device,
# and isn't lost when the browser clears its storage). The game itself keeps using the browser's storage as before;
# this little helper, put in front of it, copies everything into the Data module and brings it back on the next visit.
CG_SAVE = """<script>window.__PORTAL = "crazygames";</script>
<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
<script>
(function () {
  var SDK = window.CrazyGames && window.CrazyGames.SDK, KEY = 'grassRoutesSave', mine = function (k) { return /^lmg/.test(k); };
  if (!SDK) { window.__cgReady = Promise.resolve(); return; }
  window.__cgInit = SDK.init();
  var ready = window.__cgInit.then(function () {
    try { SDK.game.loadingStart(); window.__cgLoading = true; } catch (e) {}   // the loading clock: the game stops it when its first picture is ready
    try {
      var blob = JSON.parse(SDK.data.getItem(KEY) || 'null'), here = +localStorage.getItem('lmg_syncT') || 0;
      if (blob && blob.t > here) {                       // the saved copy is newer (another device, or cleared storage)
        for (var k in blob.v) localStorage.setItem(k, blob.v[k]);
        localStorage.setItem('lmg_syncT', blob.t);
      }
    } catch (e) {}
    var timer = 0, save = function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        try {
          var v = {}, size = 0, t = Date.now();
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (!mine(k) || k === 'lmg_syncT') continue;
            var val = localStorage.getItem(k);
            if (val.length > 40000) continue;            // long ghost recordings stay on this device only
            if (size + val.length > 800000) break;      // keep well under CrazyGames' 1 MB
            v[k] = val; size += val.length + k.length;
          }
          SDK.data.setItem(KEY, JSON.stringify({ t: t, v: v }));
          Storage.prototype.setItem.call(localStorage, 'lmg_syncT', t);
        } catch (e) {}
      }, 1500);
    };
    var set = Storage.prototype.setItem, rem = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === localStorage && mine(k) && k !== 'lmg_syncT') save(); };
    Storage.prototype.removeItem = function (k) { rem.call(this, k); if (this === localStorage && mine(k)) save(); };
  });
  // start the game once the saves are back (or after 5 seconds, whatever happens)
  window.__cgReady = Promise.race([ready.catch(function () {}), new Promise(function (r) { setTimeout(r, 5000); })]);
})();
</script>
"""

# The play log (where players stop) is only for places that allow outside counters: John's own sites, itch.io and the town
# (John, 27 Dec 2026). Every other game site's copy gets the game without it.
def without_playlog(html):
    page, n = re.subn(r'// <playlog>.*?// </playlog>', "const makePlayLog = () => ({ step() {}, stop() {}, on: false });   // (left out of this copy)", html, flags=re.S)
    if n != 1: sys.exit('The <playlog> marks are gone from the game file: update tools/portal_build.py.')
    return page

def crazygames(site='crazygames', sdk=None):
    """A complete copy of the game for a game site (dist/<site>): the 3D engine is packed in, nothing is downloaded
    from elsewhere. CrazyGames also gets their SDK; other sites just get told which site they are."""
    if sdk is None:
        sdk = CG_SAVE
    out = os.path.join(DIST, site)
    clear(out)
    os.makedirs(out)
    three, shims = fetch('three@' + THREE), fetch('es-module-shims@' + SHIMS)
    html = open(os.path.join(ROOT, 'index-3d.html'), encoding='utf-8').read()
    if site not in ('itch', 'town'): html = without_playlog(html)
    try:
        packed = bundle(html, three, out)
    except Exception as e:
        print('Packing into one file did not work (%s), so using the separate files instead.' % e)
        packed = None
    if packed:
        packed = packed.replace('<script src="lang/es.js">', sdk + '<script src="lang/es.js">', 1)
        if '__cgReady' in sdk:     # wait for the saves to come back before the game starts
            packed = packed.replace('<script type="module" src="game.min.js"></script>',
                                    '<script type="module">await window.__cgReady; await import("./game.min.js");</script>', 1)
        packed = re.sub(r'<link rel="manifest"[^>]*>\s*', '', packed)
        if 'cdn.jsdelivr.net' in packed: sys.exit('A jsdelivr link is left in index-3d.html: update this script.')
        for d in ('lang', 'fonts'):
            shutil.copytree(os.path.join(ROOT, d), os.path.join(out, d))
        open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(packed)
        zipdir(out, os.path.join(DIST, 'grass-routes-%s.zip' % site))
        print(site + ': packed into one file, game.min.js', os.path.getsize(os.path.join(out, 'game.min.js')) // 1024, 'KB')
        return
    os.makedirs(os.path.join(out, 'lib'), exist_ok=True)
    shutil.copy(os.path.join(three, 'build', 'three.module.min.js'), os.path.join(out, 'lib', 'three.module.min.js'))
    for d in JSM:
        shutil.copytree(os.path.join(three, 'examples', 'jsm', d), os.path.join(out, 'lib', 'jsm', d))
    shutil.copy(os.path.join(shims, 'dist', 'es-module-shims.js'), os.path.join(out, 'lib', 'es-module-shims.js'))
    for d in ('lang', 'fonts'):
        shutil.copytree(os.path.join(ROOT, d), os.path.join(out, d))
    html = html.replace('https://cdn.jsdelivr.net/npm/three@%s/build/three.module.min.js' % THREE, './lib/three.module.min.js')
    html = html.replace('https://cdn.jsdelivr.net/npm/three@%s/examples/jsm/' % THREE, './lib/jsm/')
    html = html.replace('https://cdn.jsdelivr.net/npm/es-module-shims@%s/dist/es-module-shims.js' % SHIMS, './lib/es-module-shims.js')
    if 'cdn.jsdelivr.net' in html: sys.exit('A jsdelivr link is left in index-3d.html: update this script.')
    html = html.replace('<script type="importmap">', sdk + '<script type="importmap">', 1)
    html = re.sub(r'<link rel="manifest"[^>]*>\s*', '', html)
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
    zipdir(out, os.path.join(DIST, 'grass-routes-%s.zip' % site))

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
    """Newgrounds wants the whole game uploaded (a "window" onto another website isn't accepted), so it gets the
    same complete copy as CrazyGames, without the CrazyGames SDK."""
    crazygames('newgrounds', '<script>window.__PORTAL = "newgrounds";</script>\n')

def newgrounds_window():
    """(old) A small "window" onto grass-routes.pages.dev. Not used any more."""
    out = os.path.join(DIST, 'newgrounds')
    clear(out)
    os.makedirs(out)
    open(os.path.join(out, 'index.html'), 'w').write(WRAPPER)
    zipdir(out, os.path.join(DIST, 'grass-routes-newgrounds.zip'))

if __name__ == '__main__':
    crazygames(); newgrounds()
    for f in ('grass-routes-crazygames.zip', 'grass-routes-newgrounds.zip'):
        print(f, os.path.getsize(os.path.join(DIST, f)) // 1024, 'KB')
