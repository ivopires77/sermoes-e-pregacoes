"""Gera dados/orig/NN.json: para cada versículo, as palavras originais (nº Strong)
com as palavras da KJV (inglês) e da Reina-Valera 1865 (espanhol) ligadas a elas.
Fonte: ohneklavier-creator/reina-valera-1865-strongs-concordancia (CC0).
Uso: python3 tools/build_etimologia.py <pasta-do-repositorio-fonte>"""
import csv, json, os, sys, re
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '..', 'dados', 'orig')
os.makedirs(OUT, exist_ok=True)
livros, dados = {}, {}
def ler(arq, campo):
    with open(os.path.join(SRC, 'csv', arq), encoding='utf-8') as f:
        for r in csv.DictReader(f):
            n = (r['strongs_number'] or '').strip().upper()
            if not re.fullmatch(r'[HG]\d+', n): continue
            n = n[0] + str(int(n[1:]))
            b = livros.setdefault(r['book'], len(livros))
            v = dados.setdefault((b, int(r['chapter']), int(r['verse'])), {})
            e = v.setdefault(n, [n, [], []])
            w = r['word'].strip(".,;:!?()'\"").strip()
            if w and w not in e[campo]: e[campo].append(w)
ler('kjv_strongs_mappings.csv', 1)
ler('rv1865_strongs_mappings.csv', 2)
assert len(livros) == 66, len(livros)
for b in range(66):
    caps = []
    for (bb, c, v), ent in dados.items():
        if bb != b: continue
        while len(caps) < c: caps.append([])
        while len(caps[c-1]) < v: caps[c-1].append([])
        caps[c-1][v-1] = [[n, ' '.join(en), ' '.join(es)] for n, en, es in ent.values()]
    json.dump(caps, open(f'{OUT}/{b+1:02d}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ok', list(livros)[:3], list(livros)[-1], len(dados), 'versículos')
