"""Switch the public site address everywhere, e.g.:  python3 tools/set_domain.py https://manabi.jp/
Also writes CNAME for GitHub Pages. Server env APP_URL / ALLOWED_ORIGINS must be updated on Render too."""
import sys, re, os
new = sys.argv[1].rstrip('/') + '/'
OLD = 'https://talukdershorifs-boop.github.io/kanji-no-kagi/'
ROOT = os.path.join(os.path.dirname(__file__), '..')
for f in ['index.html', 'kanji.html', 'robots.txt', 'sitemap.xml', 'llms.txt', 'manifest.json']:
    p = os.path.join(ROOT, f)
    if os.path.exists(p):
        s = open(p, encoding='utf-8').read(); n = s.replace(OLD, new)
        if n != s: open(p, 'w', encoding='utf-8').write(n); print('updated', f)
host = re.sub(r'^https?://', '', new).split('/')[0]
open(os.path.join(ROOT, 'CNAME'), 'w').write(host + '\n'); print('CNAME ->', host)
