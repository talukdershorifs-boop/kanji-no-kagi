"""Translate every English app text into one language with M2M100 (MIT licence, runs offline on the GitHub runner).
Usage: LANG_CODE=hi python3 tools/translate.py   -> data/tr/hi.json  (resumes; saves progress)"""
import json, os, sys, time, re
sys.path.insert(0, os.path.dirname(__file__))
from tr_texts import TEXTS, JOB_TEXTS
APP = os.environ['LANG_CODE']
if APP == 'bn': TEXTS = JOB_TEXTS   # Bengali UI is hand-written; machine-translate only job books
M2M = {'zt': 'zh', 'fil': 'tl'}.get(APP, APP)
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'tr', APP + '.json')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
done = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {}
REDO = os.environ.get('REDO') == '1'
OLD = dict(done)
if REDO:
    mark = os.path.join(os.path.dirname(OUT), '.' + APP + '.redo')
    redone = set(json.load(open(mark))) if os.path.exists(mark) else set()
    todo = [t for t in TEXTS if t not in redone]
else:
    todo = [t for t in TEXTS if t not in done]
print(APP, 'total', len(TEXTS), 'todo', len(todo), flush=True)
if not todo: sys.exit(0)
import torch
torch.set_num_threads(os.cpu_count() or 4)
MARIAN = {'te': ('Helsinki-NLP/opus-mt-en-mul', '>>tel<< ')}   # languages M2M100 does not cover
if APP in MARIAN:
    from transformers import MarianMTModel, MarianTokenizer
    name, PFX = MARIAN[APP]
    tok = MarianTokenizer.from_pretrained(name); model = MarianMTModel.from_pretrained(name).eval()
else:
    from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer
    name = os.environ.get('M2M', 'facebook/m2m100_418M'); PFX = ''
    tok = M2M100Tokenizer.from_pretrained(name); model = M2M100ForConditionalGeneration.from_pretrained(name).eval()
    tok.src_lang = 'en'
cc = None
if APP == 'zt':
    import opencc; cc = opencc.OpenCC('s2twp')
t0 = time.time(); LIMIT = float(os.environ.get('MINUTES', '320')) * 60
DONE_NOW = set()
def save():
    json.dump(done, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    if REDO: json.dump(sorted(redone | DONE_NOW), open(mark, 'w', encoding='utf-8'), ensure_ascii=False)
JAR = re.compile(r'[\u3040-\u30ff\u4e00-\u9fff々ー～〜・（）「」\[\]A-Za-z0-9]*[\u3040-\u30ff\u4e00-\u9fff][\u3040-\u30ff\u4e00-\u9fff々ー～〜・（）「」\[\]0-9]*')
def protect(s):
    keep = []
    def sub(m): keep.append(m.group(0)); return '#%d#' % len(keep)
    return JAR.sub(sub, s), keep
def restore(o, keep):
    for i, k in enumerate(keep, 1): o = re.sub(r'#\s*%d\s*#' % i, lambda _m, k=k: k, o)
    return o
todo.sort(key=len); B = 24
for i in range(0, len(todo), B):
    if time.time() - t0 > LIMIT: break
    batch = todo[i:i + B]
    prot = [protect(x) for x in batch]
    enc = tok([PFX + p[0] for p in prot], return_tensors='pt', padding=True, truncation=True, max_length=200)
    with torch.no_grad():
        kw = {} if PFX else {'forced_bos_token_id': tok.get_lang_id(M2M)}
        gen = model.generate(**enc, max_new_tokens=220, num_beams=2, **kw)
    for s, (pt, keep), o in zip(batch, prot, tok.batch_decode(gen, skip_special_tokens=True)):
        o = restore(o.strip(), keep)
        if keep and any(k not in o for k in keep): o = ''  # lost a Japanese part -> skip, keep English
        if cc: o = cc.convert(o)
        if o: done[s] = o
        DONE_NOW.add(s)
    if (i // B) % 40 == 0: print(APP, len(done), round((time.time() - t0) / 60, 1), 'min', flush=True); save()
save(); print(APP, 'saved', len(done), '/', len(TEXTS))
