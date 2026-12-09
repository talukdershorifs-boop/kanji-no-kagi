"""Generate natural Japanese audio (VOICEVOX) for every text in the app, for several voices.
Runs inside GitHub Actions with a local VOICEVOX engine. Already-made files are skipped,
so each run continues where the last one stopped. Progress is uploaded every VV_PUSH_EVERY files."""
import json, os, subprocess, sys, time, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from audio_texts import out as TEXTS
ENGINE = os.environ.get('VV', 'http://127.0.0.1:50021')
# speaker id:folder — 8 春日部つむぎ (cute) / 2 四国めたん (clear, gentle) / 13 青山龍星 (clear male) / 3 ずんだもん (very cute)
VOICES = [(int(a), b) for a, b in (x.split(':') for x in os.environ.get('VV_VOICES', '8:audio').split(','))]
SPEED = float(os.environ.get('VV_SPEED', '0.95'))
LIMIT_MIN = float(os.environ.get('VV_MINUTES', '300'))
PUSH_EVERY = int(os.environ.get('VV_PUSH_EVERY', '0'))
BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
t0 = time.time()

def post(path, data=None):
    req = urllib.request.Request(ENGINE + path, data=data, method='POST', headers={'content-type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return r.read()

def save_keys(root):
    keys = sorted(f[:-4] for d in os.listdir(root) if os.path.isdir(os.path.join(root, d)) for f in os.listdir(os.path.join(root, d)) if f.endswith('.mp3'))
    open(os.path.join(root, 'keys.txt'), 'w').write('\n'.join(keys)); return keys

def push(root, label):
    n = len(save_keys(root))
    subprocess.run('git add -A audio audio-* 2>/dev/null; (git diff --cached --quiet || git commit -q -m "voice %s: %d files [skip render]") && for i in 1 2 3; do git pull -q --rebase origin main && git push -q origin HEAD:main && break; sleep 5; done' % (label, n), shell=True, cwd=BASE)
    print('uploaded', label, n, flush=True)

for spk, folder in VOICES:
    root = os.path.join(BASE, folder); os.makedirs(root, exist_ok=True)
    fp = lambda k: os.path.join(root, k[:2], k + '.mp3')
    todo = [(k, t) for k, t in TEXTS.items() if not os.path.exists(fp(k))]
    print('== voice', spk, folder, 'total', len(TEXTS), 'todo', len(todo), flush=True)
    done = 0
    for k, text in todo:
        if (time.time() - t0) / 60 > LIMIT_MIN: break
        try:
            q = json.loads(post('/audio_query?' + urllib.parse.urlencode({'speaker': spk, 'text': text})))
            q['speedScale'] = SPEED; q['volumeScale'] = 1.15; q['prePhonemeLength'] = 0.05; q['postPhonemeLength'] = 0.08
            wav = post('/synthesis?speaker=%d' % spk, json.dumps(q).encode())
            os.makedirs(os.path.dirname(fp(k)), exist_ok=True)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '-', '-ac', '1', '-ar', '24000', '-b:a', '40k', fp(k)], input=wav, check=True)
            done += 1
            if done % 200 == 0: print('made', folder, done, round((time.time() - t0) / 60, 1), 'min', flush=True)
            if PUSH_EVERY and done % PUSH_EVERY == 0: push(root, folder)
        except Exception as e:
            print('skip', k, text[:30], e, flush=True)
    if done: push(root, folder)
    else: save_keys(root)
    if (time.time() - t0) / 60 > LIMIT_MIN: break
print('finished in', round((time.time() - t0) / 60, 1), 'min')
