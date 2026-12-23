#!/usr/bin/env python3
"""Put Odd Jobs Town together (run from the lawn-mower-game folder:  python3 town/build.py).

  dist/town/index.html, map.js, town.js, town.css, fonts/   the town map
  dist/town/games/grass-routes/                              this repo's game (index-3d.html becomes index.html)
  dist/town/games/pane-relief/, leaf-me-alone/, bale-out/    the other games, copied from their repos
  python3 town/build.py --play                               without the Ko-fi link, for the Google Play app
  python3 town/build.py --demo                               the same, for a private Claude demo link (see DEMO)

The other games are read from folders next to this one (../pane-relief and so on), on the branch named in GAMES
(no checkout needed: git archive reads the branch). Each game page gets two lines at the very top of <head>:
window.__PORTAL = 'town' and town.js, which shares the wallet and adds the Town tab. The games' own code is not changed.
The games still load three.js / nothing else from the internet the same way they do on their websites; the Android
version will pack three.js inside, like tools/portal_build.py does."""
import io, os, shutil, subprocess, sys, tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOWN = os.path.join(ROOT, 'town')
OUT = os.path.join(ROOT, 'dist', 'town')
PARENT = os.path.dirname(ROOT)

# folder in games/, repo folder, branch (None = the files as they are), what to leave out
GAMES = [
    ('pane-relief', 'pane-relief', 'origin/claude/project-thread-uleipd'),
    ('leaf-me-alone', 'leaf-me-alone', 'origin/claude/project-thread-697pgj'),
    ('bale-out', 'bale-out', 'origin/claude/project-thread-xj85cb'),
]
SKIP = ('tests', 'tools', 'README.md', 'KIT_README.md', 'package.json', '.gitignore', 'node_modules')
# --demo: a copy for a private Claude demo link, which may not carry outside files: Phaser and the two fonts come
# from public CDNs instead of the copies in vendor/ and fonts/ (the Android build keeps the copies, to work offline)
DEMO = '--demo' in sys.argv
# --play: the copy for the Google Play app, without the "For grown-ups" Ko-fi link (see TOWN_PLAN.md, section 7)
PLAY = '--play' in sys.argv
PHASER_CDN = 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js'
FONTS_CDN = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600;700;800'
             '&family=Gochi+Hand&display=swap">')
HOOK = "<script>window.__PORTAL = 'town';</script><script src=\"../../town.js\"></script>"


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


def inject_fonts(path):
    html = open(path, encoding='utf-8').read().replace('</head>', FONTS_CDN + '\n</head>', 1)
    open(path, 'w', encoding='utf-8').write(html)


def copy_branch(repo, branch, dest):
    data = subprocess.check_output(['git', '-C', repo, 'archive', '--format=tar', branch])
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        for m in t.getmembers():
            if m.name.split('/')[0] in SKIP: continue
            t.extract(m, dest, filter='data')


def main():
    if os.path.exists(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    for f in ('index.html', 'map.js', 'town.js', 'town.css', 'grownups.js'): shutil.copy(os.path.join(TOWN, f), OUT)
    if PLAY:
        page = os.path.join(OUT, 'index.html'); html = open(page, encoding='utf-8').read()
        open(page, 'w', encoding='utf-8').write(html.replace('<script src="town.js">', '<script>window.__COFFEE = false;</script>\n<script src="town.js">', 1))
    if DEMO: inject_fonts(os.path.join(OUT, 'index.html'))
    else: shutil.copytree(os.path.join(ROOT, 'fonts'), os.path.join(OUT, 'fonts'))

    gr = os.path.join(OUT, 'games', 'grass-routes')
    os.makedirs(gr)
    shutil.copy(os.path.join(ROOT, 'index-3d.html'), os.path.join(gr, 'index.html'))
    for d in (('lang',) if DEMO else ('fonts', 'lang')): shutil.copytree(os.path.join(ROOT, d), os.path.join(gr, d))
    if not DEMO:
        for f in ('icon-192.png', 'icon-512.png', 'manifest.json'): shutil.copy(os.path.join(ROOT, f), gr)
    inject(os.path.join(gr, 'index.html'))
    # the one change to a game: a brand-new Grass Routes business starts with the town wallet's money, not its own $15
    page = os.path.join(gr, 'index.html'); html = open(page, encoding='utf-8').read()
    start = "money: BIZ.startMoney,"
    if html.count(start) != 1: sys.exit('Grass Routes newCareer() changed: update the start-money line in town/build.py')
    html = html.replace(start, "money: window.TOWN ? TOWN.startMoney(BIZ.startMoney) : BIZ.startMoney,")
    open(page, 'w', encoding='utf-8').write(html)

    for folder, repo, branch in GAMES:
        src = os.path.join(PARENT, repo)
        if not os.path.isdir(src): sys.exit(f'Missing {src}: clone the {repo} repo next to this one.')
        subprocess.call(['git', '-C', src, 'fetch', '-q', 'origin'])
        dest = os.path.join(OUT, 'games', folder)
        copy_branch(src, branch, dest)
        if DEMO:
            for d in ('vendor', 'fonts'): shutil.rmtree(os.path.join(dest, d), ignore_errors=True)
        inject(os.path.join(dest, 'index.html'))
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    print(f'Built {OUT} ({total / 1e6:.1f} MB). Try it: cd dist/town && python3 -m http.server 8000')


if __name__ == '__main__':
    main()
