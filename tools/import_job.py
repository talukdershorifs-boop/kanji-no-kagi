"""Import a job-specific Japanese book (KOTOBA/KAIWA interactive HTML) into the app.
Usage: python3 tools/import_job.py BOOK.html JOB_ID JA_NAME EN_NAME ICON [BENGALI_MODULE.py]
Writes data/job_<id>.json and updates data/jobs.json. Trainee name in source is replaced by アリ / Ali."""
import sys, re, json, os, subprocess, importlib.util
src, jid, ja, en, ic = sys.argv[1:6]
bnmod = sys.argv[6] if len(sys.argv) > 6 else None
ROOT = os.path.join(os.path.dirname(__file__), '..')
s = open(src, encoding='utf-8').read()
MENTOR, TRAINEE = '佐', 'ア'
if 'const KOTOBA=[' in s:
    a = s.find('const KOTOBA=['); b = s.find('/* ================= helpers')
    tmp = '/tmp/_job.js'; open(tmp, 'w').write(s[a:b] + '\nconsole.log(JSON.stringify({k:KOTOBA,c:KAIWA}))')
    d = json.loads(subprocess.run(['node', tmp], capture_output=True, text=True, check=True).stdout)
    m = re.search(r'<span class="jp">([^<(]+)\(', s[s.find('function kaiwaHTML'):]); MENTOR = (m.group(1)[0] if m else '佐')
else:  # DATA = {meta, kotoba:[{words:[{jp,romaji,en,example_jp,example_en}]}], kaiwa:[{lines:[{speaker,jp,romaji,en}],phrases,practice}]}
    a = s.find('var DATA = ') + len('var DATA = '); D0, _ = json.JSONDecoder().raw_decode(s[a:])
    ch = {c['id']: c for c in D0['meta'].get('characters', [])}
    MENTOR = (ch.get('mentor', {}).get('name_jp') or '先')[0]; TRAINEE = (ch.get('trainee', {}).get('name_jp') or 'ア')[0]
    plain = lambda t: re.sub(r'\(([ぁ-んァ-ヶー]+)\)', '', t)
    kana = lambda t: re.sub(r'[一-龯々]+\(([ぁ-んァ-ヶー]+)\)', r'\1', t)
    d = {'k': [{'n': l['n'], 'jp': l['jp'], 'en': l['en'], 'goal': l['goal'], 'words': [[plain(w['jp']), kana(w['jp']), w.get('romaji', ''), w['en']] + ([w['example_jp'], w.get('example_en', '')] if w.get('example_jp') else []) for w in l['words']]} for l in D0['kotoba']],
         'c': [{'n': l['n'], 'jp': l['jp'], 'en': l['en'], 'goal': l['goal'], 'lines': [[{'mentor':'M','resident':'R','family':'F'}.get(x['speaker'],'T'), x['jp'], x.get('romaji', ''), x['en']] for x in l['lines']],
                'keys': [[p.split(' — ')[0], '', (p.split(' — ') + [''])[1]] for p in l.get('phrases', [])], 'practice': l.get('practice', '')} for l in D0['kaiwa']]}
# Real-name -> alias pairs live OUTSIDE the public repo (env or untracked local file),
# so no personal name is published while imports still anonymise the source.
_nf = os.path.join(os.path.dirname(__file__), '.names.local.json')
NAMES = [tuple(x) for x in json.loads(os.environ.get('IMPORT_NAMES_JSON') or (open(_nf, encoding='utf-8').read() if os.path.exists(_nf) else '[]'))]
if not NAMES: raise SystemExit('Set IMPORT_NAMES_JSON or create tools/.names.local.json with [[real, alias], ...] before importing')
def fx(t):
    t = re.sub(r'([一-龯々]+)\(([ぁ-んァ-ヶー]+)\)', r'\1[\2]', str(t))
    for x, y in NAMES: t = t.replace(x, y)
    return t
BN = KT = CT = DL = KY = PR = EX = None
if bnmod:
    spec = importlib.util.spec_from_file_location('bn', bnmod); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    BN, KT, CT, DL, KY, PR, EX = [getattr(m, k, None) for k in ('BN', 'KT', 'CT', 'DL', 'KY', 'PR', 'EX')]
J = {'id': jid, 'ja': ja, 'en': en, 'ic': ic, 'av': [MENTOR, TRAINEE], 'avx': {'R': (ch.get('resident', {}).get('name_jp') or '利')[0], 'F': '家'} if 'ch' in dir() else {}, 'src': 'https://www.otit.go.jp/trainee/ja/material/genba/index.html', 'kotoba': [], 'kaiwa': []}
for i, l in enumerate(d['k']):
    words = []
    for w in l['words']:
        r = [fx(w[0]), w[1], w[2], w[3], fx(w[4]).replace('{w}', fx(w[0])) if len(w) > 4 and w[4] else '', fx(w[5]) if len(w) > 5 else '']
        r += [(BN or {}).get(w[3], ''), (EX or {}).get(fx(w[5]), '') if len(w) > 5 else '']
        words.append(r)
    J['kotoba'].append({'n': l['n'], 't': fx(l['jp']), 'en': l['en'], 'goal': l['goal'], 'bn': KT[i][0] if KT else '', 'gbn': KT[i][1] if KT else '', 'w': words})
for i, l in enumerate(d['c']):
    J['kaiwa'].append({'n': l['n'], 't': fx(l['jp']), 'en': l['en'], 'goal': l['goal'], 'bn': CT[i][0] if CT else '', 'gbn': CT[i][1] if CT else '',
        'l': [[x[0], fx(x[1]), fx(x[2]), fx(x[3]), DL[i][k] if DL else ''] for k, x in enumerate(l['lines'])],
        'k': [[fx(k[0]), k[1], k[2], KY[i][j] if KY else ''] for j, k in enumerate(l['keys'])], 'p': fx(l['practice']), 'pbn': PR[i] if PR else ''})
assert all(x not in json.dumps(J, ensure_ascii=False) for x, _ in NAMES), 'real name leaked into output'
json.dump(J, open(os.path.join(ROOT, 'data', f'job_{jid}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
ip = os.path.join(ROOT, 'data', 'jobs.json'); idx = json.load(open(ip)) if os.path.exists(ip) else []
idx = [x for x in idx if x['id'] != jid] + [{'id': jid, 'ja': ja, 'en': en, 'ic': ic, 'k': len(J['kotoba']), 'c': len(J['kaiwa']), 'words': sum(len(l['w']) for l in J['kotoba'])}]
json.dump(idx, open(ip, 'w'), ensure_ascii=False, indent=1)
miss = [w[3] for l in J['kotoba'] for w in l['w'] if bnmod and not w[6]]
print(jid, 'kotoba', len(J['kotoba']), 'kaiwa', len(J['kaiwa']), 'words', idx[-1]['words'], 'missing bn', len(miss), miss[:8])
