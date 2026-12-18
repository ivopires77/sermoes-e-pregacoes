# Sermões e Pregações

App web para pastores e pregadores, no mesmo estilo do app **Cifras do Louvor**.

## O que tem

- **Login obrigatório**: é preciso entrar com a conta do Claude. Cada pessoa vê só os próprios sermões, salvos na própria conta (em `data/users/<id>`), e o nome de quem entrou aparece no topo. Nada é salvo no aparelho. Botões de backup para copiar e restaurar.
- **Editor de esboço** com marcações simples:
  - `[Introdução]` → seção (o modo púlpito pula de uma para outra)
  - `1. Ponto` e `a) subponto` → destaque
  - `> versículo (Jo 3:16)` → citação; a referência abre na Bíblia
  - `! ilustração` → caixa de ilustração
  - `-> aplicação` → chamada prática
  - `- item` → lista
- **Modo púlpito**: tela cheia, fundo preto, letra grande, cronômetro com meta (muda de cor nos 5 minutos finais e fica vermelho ao passar), navegação por seções, rolagem automática, "Só tópicos".
- **Bíblia**: Almeida ARC 1911 (ortografia atualizada) e King James (inglês), lado a lado, busca por referência ou palavra, e "Inserir no sermão". NVI e NVT abrem no bible.com.
- **Dicionários**: glossário teológico em português (71 termos), léxico de Strong (hebraico e grego, 14.197 verbetes) e Dicionário Bíblico de Easton (3.961 verbetes, em inglês).

## Arquivos

| Caminho | Conteúdo |
|---|---|
| `index.html` | página e estilos |
| `app.js` | toda a lógica |
| `dados/arc/NN.json`, `dados/kjv/NN.json` | um livro por arquivo: lista de capítulos, cada um uma lista de versículos |
| `dados/livros.json` | `[nome, código USFM, nº de capítulos]` |
| `dados/strong.json` | `{"G26": [lema, transliteração, definição, uso na KJV, origem]}` |
| `dados/easton.json` | `[[termo, [definições]]]` |
| `dados/glossario.json` | `[termo, original, nº Strong, definição, referências]` |
| `dados/exemplos.json` | três esboços de exemplo |
| `tools/build.py` | gera `dados/` a partir das fontes |
| `tools/glossario.py` | texto do glossário |

Para rodar localmente: `python3 -m http.server` nesta pasta e abrir `http://localhost:8000`. Fora do Claude não há conta, então o app mostra só o aviso para entrar.

## Fontes e licenças

- **Almeida ARC 1911**, ortografia atualizada: domínio público / CC0 — [RomuloCSR/biblia-almeida-arc-1911-site](https://github.com/RomuloCSR/biblia-almeida-arc-1911-site)
- **King James Version**: domínio público — texto de [thiagobodruk/bible](https://github.com/thiagobodruk/bible)
- **Strong's Hebrew and Greek Dictionaries** (James Strong, 1890): edição digital © Open Scriptures, **CC BY-SA** — [openscriptures/strongs](https://github.com/openscriptures/strongs). O arquivo `dados/strong.json` é uma obra derivada e segue a mesma licença CC BY-SA.
- **Easton's Bible Dictionary** (1897): domínio público — [garydavenport73/eastons-bible-dictionary-json](https://github.com/garydavenport73/eastons-bible-dictionary-json)
- **NVI e NVT** têm direitos autorais (Biblica, Tyndale/Mundo Cristão) e **não** estão no repositório: o app só abre links para o bible.com.
- Glossário, esboços de exemplo e código: deste projeto.
