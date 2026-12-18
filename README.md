# Sermões e Pregações

App web para pastores e pregadores, no mesmo estilo do app **Cifras do Louvor**. Funciona no celular, tablet e computador, inclusive **sem internet**, e pode ser instalado na tela inicial.

**Endereço (depois de ligar o GitHub Pages):** https://ivopires77.github.io/sermoes/

## O que tem

- **Login obrigatório, com a mesma conta do Cifras do Louvor** (nome ou e-mail e senha; o banco é o mesmo projeto Supabase). Cada pessoa vê só os próprios sermões, protegidos pelas regras do banco (RLS). Quem já entrou no Louvor no mesmo aparelho entra direto. Sem internet, o app mostra a última cópia; para salvar é preciso estar conectado. Botões de backup para copiar e restaurar.
- Aberto dentro do Claude (artefato), usa a conta do Claude no lugar do Supabase.
- **Editor de esboço** com marcações simples:
  - `[Introdução]` → seção (o modo púlpito pula de uma para outra)
  - `1. Ponto` e `a) subponto` → destaque
  - `> versículo (Jo 3:16)` → citação; a referência abre na Bíblia
  - `! ilustração` → caixa de ilustração
  - `-> aplicação` → chamada prática
  - `- item` → lista
- **Modo púlpito**: tela cheia, fundo preto, letra grande, cronômetro com meta (muda de cor nos 5 minutos finais e fica vermelho ao passar), navegação por seções, rolagem automática, "Só tópicos".
- **Tempo por tópico**: os minutos da pregação (por exemplo, 40) são divididos entre as seções do esboço. O botão "✨ Dividir com IA" pede ao Claude que leia o teor de cada seção (versículos, ilustrações, aplicações, papel na mensagem) e reparta o tempo, com um motivo curto por seção e uma dica de ritmo. Sem IA, o app faz uma estimativa automática pelo conteúdo. No púlpito, cada seção mostra até que minuto deve ir e o aviso fica vermelho quando passa.
  - No GitHub Pages a IA roda na Edge Function `dividir-tempo` do Supabase (`supabase/functions/dividir-tempo`), que só atende usuários logados. Ela precisa do segredo `ANTHROPIC_API_KEY` em Supabase → Edge Functions → Secrets. Sem a chave, o app usa a estimativa automática.
  - Dentro do Claude (artefato), usa a IA do próprio Claude.
- **Etimologia**: na Bíblia, toque e segure uma palavra para ver a palavra original em hebraico ou grego, o significado, a origem e as raízes.
- **Bíblia**: Almeida ARC 1911 (ortografia atualizada) e King James (inglês), lado a lado, busca por referência ou palavra, e "Inserir no sermão". ARA (Almeida Revista e Atualizada), NAA (Nova Almeida Atualizada), NVI, NTLH e NVT abrem no bible.com, pois têm direitos autorais. A King James do app é a original em inglês (a única livre de direitos).
- **Dicionários**: glossário teológico em português (71 termos), léxico de Strong (hebraico e grego, 14.197 verbetes) e Dicionário Bíblico de Easton (3.961 verbetes, em inglês).

## Arquivos

| Caminho | Conteúdo |
|---|---|
| `index.html` | página e estilos |
| `app.js` | toda a lógica |
| `config.js` | endereço e chave pública do Supabase (a mesma do Louvor) |
| `sw.js`, `manifest.webmanifest`, `icon.svg`, `*.png` | funcionar sem internet e instalar como app |
| `vendor/supabase-2.119.2.js` | biblioteca do Supabase (MIT), no repositório para funcionar sem internet |
| `supabase/schema.sql` | tabela `sermons` e regras de acesso |
| `dados/orig/NN.json` | por versículo: `[nº Strong, palavras da KJV, palavras da Reina-Valera 1865]` |
| `dados/arc/NN.json`, `dados/kjv/NN.json` | um livro por arquivo: lista de capítulos, cada um uma lista de versículos |
| `dados/livros.json` | `[nome, código USFM, nº de capítulos]` |
| `dados/strong.json` | `{"G26": [lema, transliteração, definição, uso na KJV, origem]}` |
| `dados/easton.json` | `[[termo, [definições]]]` |
| `dados/glossario.json` | `[termo, original, nº Strong, definição, referências]` |
| `dados/exemplos.json` | três esboços de exemplo |
| `tools/build.py` | gera `dados/` a partir das fontes |
| `tools/glossario.py` | texto do glossário |

## Publicar no GitHub Pages

1. O repositório precisa ser **público** (no plano grátis do GitHub, o Pages só funciona em repositório público): **Settings → General → Danger Zone → Change visibility → Public**.
2. **Settings → Pages → Build and deployment → Deploy from a branch**, escolha `main` e a pasta `/ (root)`, e salve.
3. Em 1 ou 2 minutos o app fica em `https://ivopires77.github.io/sermoes/`.

Para rodar no computador: `python3 -m http.server` nesta pasta e abrir `http://localhost:8000`.

## Fontes e licenças

- **Almeida ARC 1911**, ortografia atualizada: domínio público / CC0 — [RomuloCSR/biblia-almeida-arc-1911-site](https://github.com/RomuloCSR/biblia-almeida-arc-1911-site)
- **King James Version**: domínio público — texto de [thiagobodruk/bible](https://github.com/thiagobodruk/bible)
- **Strong's Hebrew and Greek Dictionaries** (James Strong, 1890): edição digital © Open Scriptures, **CC BY-SA** — [openscriptures/strongs](https://github.com/openscriptures/strongs). O arquivo `dados/strong.json` é uma obra derivada e segue a mesma licença CC BY-SA.
- **Easton's Bible Dictionary** (1897): domínio público — [garydavenport73/eastons-bible-dictionary-json](https://github.com/garydavenport73/eastons-bible-dictionary-json)
- **Concordância Strong por palavra** (KJV e Reina-Valera 1865), usada na etimologia: CC0 — [ohneklavier-creator/reina-valera-1865-strongs-concordancia](https://github.com/ohneklavier-creator/reina-valera-1865-strongs-concordancia)
- **NVI e NVT** têm direitos autorais (Biblica, Tyndale/Mundo Cristão) e **não** estão no repositório: o app só abre links para o bible.com.
- Glossário, esboços de exemplo e código: deste projeto.
