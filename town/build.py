#!/usr/bin/env python3
"""Put Odd Jobs Town together (run from the lawn-mower-game folder:  python3 town/build.py).

The town is Grass Routes' own 3D engine with town/world3d.js pasted onto the end of its code: a town you drive round,
the 3D Leaf Me Alone, and a frame the 2D games open in. Grass Routes' index-3d.html is read, never changed.

  dist/town/index.html + game.min.js      the 3D town, Grass Routes and the 3D leaf game (three.js packed inside)
  dist/town/town.js                       the shared wallet (every game page loads it first)
  dist/town/games/<game>/                 the 2D games, copied from their repos (see GAMES)
  python3 town/build.py --leaf            dist/leaf-3d/: the 3D Leaf Me Alone on its own, for game sites (no town, no wallet)
  python3 town/build.py --play            without the Ko-fi link, for the Google Play app
  python3 town/build.py --demo            for a private Claude demo link (Phaser and fonts of the 2D games from public CDNs)

The other games are read from folders next to this one (../pane-relief and so on), on the branch named in GAMES
(no checkout needed: git archive reads the branch). Each game page gets two lines at the very top of <head>:
window.__PORTAL = 'town' and town.js. The games' own code is not changed."""
import json, io, os, re, shutil, subprocess, sys, tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOWN = os.path.join(ROOT, 'town')
PARENT = os.path.dirname(ROOT)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import portal_build as PB

# folder in games/, repo folder, branch
GAMES = [
    ('pane-relief', 'pane-relief', 'origin/claude/project-thread-j5qvit'),
    ('bale-out', 'bale-out', 'origin/claude/project-thread-6x2jj0'),
    ('tide-and-seek', 'tide-and-seek', 'origin/claude/project-thread-ydv3my'),
    ('dough-nut', 'dough-nut', 'origin/claude/project-thread-jcp4xs'),
    ('weed-it-and-reap', 'weed-it-and-reap', 'origin/claude/project-thread-6uvdf9'),
]
SKIP = ('tests', 'tools', 'portals', 'README.md', 'KIT_README.md', 'package.json', '.gitignore', 'node_modules')
DEMO, PLAY, LEAF = '--demo' in sys.argv, '--play' in sys.argv, '--leaf' in sys.argv
OUT = os.path.join(ROOT, 'dist', 'leaf-3d' if LEAF else 'town')
PHASER_CDN = 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js'
FONTS_CDN = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600;700;800'
             '&family=Gochi+Hand&display=swap">')
# older iPhones (iOS 15 and before) have no canvas roundRect, and pages that use it stop working
OLD_PHONES = ("<script>[window.CanvasRenderingContext2D, window.Path2D].forEach(function (C) { if (!C || C.prototype.roundRect) return;"
    " C.prototype.roundRect = function (x, y, w, h, r) { var c = [].concat(r || 0), k = function (i) { return Math.max(0, Math.min(c[i % c.length], Math.abs(w) / 2, Math.abs(h) / 2)); };"
    " this.moveTo(x + k(0), y); this.arcTo(x + w, y, x + w, y + h, k(1)); this.arcTo(x + w, y + h, x, y + h, k(2));"
    " this.arcTo(x, y + h, x, y, k(3)); this.arcTo(x, y, x + w, y, k(0)); this.closePath(); return this; }; });</script>")
HOOK = OLD_PHONES + "<script>window.__PORTAL = 'town';</script><script src=\"../../town.js\"></script>"


def swap(html, old, new, what):
    if html.count(old) != 1: sys.exit('Grass Routes changed (%s): update town/build.py' % what)
    return html.replace(old, new)


def town_js():
    """world3d.js with play3d.js (today's jobs, the route, coins) pasted in just before its start-up lines."""
    read = lambda f: open(os.path.join(TOWN, f), encoding='utf-8').read()
    return swap(read('world3d.js'), '// start in town (unless', read('play3d.js') + '\n// start in town (unless', 'the town start')


def world():
    """Grass Routes + town/world3d.js, packed with three.js into game.min.js."""
    html = open(os.path.join(ROOT, 'index-3d.html'), encoding='utf-8').read()
    a = html.index('<script type="module">'); b = html.index('</script>', a)
    html = html[:b] + town_js() + html[b:]
    html, n = re.subn(r'(?m)^if \(FIRST_VISIT\) firstStraightIn\(\);.*$', 'W3_boot(FIRST_VISIT);', html)      # (the whole line, however it ends)
    if n != 1: sys.exit('Grass Routes changed (the start-up line): update town/build.py')
    if LEAF:
        first = "<script>window.__PORTAL = 'leaf3d'; window.__W3_ONLY = 'leaf';</script>\n"
        html = html.replace('<title>', '<title>Leaf Me Alone · ', 1)
    else:
        # a brand-new Grass Routes business starts with the town wallet's money, not its own $15
        first = OLD_PHONES + "<script>window.__PORTAL = 'town';" + (' window.__COFFEE = false;' if PLAY else '') + "</script>\n"
    html = swap(html, 'function pauseGame() {\n', "function pauseGame() {\n  if (document.body.classList.contains('inleaf')) return leafPause();\n", 'the pause card')
    html = swap(html, 'if (!G.started || G.finished || RUN.watch ||', 'if (!G.started || G.finished || RUN.leaf || RUN.watch ||', 'saving a run')   # (a leaf job is not a lawn to carry on with)
    html = swap(html, '<script src="lang/es.js"></script>', first + '<script src="lang/es.js"></script>\n<script src="lang/town-es.js"></script>', 'the language line')
    html = swap(html, "if (!G.finished && $('intro').classList.contains('hidden')) pop(G.mower.x", "if (!G.finished && !document.body.classList.contains('intown') && $('intro').classList.contains('hidden')) pop(G.mower.x", 'the steering hint')   # (the welcome card says it)
    # iPhones also call sleeping sound "interrupted", and only a finished tap may wake it (newer Grass Routes does this itself)
    if "state !== 'running' && !PAUSE.on" not in html:
        html = swap(html, "if (this.ctx.state === 'suspended') this.ctx.resume(); return; }",
                    "if (this.ctx.state !== 'running' && !document.body.classList.contains('paused')) this.ctx.resume().catch(() => {}); return; }", 'starting the sound')
        html = swap(html, "window.addEventListener('pointerdown', () => SFX.init());",
                    "window.addEventListener('pointerdown', () => SFX.init());\nwindow.addEventListener('touchend', () => SFX.init(), { passive: true });", 'waking the sound')
    if not LEAF:                                    # the town shows whole dollars everywhere (the price of a litre of gas keeps its cents)
        html = html.replace("'$' + v.toFixed(2)", "'$' + Math.round(v)")
        html = html.replace("function dollars(v) { return v.toFixed(2).replace('.00', ''); }", 'function dollars(v) { return Math.round(v); }')
        html = re.sub(r'\$\$\{((?![^}]*gasPrice)[^{}]*?)\.toFixed\(2\)\}', r'$${Math.round(\1)}', html)
    packed = PB.bundle(html, PB.fetch('three@' + PB.THREE), OUT)
    if not packed: sys.exit('Could not pack the game (esbuild is missing for this computer).')
    packed = re.sub(r'<link rel="manifest"[^>]*>\s*', '', packed)
    if not LEAF:                                    # its own name in the browser, in a shared link and on a home screen
        packed = re.sub(r'<title>[^<]*</title>', '<title>Odd Jobs Town</title>\n<meta name="apple-mobile-web-app-title" content="Odd Jobs Town">\n<meta name="apple-mobile-web-app-capable" content="yes">', packed, count=1)
        packed = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="A little town of odd jobs: drive round in a pickup and play the game behind each door.">', packed, count=1)
        packed = re.sub(r'<meta property="og:[^>]*>\s*', '', packed)
    if 'cdn.jsdelivr.net' in packed: sys.exit('A jsdelivr link is left in index-3d.html: update tools/portal_build.py.')
    if DEMO:        # (a private Claude demo page wants a short description of itself)
        packed = packed.replace('</title>', '</title>\n<meta name="claude:search" content="Odd Jobs Town is a small 3D town you drive around in a pickup truck. Each sign is an odd job that opens a game: mowing lawns, raking leaves, cleaning windows, baking, weeding, beach treasure and hauling hay. All jobs pay into one wallet with one tool shop. It looks like a sunny toy neighborhood with paper menus.">', 1)
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(packed)
    for d in ('lang', 'fonts'): shutil.copytree(os.path.join(ROOT, d), os.path.join(OUT, d))
    shutil.copy(os.path.join(TOWN, 'town-es.js'), os.path.join(OUT, 'lang', 'town-es.js'))


def old_css(value):
    """'inset: a b c d' written out as top, right, bottom, left (iPhones before iOS 14.5 skip the short word)."""
    parts, depth, word = [], 0, ''
    for ch in value.strip():
        depth += (ch == '(') - (ch == ')')
        if ch.isspace() and depth == 0:
            if word: parts.append(word)
            word = ''
        else: word += ch
    if word: parts.append(word)
    top = parts[0]; right = parts[1] if len(parts) > 1 else top
    return 'top: %s; right: %s; bottom: %s; left: %s' % (top, right, parts[2] if len(parts) > 2 else top, parts[3] if len(parts) > 3 else right)


def old_phones():
    """Every page, style sheet and script of the package, made to work on older iPhones too."""
    for d, dirs, files in os.walk(OUT):
        dirs[:] = [x for x in dirs if x != 'vendor']
        for f in files:
            if not f.endswith(('.html', '.css', '.js')): continue
            path = os.path.join(d, f)
            text = open(path, encoding='utf-8').read()
            new = re.sub(r'(?<![-\w.])inset\s*:\s*((?=[-0-9a-z(])[^;}"\'`]+)(?=[;}"\'`])', lambda m: old_css(m.group(1)), text)
            def tall(m):                    # a height set only in dvh (iOS 15.4 on) gets a plain one in front
                if 'max-height' in new[max(0, m.start() - 70):m.start()]: return m.group(0)
                return 'max-height: calc(100vh - %s); %s' % (m.group(1), m.group(0))
            new = re.sub(r'max-height: calc\(100dvh - (\d+px)\)', tall, new)
            if new != text: open(path, 'w', encoding='utf-8').write(new)


# iPhones before iOS 15.4 throw away a style rule that uses :has(), so the two that matter become plain classes set by a few lines of script
HAS = {'body:has(#results:not(.hidden))': ('body.resultsup', 'results'), 'body:has(#toolBtn:not(.hidden))': ('body.toolup', 'toolBtn')}
HAS_SCRIPT = """<script>(function () { var w = %s; function see() { for (var c in w) { var el = document.getElementById(w[c]); document.body.classList.toggle(c, !!el && !el.classList.contains('hidden')); } }
document.addEventListener('DOMContentLoaded', function () { var m = new MutationObserver(see); for (var c in w) { var el = document.getElementById(w[c]); if (el) m.observe(el, { attributes: true, attributeFilter: ['class'] }); } see(); }); })();</script>"""


def no_has():
    path = os.path.join(OUT, 'index.html')
    html = open(path, encoding='utf-8').read()
    words = {}
    for old, (new, el) in HAS.items():
        if old in html:
            html = html.replace(old, new)
            words[new.split('.')[1]] = el
    if words: html = html.replace('</head>', HAS_SCRIPT % json.dumps(words) + '\n</head>', 1)
    open(path, 'w', encoding='utf-8').write(html)


# Snow Way Out is a 3D game of its own, copied from its branch with the same 3D engine packed beside it.
SNOW = ('snow-plow-game', '17cd2d6')   # pinned to the commit its thread tested for the town
# It began as a copy of Grass Routes and still reads some of its save names, so inside the town those get a drawer of their own.
SNOW_SAVES = """<style>@media (orientation: portrait) { .town-tab { top: 108px !important; } }</style><script>(function () { var P = Storage.prototype; ['getItem', 'setItem', 'removeItem'].forEach(function (n) { var f = P[n]; P[n] = function (k) { var a = [].slice.call(arguments); if (/^lmg/.test(a[0]) && a[0] !== 'lmg3d_lang') a[0] = 'snowway_' + a[0]; return f.apply(this, a); }; }); })();</script>"""


def snow():
    src = os.path.join(PARENT, SNOW[0])
    if not os.path.isdir(src): sys.exit(f'Missing {src}: clone the {SNOW[0]} repo next to this one.')
    subprocess.call(['git', '-C', src, 'fetch', '-q', 'origin'])
    dest = os.path.join(OUT, 'games', 'snow-way-out')
    data = subprocess.check_output(['git', '-C', src, 'archive', '--format=tar', SNOW[1], 'index.html', 'lang', 'fonts', 'tools/portal_build.py'])
    with tarfile.open(fileobj=io.BytesIO(data)) as t: t.extractall(dest, filter='data')
    import importlib.util
    spec = importlib.util.spec_from_file_location('snow_portal', os.path.join(dest, 'tools', 'portal_build.py'))
    sp = importlib.util.module_from_spec(spec); sys.dont_write_bytecode = True; spec.loader.exec_module(sp)
    def engine(name):                               # 'three@0.160.0/build/…' out of the engine Grass Routes already fetched
        pkg, rest = name.split('/', 1)
        with open(os.path.join(PB.fetch(pkg), rest), 'rb') as f: return f.read()
    sp.fetch = engine
    path = os.path.join(dest, 'index.html')
    page = open(path, encoding='utf-8').read()
    for rel, content in sp.engine_files(page).items():
        os.makedirs(os.path.dirname(os.path.join(dest, 'vendor', rel)), exist_ok=True)
        open(os.path.join(dest, 'vendor', rel), 'wb').write(content)
    page = page.replace(sp.CDN, './vendor/')
    page = re.sub(r'\s*<link rel="(?:manifest|modulepreload)"[^>]*>', '', page)
    page = page.replace('<head>', '<head>\n' + SNOW_SAVES, 1)
    open(path, 'w', encoding='utf-8').write(page)
    shutil.rmtree(os.path.join(dest, 'tools'))
    inject(path)


def inject(path):
    html = open(path, encoding='utf-8').read()
    if 'town.js' in html: return
    i = html.index('<head>') + len('<head>')
    j = html.find('<meta charset="utf-8">', i)      # keep the charset line first
    if j != -1 and j - i < 20: i = j + len('<meta charset="utf-8">')
    html = html[:i] + '\n' + HOOK + html[i:]
    if DEMO:
        html = html.replace('src="vendor/phaser.min.js"', f'src="{PHASER_CDN}"').replace('</head>', FONTS_CDN + '\n</head>', 1)
    open(path, 'w', encoding='utf-8').write(html)


def copy_branch(repo, branch, dest):
    data = subprocess.check_output(['git', '-C', repo, 'archive', '--format=tar', branch])
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        for m in t.getmembers():
            if m.name.split('/')[0] in SKIP: continue
            t.extract(m, dest, filter='data')


def main():
    PB.clear(OUT)
    os.makedirs(OUT)
    world()
    if not LEAF:
        shutil.copy(os.path.join(TOWN, 'town.js'), OUT)
        for icon in ('icon-192.png', 'icon-512.png'): shutil.copy(os.path.join(ROOT, icon), OUT)   # (Add to Home Screen)
        for folder, repo, branch in GAMES:
            src = os.path.join(PARENT, repo)
            if not os.path.isdir(src): sys.exit(f'Missing {src}: clone the {repo} repo next to this one.')
            subprocess.call(['git', '-C', src, 'fetch', '-q', 'origin'])
            dest = os.path.join(OUT, 'games', folder)
            copy_branch(src, branch, dest)
            if DEMO:
                for d in ('vendor', 'fonts'): shutil.rmtree(os.path.join(dest, d), ignore_errors=True)
                # a game that points at its own font files gets the town's copies of the same ones
                for f in os.listdir(os.path.join(dest, 'game')):
                    if not f.endswith('.css'): continue
                    path = os.path.join(dest, 'game', f)
                    css = open(path, encoding='utf-8').read()
                    if "url('../fonts/" in css: open(path, 'w', encoding='utf-8').write(css.replace("url('../fonts/", "url('../../../fonts/"))
            if DEMO:                        # the same for fonts a game page fetches ahead of time
                path = os.path.join(dest, 'index.html')
                page = open(path, encoding='utf-8').read()
                if 'href="fonts/' in page: open(path, 'w', encoding='utf-8').write(page.replace('href="fonts/', 'href="../../fonts/'))
            inject(os.path.join(dest, 'index.html'))
        snow()
    old_phones()
    no_has()
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    print(f'Built {OUT} ({total / 1e6:.1f} MB). Try it: cd {os.path.relpath(OUT, ROOT)} && python3 -m http.server 8000')


if __name__ == '__main__':
    main()
