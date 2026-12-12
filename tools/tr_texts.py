"""Collect every English text shown in the app (content + UI), to be machine-translated into all app languages."""
import json, re, os
ROOT = os.path.join(os.path.dirname(__file__), '..')
JP = re.compile(r'[\u0980-\u09ff]')  # Bengali texts are skipped; English mixed with Japanese is kept
JA = re.compile(r'[\u3040-\u30ff\u4e00-\u9fff]')
EN = re.compile(r'[A-Za-z]{3,}')
S = set()
def walk(x):
    if isinstance(x, str):
        s = x.strip()
        if 2 < len(s) <= 400 and EN.search(s) and not JP.search(s) and not s.startswith('http') and len(re.findall(r'[A-Za-z]+', s)) >= (1 if not JA.search(s) else 2): S.add(s)
    elif isinstance(x, list):
        for y in x: walk(y)
    elif isinstance(x, dict):
        for v in x.values(): walk(v)
for f in ['job_agri', 'life', 'gnotes', 'jftnotes', 'grammar', 'kaiwa', 'jfttopics', 'jft', 'reading', 'vocab', 'jlpt']:
    p = os.path.join(ROOT, 'data', f + '.json')
    if os.path.exists(p): walk(json.load(open(p, encoding='utf-8')))
lg = os.path.join(ROOT, 'data', 'legal.json')
if os.path.exists(lg):
    for d in json.load(open(lg, encoding='utf-8'))['docs']:
        for o in [d['name']] + [sec['t'] for sec in d['s']] + [it for sec in d['s'] for it in sec['i']]: S.add(o['en'].strip())
a = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
for m in re.finditer(r"A\('((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\)", a):
    s = m.group(2).replace("\\'", "'").strip()
    if EN.search(s) and '${' not in s: S.add(s)
TEXTS = sorted(S)
if __name__ == '__main__': print(len(TEXTS))

# ---- kanji page (kanji.html + all.json): UI strings and English meanings ----
def _kanji_texts():
    out = set()
    k = open(os.path.join(ROOT, 'kanji.html'), encoding='utf-8').read()
    for m in re.finditer(r"P\('((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\)", k):
        s = m.group(2).replace("\\'", "'").strip()
        if s and '${' not in s and EN.search(s): out.add(s)
    m = re.search(r'const DATA = (\{.*?\});\n', k, re.S)
    if m:
        D = json.loads(m.group(1))
        for grp in ('k', 'w'):
            for v in (D.get('tr', {}).get(grp) or {}).values():
                if v and v[0] and EN.search(v[0]): out.add(v[0].strip())
        for v in (D.get('tr', {}).get('themes') or {}).values():
            if v and v[0]: out.add(v[0].strip())
        for row in (D.get('tr', {}).get('ui') or []):
            if isinstance(row, list) and len(row) > 1 and EN.search(row[1]): out.add(row[1].strip())
    ap = os.path.join(ROOT, 'all.json')
    if os.path.exists(ap):
        for r in json.load(open(ap, encoding='utf-8')):
            if r[1] and r[3] and EN.search(r[3]): out.add(r[3].strip())
    return out
S |= _kanji_texts()
TEXTS = sorted(S)
