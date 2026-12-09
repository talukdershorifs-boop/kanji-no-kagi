"""Generate natural Japanese audio (VOICEVOX) for every text in the app.
Runs inside GitHub Actions with a local VOICEVOX engine. Already-made files are skipped,
so each run continues where the last one stopped."""
import json, os, subprocess, sys, time, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from audio_texts import out as TEXTS
ENGINE = os.environ.get('VV', 'http://127.0.0.1:50021')
SPK = int(os.environ.get('VV_SPEAKER', '8'))          # 8 = 春日部つむぎ
SPEED = float(os.environ.get('VV_SPEED', '0.95'))
LIMIT_MIN = float(os.environ.get('VV_MINUTES', '300'))
ROOT = os.path.join(os.path.dirname(__file__), '..', 'audio')
os.makedirs(ROOT, exist_ok=True)
t0 = time.time()
def post(path, data=None, ctype='application/json'):
    req = urllib.request.Request(ENGINE + path, data=data, method='POST', headers={'content-type': ctype})
    with urllib.request.urlopen(req, timeout=120) as r: return r.read()
def fpath(k): return os.path.join(ROOT, k[:2], k + '.mp3')
todo = [(k, t) for k, t in TEXTS.items() if not os.path.exists(fpath(k))]
print('total', len(TEXTS), 'todo', len(todo), flush=True)
done = 0
PUSH_EVERY = int(os.environ.get('VV_PUSH_EVERY', '0'))
def save_keys():
    keys = sorted(f[:-4] for d in os.listdir(ROOT) if os.path.isdir(os.path.join(ROOT, d)) for f in os.listdir(os.path.join(ROOT, d)) if f.endswith('.mp3'))
    open(os.path.join(ROOT, 'keys.txt'), 'w').write('\n'.join(keys)); return keys
def push():
    n = len(save_keys())
    subprocess.run('git add audio && (git diff --cached --quiet || git commit -q -m "voice: %d files [skip render]") && for i in 1 2 3; do git pull -q --rebase origin main && git push -q origin HEAD:main && break; sleep 5; done' % n, shell=True)
    print('uploaded', n, flush=True)
for k, text in todo:
    if (time.time() - t0) / 60 > LIMIT_MIN: break
    try:
        q = json.loads(post('/audio_query?' + urllib.parse.urlencode({'speaker': SPK, 'text': text})))
        q['speedScale'] = SPEED; q['volumeScale'] = 1.15; q['prePhonemeLength'] = 0.05; q['postPhonemeLength'] = 0.08
        wav = post('/synthesis?speaker=%d' % SPK, json.dumps(q).encode())
        os.makedirs(os.path.dirname(fpath(k)), exist_ok=True)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '-', '-ac', '1', '-ar', '24000', '-b:a', '40k', fpath(k)], input=wav, check=True)
        done += 1
        if done % 200 == 0: print('made', done, round((time.time() - t0) / 60, 1), 'min', flush=True)
        if PUSH_EVERY and done % PUSH_EVERY == 0: push()
    except Exception as e:
        print('skip', k, text[:30], e, flush=True)
keys = save_keys()
print('made', done, 'available', len(keys), 'remaining', len(TEXTS) - len(keys))
