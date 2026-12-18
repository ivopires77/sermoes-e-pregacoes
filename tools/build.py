"""Gera os arquivos em dados/ a partir das fontes baixadas.
Uso: python3 tools/build.py <pasta-das-fontes>
Fontes: RomuloCSR/biblia-almeida-arc-1911-site (CC0), thiagobodruk/bible en_kjv.json (KJV, dom. público),
openscriptures/strongs (CC-BY-SA), garydavenport73/eastons-bible-dictionary-json (dom. público)."""
import json, os, sys, glob
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '..', 'dados')
os.makedirs(OUT + '/arc', exist_ok=True); os.makedirs(OUT + '/kjv', exist_ok=True)
def dump(p, o): json.dump(o, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

livros = []
for f in sorted(glob.glob(SRC + '/arc/texto/json/*.json')):
    n, code = os.path.basename(f)[:-5].split('-')
    vs = json.load(open(f, encoding='utf-8'))
    caps = []
    for v in vs:
        while len(caps) < v['cap']: caps.append([])
        c = caps[v['cap'] - 1]
        while len(c) < v['vers'] - 1: c.append('')
        c.append(v['texto'])
    dump(f'{OUT}/arc/{n}.json', caps)
    livros.append([vs[0]['livro'], code, len(caps)])
dump(OUT + '/livros.json', livros)

kjv = json.load(open(SRC + '/kjv.json', encoding='utf-8-sig'))
assert len(kjv) == 66
for i, b in enumerate(kjv):
    dump(f'{OUT}/kjv/{i+1:02d}.json', [[v for v in c] for c in b['chapters']])

def load(p, key):
    s = open(p, encoding='utf-8').read(); i = s.index('{"' + key); j = s.rindex('}') + 1; return json.loads(s[i:j])
st = {}
for p, k in [('strongs/hebrew/strongs-hebrew-dictionary.js', 'H1'), ('strongs/greek/strongs-greek-dictionary.js', 'G')]:
    for n, e in load(SRC + '/' + p, k).items():
        st[n] = [e.get('lemma', ''), e.get('xlit') or e.get('translit', ''), (e.get('strongs_def') or '').strip(), (e.get('kjv_def') or '').strip(), (e.get('derivation') or '').strip()]
dump(OUT + '/strong.json', st)

e = json.load(open(SRC + '/easton/eastons.json', encoding='utf-8'))
dump(OUT + '/easton.json', [[k, [d['definition'] for d in v]] for k, v in e.items()])

exec(open(os.path.join(os.path.dirname(__file__), 'glossario.py'), encoding='utf-8').read())
dump(OUT + '/glossario.json', [list(x) for x in G])
print('ok', len(livros), 'livros;', len(st), 'strong;', len(e), 'easton;', len(G), 'glossário')
