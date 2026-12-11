"""Collect every Japanese text the app can read aloud, and how to pronounce it.
Output: {key: spoken_text}. key = same FNV hash the app uses (vk(vnorm(text))) so the app can find the file."""
import json, re, os, sys
ROOT = os.path.join(os.path.dirname(__file__), '..', 'data')
JP = re.compile(r'[぀-ヿ一-鿿]')
BN = re.compile(r'[ঀ-৿]')
def plain(s): return re.sub(r'\[[^\]]*\]', '', s)
def vnorm(s): return re.sub(r'[～〜]', '', plain(str(s))).strip()[:300]
def vk(t):
    h = 0x811c9dc5
    for ch in t:
        h ^= ord(ch); h = (h * 0x01000193) & 0xffffffff
    return format(h, '08x') + format(len(t.encode('utf-16-le')) // 2, 'x')
KJ = r'[一-鿿々〆ヵヶ]+'
def spoken(s):
    """kanji followed by [reading] -> reading (so the voice never misreads)"""
    s = re.sub(KJ + r'\[([^\]]*)\]', r'\1', str(s))
    return re.sub(r'[～〜]', '', s).strip()[:300]
out = {}
def add(text, say=None):
    n = vnorm(text)
    if not n or not JP.search(n) or BN.search(n) or len(n) > 300: return
    k = vk(n)
    if k not in out: out[k] = say or spoken(text)
def walk(x):
    if isinstance(x, str): add(x)
    elif isinstance(x, list):
        # vocabulary rows: [word, reading, ...]
        if len(x) >= 2 and all(isinstance(y, str) for y in x[:2]) and JP.search(x[0]) and re.fullmatch(r'[぀-ヿー・ 　]+', x[1] or '') and len(x[0]) <= 12:
            add(x[0], x[1]); add(x[1])
        for y in x: walk(y)
    elif isinstance(x, dict):
        for v in x.values(): walk(v)
for f in ['gnotes.json', 'jftnotes.json', 'life.json', 'vocab.json', 'kaiwa.json', 'grammar.json', 'jft.json', 'jfttopics.json', 'reading.json', 'jlpt.json']:
    p = os.path.join(ROOT, f)
    if os.path.exists(p): walk(json.load(open(p, encoding='utf-8')))
for x in ['春日部つむぎ', '四国めたん', '青山龍星', 'ずんだもん']:
    add('こんにちは。わたしは' + x + 'です。いっしょに日本語を勉強しましょう。', 'こんにちは。わたしは' + {'春日部つむぎ': 'かすかべつむぎ', '四国めたん': 'しこくめたん', '青山龍星': 'あおやまりゅうせい', 'ずんだもん': 'ずんだもん'}[x] + 'です。いっしょににほんごをべんきょうしましょう。')
add('ゆっくり話します。', 'ゆっくりはなします。')
add('こんにちは。介護の仕事を頑張りましょう。', 'こんにちは。かいごのしごとをがんばりましょう。')
# kanji reels (kanji.html DATA + all.json JLPT kanji readings)
def rclean(t): return re.sub(r'[～〜.・\-]', '', plain(str(t or ''))).strip()
try:
    kh = open(os.path.join(os.path.dirname(ROOT), 'kanji.html'), encoding='utf-8').read()
    i = kh.index('const DATA = ') + len('const DATA = ')
    KD, _ = json.JSONDecoder().raw_decode(kh[i:])
    have = set()
    for it in KD['items']:
        have.add(it['k'])
        for w in it.get('w', []):
            if len(w) > 1 and rclean(w[1]): add(rclean(w[1]))
        for e in it.get('ex', [])[:1]:
            if len(e) > 1 and rclean(e[1]): add(rclean(e[1]))
    for r in json.load(open(os.path.join(os.path.dirname(ROOT), 'all.json'), encoding='utf-8')):
        if r[1] in (1, 2, 3, 4, 5) and r[0] not in have:
            rd = re.split(r'[・、,\s]', (r[5] or r[4] or '').replace('.', ''))[0]
            if rclean(rd): add(rclean(rd))
except Exception as ex:
    sys.stderr.write('kanji reel texts skipped: %s\n' % ex)
if __name__ == '__main__':
    json.dump(out, sys.stdout, ensure_ascii=False)
