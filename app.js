/* Sermões e Pregações — app.js
   Sermões privados por conta (db em data/users/<id>), com reserva neste aparelho.
   Bíblia ARC 1911 (domínio público) em dados/, dicionários em dados/. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const ls = { get(k, d){ try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
             set(k, v){ try { localStorage.setItem(k, v); } catch (e) {} } };
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* mesma quantidade de caracteres que o original, para destacar trechos */
const base1 = s => [...String(s || '')].map(c => c.normalize('NFD')[0].toLowerCase()).join('');
const carregar = (() => { const cache = new Map(); return url => {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { cache.delete(url); throw e; }));
  return cache.get(url);
}; })();

const MODELO = `[Introdução]
Uma pergunta ou história que conecta o texto com a vida da igreja.

[Leitura]
> Leia o texto-base em voz alta.

[Proposição]
Uma frase que resume o que Deus está dizendo neste texto.

[Desenvolvimento]
1. Primeiro ponto
> Versículo que sustenta o ponto
Explicação do texto no contexto.
! Ilustração
-> Aplicação prática

2. Segundo ponto
> Versículo
Explicação.
-> Aplicação

3. Terceiro ponto
> Versículo
Explicação.
-> Aplicação

[Conclusão]
Retome a proposição em uma frase.

[Apelo]
Convite claro: o que a igreja deve fazer hoje.

[Oração]
`;
const STATUS = { rascunho:'Rascunho', pronto:'Pronto', pregado:'Pregado' };

/* ---------- livros e referências ---------- */
const ABR = ['Gn','Êx','Lv','Nm','Dt','Js','Jz','Rt','1Sm','2Sm','1Rs','2Rs','1Cr','2Cr','Ed','Ne','Et','Jó','Sl','Pv','Ec','Ct','Is','Jr','Lm','Ez','Dn','Os','Jl','Am','Ob','Jn','Mq','Na','Hc','Sf','Ag','Zc','Ml',
  'Mt','Mc','Lc','Jo','At','Rm','1Co','2Co','Gl','Ef','Fp','Cl','1Ts','2Ts','1Tm','2Tm','Tt','Fm','Hb','Tg','1Pe','2Pe','1Jo','2Jo','3Jo','Jd','Ap'];
let LIVROS = [];   // [[nome, códigoUSFM, capítulos]]
const ALIAS = new Map();
function montarAlias(){
  const chave = s => s.toLowerCase().replace(/[\s.]/g, '');
  const por = (k, i) => { if (!ALIAS.has(k)) ALIAS.set(k, i); };
  LIVROS.forEach(([nome], i) => { por(chave(nome), i); por(chave(ABR[i]), i); });
  LIVROS.forEach(([nome], i) => { por(semAcento(chave(nome)), i); por(semAcento(chave(ABR[i])), i); });
  [['salmo',18],['salmos',18],['cantares',21],['canticos',21],['cantico',21],['apoc',65],['atos',43],['jo',42],['joao',42],['jó',17],['job',17]].forEach(([k, i]) => ALIAS.set(k, i));
}
function acharLivro(txt){
  const k = txt.toLowerCase().replace(/[\s.]/g, '');
  if (ALIAS.has(k)) return ALIAS.get(k);
  const s = semAcento(k);
  if (ALIAS.has(s)) return ALIAS.get(s);
  if (s.length >= 3) { const i = LIVROS.findIndex(([n]) => semAcento(n.replace(/\s/g, '')).startsWith(s)); if (i >= 0) return i; }
  return -1;
}
function lerRef(txt){
  const m = String(txt || '').trim().match(/^([1-3]?\s*[^\d\s:.,;()][^\d:;()]*?)\.?\s*(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?(?:\s+[A-Za-z]{2,4})?\s*$/);
  if (!m || !LIVROS.length) return null;
  const b = acharLivro(m[1]); if (b < 0) return null;
  const c = +m[2]; if (c < 1 || c > LIVROS[b][2]) return null;
  return { b, c, v1: m[3] ? +m[3] : 0, v2: m[4] ? +m[4] : 0 };
}
const nomeRef = r => ABR[r.b] + ' ' + r.c + (r.v1 ? ':' + r.v1 + (r.v2 && r.v2 !== r.v1 ? '-' + r.v2 : '') : '');
/* versões com direitos autorais: abrem no bible.com */
const YV = { ARA:1608, NAA:1840, NVI:129, NTLH:211, NVT:1930 };
const EXTERNAS = ['ARA','NVI','NTLH','NAA','NVT'];
const linkYV = (r, ver) => 'https://www.bible.com/bible/' + YV[ver] + '/' + LIVROS[r.b][1] + '.' + r.c + (r.v1 ? '.' + r.v1 + (r.v2 && r.v2 !== r.v1 ? '-' + r.v2 : '') : '') + '.' + ver;
function refHtml(txt){
  const r = lerRef(txt);
  return r ? '<a class="ref" href="#" data-ref="' + esc(txt) + '">' + esc(txt) + '</a>' : esc(txt);
}

/* ---------- render do esboço ---------- */
let soTopicos = ls.get('soTopicos','0') === '1';
function render(txt){
  let html = '', secN = 0, nl = -1;
  for (const l0 of String(txt || '').replace(/\r/g,'').split('\n')){
    nl++;
    const l = l0.trim();
    if (!l) continue;
    let m;
    const dl = ' data-l="' + nl + '"';
    if ((m = l.match(/^\[(.+)\]$/))) { html += '<div class="sec"' + dl + ' data-sec="' + (secN++) + '">' + esc(m[1]) + '</div>'; continue; }
    if ((m = l.match(/^>\s?(.*)$/))) {
      const p = m[1].match(/^(.*)\(([^()]+)\)\s*$/);
      html += '<div class="vs"' + dl + '>' + (p && lerRef(p[2].replace(/\s+(ARC|KJV|NVI|NVT|ARA|NAA|NTLH)$/i, '')) ? esc(p[1]) + '(' + refHtml(p[2].replace(/\s+(ARC|KJV|NVI|NVT|ARA|NAA|NTLH)$/i, '')) + ')' : esc(m[1])) + '</div>';
      continue;
    }
    if (/^(\d+|[IVX]+)[.)]\s/.test(l)) { html += '<div class="pt"' + dl + '>' + esc(l) + '</div>'; continue; }
    if (/^[a-z]\)\s/.test(l)) { html += '<div class="sub"' + dl + '>' + esc(l) + '</div>'; continue; }
    if ((m = l.match(/^(?:->|→)\s?(.*)$/))) { html += '<div class="ap"' + dl + '>' + esc(m[1]) + '</div>'; continue; }
    if ((m = l.match(/^!\s?(.*)$/))) { if (!soTopicos) html += '<div class="il"' + dl + '>' + esc(m[1]) + '</div>'; continue; }
    if ((m = l.match(/^[-•*]\s(.*)$/))) { html += '<div class="li"' + dl + '>' + esc(m[1]) + '</div>'; continue; }
    if (!soTopicos) html += '<p' + dl + '>' + esc(l) + '</p>';
  }
  return html;
}
const numSecoes = txt => (String(txt || '').match(/^\s*\[.+\]\s*$/gm) || []).length;

/* ---------- tempo por tópico ----------
   Divide os minutos da pregação entre as seções [ ... ] do esboço.
   - IA: lê o teor de cada seção e propõe o tempo (Claude, pela função do Supabase ou pelo próprio Claude).
   - Sem IA: estimativa automática pelo conteúdo (palavras, versículos, ilustrações, aplicações). */
function partesSecoes(txt){
  const out = []; let cur = null;
  for (const l0 of String(txt || '').replace(/\r/g,'').split('\n')){
    const l = l0.trim(), m = l.match(/^\[(.+)\]$/);
    if (m) { cur = { titulo: m[1].trim(), linhas: [] }; out.push(cur); continue; }
    if (!l) continue;
    if (!cur) continue;            // texto antes da 1ª seção não conta
    cur.linhas.push(l);
  }
  return out;
}
const hashTxt = s => { let h = 5381; s = String(s); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const chaveTempo = s => hashTxt(partesSecoes(s.conteudo).map(p => p.titulo + '\n' + p.linhas.join('\n')).join('\n§\n') + '|' + (+s.minutos || 0));
function estimarSecao(p){
  let pal = 0, vs = 0, il = 0, ap = 0, pt = 0;
  for (const l of p.linhas){
    pal += l.split(/\s+/).filter(Boolean).length;
    if (/^>/.test(l)) vs++; else if (/^!/.test(l)) il++; else if (/^(->|→)/.test(l)) ap++; else if (/^(\d+|[IVX]+)[.)]\s|^[a-z]\)\s/.test(l)) pt++;
  }
  /* esboço é resumo: cada linha vira fala. ~1 min p/ 45 palavras de esboço + tempo de ler/explicar cada item */
  let m = pal / 45 + vs * 0.8 + il * 1.6 + ap * 1 + pt * 0.6;
  const t = semAcento(p.titulo);
  if (/oracao/.test(t)) m = Math.max(1, Math.min(m, 3));
  else if (/leitura/.test(t)) m = Math.max(1.5, m);
  else if (/introd/.test(t)) m = Math.max(3, m);
  else if (/apelo|convite/.test(t)) m = Math.max(2, m);
  else if (/conclus/.test(t)) m = Math.max(2, m);
  else if (/proposi|tema/.test(t)) m = Math.max(1, m);
  return Math.max(1, m);
}
/* inteiros que somam exatamente o total, mínimo 1 por seção (maiores restos) */
function repartir(pesos, total){
  const n = pesos.length; if (!n) return [];
  if (!total) return pesos.map(p => Math.max(1, Math.round(p)));
  if (total <= n) return pesos.map((p, i) => i < total ? 1 : 0);
  const soma = pesos.reduce((a, b) => a + b, 0) || n;
  const livre = total - n, brutos = pesos.map(p => (p || 0) / soma * livre);
  const base = brutos.map(Math.floor); let falta = livre - base.reduce((a, b) => a + b, 0);
  brutos.map((b, i) => [b - base[i], i]).sort((a, b) => b[0] - a[0]).slice(0, falta).forEach(([, i]) => base[i]++);
  return base.map(b => b + 1);
}
function estimarTempos(s){
  const ps = partesSecoes(s.conteudo), total = +s.minutos || 0;
  const mins = repartir(ps.map(estimarSecao), total);
  return { fonte: 'auto', chave: chaveTempo(s), total: mins.reduce((a, b) => a + b, 0), secoes: ps.map((p, i) => ({ titulo: p.titulo, min: mins[i], motivo: '' })), obs: '' };
}
function limparTempos(t){
  if (!t || typeof t !== 'object' || !Array.isArray(t.secoes)) return null;
  return {
    fonte: t.fonte === 'ia' ? 'ia' : 'auto', chave: String(t.chave || ''), total: +t.total || 0, obs: String(t.obs || '').slice(0, 600),
    secoes: t.secoes.slice(0, 60).map(x => ({ titulo: String(x && x.titulo || '').slice(0, 120), min: Math.max(0, Math.min(600, Math.round(+(x && x.min) || 0))), motivo: String(x && x.motivo || '').slice(0, 300) }))
  };
}
/* plano em uso: o salvo (se ainda bate com o esboço) ou a estimativa automática */
function planoTempo(s){
  if (!s || !numSecoes(s.conteudo)) return null;
  const t = limparTempos(s.tempos), n = partesSecoes(s.conteudo).length;
  if (t && t.secoes.length === n) return { ...t, velho: t.chave !== chaveTempo(s) };
  return { ...estimarTempos(s), velho: false };
}
const PROMPT_TEMPO = (s, ps) => `Você é um pastor experiente em homilética ajudando um pregador a administrar o tempo no púlpito.

Sermão: "${s.titulo || 'sem título'}"${s.referencia ? ' — texto-base ' + s.referencia : ''}.
Tempo total disponível: ${s.minutos} minutos.

Abaixo está o esboço dividido em ${ps.length} seções numeradas. Convenções do esboço: linhas com ">" são versículos a ler, "!" são ilustrações/histórias, "->" são aplicações, "1." e "a)" são pontos e subpontos.

${ps.map((p, i) => `### Seção ${i} — ${p.titulo}\n${p.linhas.join('\n') || '(vazia)'}`).join('\n\n')}

Tarefa: divida os ${s.minutos} minutos entre as seções considerando o TEOR de cada uma — densidade doutrinária, quantidade de texto bíblico a ler e explicar, ilustrações (que tomam tempo para contar), aplicações, e o papel da seção na pregação (introdução breve e envolvente, desenvolvimento com mais peso, conclusão e apelo objetivos, oração curta). Seções vazias ficam com pouco tempo.
Use minutos inteiros, no mínimo 1 por seção, somando exatamente ${s.minutos}.
Para cada seção dê um motivo curto (até 15 palavras) em português do Brasil.
Em "observacao", dê uma dica prática e curta sobre o ritmo desta pregação (até 30 palavras).
Responda somente com JSON no formato {"secoes":[{"indice":0,"minutos":5,"motivo":"..."}],"observacao":"..."}.`;
/* recebe a resposta da IA e ajusta para somar exatamente o total */
function aplicarRespostaIA(s, ps, r){
  const arr = Array.isArray(r && r.secoes) ? r.secoes : [];
  const pesos = ps.map((p, i) => { const x = arr.find(a => +a.indice === i) || arr[i]; return Math.max(0.5, +(x && x.minutos) || 0); });
  const mins = repartir(pesos, +s.minutos);
  return limparTempos({
    fonte: 'ia', chave: chaveTempo(s), total: +s.minutos, obs: r && r.observacao,
    secoes: ps.map((p, i) => { const x = arr.find(a => +a.indice === i) || arr[i]; return { titulo: p.titulo, min: mins[i], motivo: x && x.motivo }; })
  });
}
let iaTempoOcupado = false;
async function pedirIA(s, ps){
  if (EM_CLAUDE) {
    const sample = await window.claude.use('sample');
    if (!sample) throw { code: 'sem-ia' };
    return await sample.json(PROMPT_TEMPO(s, ps), { modelTier: 'default' });
  }
  if (!sb) throw { code: 'sem-ia' };
  const { data, error } = await sb.functions.invoke('dividir-tempo', { body: {
    titulo: s.titulo || '', referencia: s.referencia || '', minutos: +s.minutos,
    secoes: ps.map(p => ({ titulo: p.titulo, texto: p.linhas.join('\n') }))
  } });
  if (error) {
    let code = 'erro';
    try { const j = await error.context.json(); code = j && j.erro || code; } catch (e) {}
    throw { code };
  }
  return data;
}
async function dividirComIA(){
  const s = porId(atual); if (!s || iaTempoOcupado) return;
  const ps = partesSecoes(s.conteudo);
  const msg = t => { const el = $('tempoMsg'); if (el) el.textContent = t; };
  if (!ps.length) { msg('O esboço precisa de seções como [Introdução], [Desenvolvimento]...'); return; }
  if (!(+s.minutos > 0)) { msg('Defina a duração (minutos) em Editar antes de dividir o tempo.'); return; }
  iaTempoOcupado = true; desenharTempo(s); msg('A IA está lendo o esboço e dividindo o tempo...');
  try {
    const r = await pedirIA(s, ps);
    const t = aplicarRespostaIA(s, ps, r);
    await salvarSermao(s.id, { ...semId(porId(s.id) || s), tempos: t });
    iaTempoOcupado = false; desenharVer();
  } catch (e) {
    iaTempoOcupado = false; desenharTempo(s);
    const c = e && e.code;
    msg(c === 'sem-chave' ? 'A IA ainda não foi ativada no servidor (falta a chave da API no Supabase). Usando a estimativa automática.'
      : c === 'not_granted' || c === 'sem-ia' ? 'A IA não está disponível aqui. Usando a estimativa automática.'
      : c === 'rate_limited' || c === 'limite' ? 'Muitos pedidos agora. Espere um pouco e tente de novo.'
      : c === 'sem-login' ? 'Entre na sua conta para usar a IA.'
      : 'Não consegui falar com a IA agora (' + (c || 'erro') + '). Tente de novo.');
  }
}
async function usarAutomatico(){
  const s = porId(atual); if (!s) return;
  try { await salvarSermao(s.id, { ...semId(s), tempos: null }); desenharVer(); } catch (e) {}
}
function desenharTempo(s){
  const box = $('tempoBox'), pl = planoTempo(s);
  if (!pl) { box.classList.add('hide'); return; }
  box.classList.remove('hide');
  let acc = 0;
  const linhas = pl.secoes.map(x => { const de = acc; acc += x.min; return '<li><span class="min">' + x.min + "'</span><span>" + esc(x.titulo) + '</span><span class="faixa">' + de + '–' + acc + "'</span>" + (x.motivo ? '<span class="mot">' + esc(x.motivo) + '</span>' : '') + '</li>'; }).join('');
  const tot = acc || 1;
  box.innerHTML =
    '<div class="cab"><b>⏱ Tempo por tópico · ' + acc + ' min</b>' + (pl.fonte === 'ia' ? '<span class="fonte ia" title="Dividido pela IA" aria-label="Dividido pela IA">✨</span>' : '<span class="fonte">estimativa automática</span>') + '</div>' +
    '<div class="barra" aria-hidden="true">' + pl.secoes.map(x => '<i style="flex:' + (x.min / tot) + '"></i>').join('') + '</div>' +
    '<ol>' + linhas + '</ol>' +
    (pl.obs ? '<div class="obs">💡 ' + esc(pl.obs) + '</div>' : '') +
    (pl.velho ? '<div class="velho">O esboço ou a duração mudou depois desta divisão. Peça de novo à IA.</div>' : '') +
    (!(+s.minutos > 0) ? '<div class="muted" style="margin-top:6px">Sem duração definida: tempos estimados pelo tamanho do esboço. Defina os minutos em Editar.</div>' : '') +
    '<div class="acoes"><button class="pri" id="tIA"' + (iaTempoOcupado ? ' disabled' : '') + '>' + (iaTempoOcupado ? 'Dividindo...' : pl.fonte === 'ia' ? '✨ Dividir de novo com IA' : '✨ Dividir com IA') + '</button>' +
    (pl.fonte === 'ia' ? '<button id="tAuto">Usar estimativa automática</button>' : '') + '</div>' +
    '<div class="muted" id="tempoMsg" style="margin-top:6px"></div>';
  $('tIA').onclick = dividirComIA;
  if ($('tAuto')) $('tAuto').onclick = usarAutomatico;
}
/* marca os minutos ao lado de cada seção do texto */
function marcarMinutos(cont, s){
  const pl = planoTempo(s); if (!pl) return;
  let acc = 0;
  cont.querySelectorAll('.sec').forEach((el, i) => {
    const x = pl.secoes[i]; if (!x) return;
    const de = acc; acc += x.min; el.dataset.ate = acc;
    const sp = document.createElement('span'); sp.className = 'sm'; sp.textContent = x.min + "' · " + de + '–' + acc + "'";
    el.appendChild(sp);
  });
}

/* ---------- armazenamento: só na conta de quem entrou ---------- */
let backend = null, sermoes = [], carregado = false, aviso = '', logado = false;
/* dentro do Claude usa a conta do Claude; no GitHub Pages usa o Supabase (mesma conta do Cifras do Louvor) */
const EM_CLAUDE = !!(window.claude && window.claude.use);
const novoId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ordenar = () => sermoes.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
const semPermissao = e => /perm|denied|forbidden|unauth|not.?allowed/i.test(String(e && (e.code || '') + ' ' + (e.message || '')));
/* grava (ou apaga, se dados === null) um sermão na conta */
async function salvarSermao(id, dados){
  if (!backend) throw { code:'sem-login' };
  try { if (dados === null) await backend.apagar(id); else await backend.salvar(id, dados); }
  catch (e) {
    if (semPermissao(e)) { aviso = 'Sua conta não tem permissão para salvar aqui. Peça ao dono do app para dar acesso a você.'; atualizar(); }
    throw e;
  }
}
const semId = s => { const { id, ...r } = s; return r; };

function atualizar(){
  const n = sermoes.length, preg = sermoes.filter(s => s.status === 'pregado').length;
  $('status').textContent = carregado ? n + (n === 1 ? ' sermão' : ' sermões') + (preg ? ' · ' + preg + ' pregado' + (preg === 1 ? '' : 's') : '') + ' · só você vê' : 'Carregando...';
  $('bkMsg').textContent = aviso;
  desenharLista();
  if (telaAtual === 'vVer') desenharVer();
  if ($('pulpito').classList.contains('on')) desenharPulpito();
}

/* ---------- estado de tela ---------- */
let atual = null, editando = null, telaAtual = 'vLista', origemBiblia = 'vLista', origemDic = 'vLista';
let filtro = ls.get('filtro','todos'), busca = '';
let fs = +ls.get('fs', 17) || 17, pfs = +ls.get('pfs', 30) || 30;
const porId = id => sermoes.find(s => s.id === id);
const TELAS = ['vLista','vVer','vEdit','vBiblia','vDic'];
function tela(nome){
  pararVer();
  telaAtual = nome;
  TELAS.forEach(v => $(v).classList.toggle('hide', v !== nome));
  if (nome !== 'vBiblia') $('selBar').classList.add('hide'); else mostrarSelBar();
  window.scrollTo(0,0);
}
const fmtData = d => { if (!d) return ''; const [a,m,dia] = d.split('-'); return dia && m && a ? dia + '/' + m + '/' + a : d; };
const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };

/* ---------- lista ---------- */
function desenharFiltros(){
  const series = [...new Set(sermoes.map(s => (s.serie || '').trim()).filter(Boolean))];
  const ops = series.map(s => ['serie:' + s, 'Série: ' + s]);
  if (!['todos','rascunho','pronto','pregado'].includes(filtro) && !ops.some(o => o[0] === filtro)) filtro = 'todos';
  $('filtros').innerHTML = ops.map(([v, t]) => '<button data-f="' + esc(v) + '" class="' + (v === filtro ? 'on' : '') + '">' + esc(t) + '</button>').join('');
  $('filtros').classList.toggle('hide', !ops.length);
  /* menu de baixo: situação, com a quantidade de cada uma */
  const conta = st => sermoes.filter(s => st === 'todos' || (s.status || 'rascunho') === st).length;
  document.querySelectorAll('#abas button').forEach(b => {
    b.classList.toggle('on', b.dataset.f === filtro);
    b.setAttribute('aria-pressed', b.dataset.f === filtro);
    b.querySelector('b').textContent = carregado ? conta(b.dataset.f) : '';
  });
}
$('abas').onclick = e => { const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.f; ls.set('filtro', filtro); desenharLista(); window.scrollTo(0, 0); };
$('filtros').onclick = e => { const b = e.target.closest('button'); if (!b) return; filtro = filtro === b.dataset.f ? 'todos' : b.dataset.f; ls.set('filtro', filtro); desenharLista(); };
$('busca').oninput = e => { busca = semAcento(e.target.value.trim()); desenharLista(); };
function visiveis(){
  return sermoes.filter(s => {
    if (filtro.startsWith('serie:')) { if ((s.serie || '').trim() !== filtro.slice(6)) return false; }
    else if (filtro !== 'todos' && (s.status || 'rascunho') !== filtro) return false;
    return !busca || semAcento([s.titulo, s.referencia, s.serie, s.pregador].join(' ')).includes(busca);
  });
}
function desenharLista(){
  desenharFiltros();
  const L = $('lista');
  if (!carregado) { L.innerHTML = ''; return; }
  if (!sermoes.length){
    L.innerHTML = '<div class="vazio">Nenhum sermão ainda.<br>Toque em <b>+ Sermão</b> para começar, ou<br><br><button id="btnExemplos">Adicionar 3 esboços de exemplo</button></div>';
    return;
  }
  const vs = visiveis();
  if (!vs.length) { L.innerHTML = '<div class="vazio">Nada encontrado com esse filtro.</div>'; return; }
  const filtrado = filtro !== 'todos' || busca;
  L.innerHTML = vs.map((s, i) => {
    const st = STATUS[s.status] ? s.status : 'rascunho';
    const sub = [s.serie, s.data ? fmtData(s.data) : ''].filter(Boolean).join(' · ');
    return '<div class="ser" data-id="' + esc(s.id) + '"><span class="n">' + (i+1) + '</span>' +
      '<div class="info"><div class="t">' + esc(s.titulo || 'Sem título') + '</div>' +
      (s.referencia ? '<div class="ref">' + esc(s.referencia) + '</div>' : '') +
      (sub ? '<div class="muted">' + esc(sub) + '</div>' : '') + '</div>' +
      '<div class="tags"><span class="tag ' + st + '">' + STATUS[st] + '</span>' +
      (s.minutos ? '<span class="tag">' + esc(s.minutos) + ' min</span>' : '') + '</div>' +
      (!filtrado ? '<div class="mv"><button data-a="up" aria-label="Subir">▲</button><button data-a="down" aria-label="Descer">▼</button></div>' : '') +
      '</div>';
  }).join('');
}
$('lista').onclick = async e => {
  if (e.target.id === 'btnExemplos') {
    e.target.disabled = true;
    try {
      const ex = await carregar('dados/exemplos.json');
      for (const [k, s] of ex.entries()) await salvarSermao(novoId(), { ...s, ordem: k + 1, atualizadoEm: new Date().toISOString() });
    } catch (err) { $('status').textContent = 'Não consegui adicionar os exemplos agora.'; e.target.disabled = false; }
    return;
  }
  const card = e.target.closest('.ser'); if (!card) return;
  const a = e.target.closest('button')?.dataset.a;
  if (a) { mover(card.dataset.id, a === 'up' ? -1 : 1); return; }
  abrir(card.dataset.id);
};
async function mover(id, d){
  const i = sermoes.findIndex(s => s.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= sermoes.length) return;
  const a = sermoes[i], b = sermoes[j];
  const oa = b.ordem ?? j + 1, ob = a.ordem ?? i + 1;
  try {
    await salvarSermao(a.id, { ...semId(a), ordem: oa === ob ? j + 1 : oa });
    await salvarSermao(b.id, { ...semId(b), ordem: oa === ob ? i + 1 : ob });
  } catch (e) { $('status').textContent = 'Não consegui reordenar agora.'; }
}

/* ---------- ver ---------- */
function abrir(id){ atual = id; desenharVer(); tela('vVer'); }
function desenharVer(){
  const s = porId(atual); if (!s) { if (carregado) tela('vLista'); return; }
  $('verTitulo').textContent = s.titulo || 'Sem título';
  const st = STATUS[s.status] ? s.status : 'rascunho';
  $('verMeta').innerHTML = [
    s.referencia ? '<span class="ref">' + refHtml(s.referencia) + '</span>' : '',
    s.serie ? '<span>Série: ' + esc(s.serie) + '</span>' : '',
    '<span>' + STATUS[st] + (s.data ? ' · ' + esc(fmtData(s.data)) : '') + '</span>',
    s.minutos ? '<span>' + esc(s.minutos) + ' min</span>' : '',
    s.pregador ? '<span>' + esc(s.pregador) + '</span>' : ''
  ].join('');
  const tem = (s.conteudo || '').trim();
  $('verTexto').innerHTML = tem ? render(s.conteudo) : '<p class="muted">Ainda sem esboço. Toque em Editar para escrever.</p>';
  $('verTexto').style.setProperty('--fs', fs + 'px');
  $('tTopicos').classList.toggle('pri', soTopicos);
  $('tMarcar').textContent = st === 'pregado' ? 'Pregado ✓' : 'Marcar como pregado';
  $('tMarcar').disabled = st === 'pregado';
  const n = numSecoes(s.conteudo);
  $('tInfo').textContent = n ? n + ' seções' + (s.minutos ? ' · ' + s.minutos + ' min no total' : '') : '';
  marcarMinutos($('verTexto'), s);
  desenharTempo(s);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a.ref'); if (!a) return;
  e.preventDefault();
  const r = lerRef(a.dataset.ref); if (r) abrirBiblia(telaAtual, r);
});
function alternarTopicos(){
  soTopicos = !soTopicos; ls.set('soTopicos', soTopicos ? '1' : '0');
  $('pTopicos').classList.toggle('on', soTopicos);
  if (telaAtual === 'vVer') desenharVer();
  if ($('pulpito').classList.contains('on')) desenharPulpito();
}
$('tTopicos').onclick = alternarTopicos;
$('pTopicos').onclick = alternarTopicos;
$('tMarcar').onclick = async () => {
  const s = porId(atual); if (!s) return;
  try { await salvarSermao(s.id, { ...semId(s), status:'pregado', data: s.data || hojeISO() }); }
  catch (e) { $('tInfo').textContent = 'Não consegui salvar agora.'; }
};
$('tCopiar').onclick = async () => {
  const s = porId(atual); if (!s) return;
  const txt = (s.titulo || '') + (s.referencia ? '\n' + s.referencia : '') + '\n\n' + (s.conteudo || '');
  try { await navigator.clipboard.writeText(txt); $('tInfo').textContent = 'Texto copiado.'; }
  catch (e) { $('tInfo').textContent = 'Não consegui copiar neste aparelho.'; }
};
$('fMais').onclick = () => { fs = Math.min(36, fs + 2); ls.set('fs', fs); desenharVer(); };
$('fMenos').onclick = () => { fs = Math.max(12, fs - 2); ls.set('fs', fs); desenharVer(); };
$('verVoltar').onclick = () => tela('vLista');
$('verEditar').onclick = () => editar(atual);
let avisoDelVer = 0;
$('verExcluir').onclick = async () => {
  if (Date.now() - avisoDelVer > 4000) { avisoDelVer = Date.now(); $('tInfo').textContent = 'Toque de novo em "Excluir" para apagar este sermão.'; return; }
  try { const id = atual; atual = null; tela('vLista'); await salvarSermao(id, null); }
  catch (e) { $('status').textContent = 'Não consegui excluir agora.'; }
};

/* rolagem na tela normal */
let rolaV = false, velV = 1, ultV = 0, acV = 0;
function passoVer(t){
  if (!rolaV) return;
  const dt = ultV ? (t - ultV) / 1000 : 0; ultV = t;
  acV += dt * 18 * velV;
  if (acV >= 1) {
    const antes = window.scrollY;
    window.scrollBy(0, Math.floor(acV)); acV -= Math.floor(acV);
    if (window.scrollY === antes && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) { pararVer(); return; }
  }
  requestAnimationFrame(passoVer);
}
function pararVer(){ rolaV = false; $('vScroll').classList.remove('on'); $('vScroll').textContent = '▶ Rolar'; }
$('vScroll').onclick = () => {
  rolaV = !rolaV; $('vScroll').classList.toggle('on', rolaV);
  $('vScroll').textContent = rolaV ? '⏸ Parar' : '▶ Rolar';
  if (rolaV) { ultV = 0; acV = 0; requestAnimationFrame(passoVer); }
};
$('vVel').onclick = () => { const v = [0.5,1,1.5,2,3]; velV = v[(v.indexOf(velV)+1) % v.length]; $('vVel').textContent = velV + 'x'; };

/* ---------- púlpito ---------- */
let rolando = false, vel = 1, ult = 0, acum = 0;
let relOn = false, relIni = 0, relAcum = 0, relTimer = null;
function desenharPulpito(){
  const s = porId(atual); if (!s) return;
  $('pTitulo').textContent = s.titulo || '';
  $('pRef').textContent = [s.referencia, s.minutos ? 'meta ' + s.minutos + ' min' : ''].filter(Boolean).join(' · ');
  $('pTexto').innerHTML = (s.conteudo || '').trim() ? render(s.conteudo) : '<p>Sem esboço.</p>';
  $('pTexto').querySelectorAll('a.ref').forEach(a => a.replaceWith(a.textContent));
  marcarMinutos($('pTexto'), s);
  mostrarMarca();
  $('pTexto').style.setProperty('--pfs', pfs + 'px');
  $('pTopicos').classList.toggle('on', soTopicos);
  marcarSecao(); tique();
}
const secoes = () => [...$('pTexto').querySelectorAll('.sec')];
function secaoAtual(){
  const box = $('pScrollBox'), top = box.scrollTop + 80;
  let i = -1; secoes().forEach((el, k) => { if (el.offsetTop - box.offsetTop <= top) i = k; });
  return i;
}
function marcarSecao(){
  const i = secaoAtual(), ss = secoes();
  ss.forEach((el, k) => el.classList.toggle('atual', k === i));
  tempoSecao();
  $('pAnt').disabled = i <= 0 && $('pScrollBox').scrollTop < 5;
  $('pProx').disabled = i >= ss.length - 1;
}
function irSecao(d){
  const ss = secoes(); if (!ss.length) return;
  let i = secaoAtual() + d;
  if (d < 0 && i < 0) { $('pScrollBox').scrollTop = 0; return; }
  i = Math.max(0, Math.min(ss.length - 1, i));
  $('pScrollBox').scrollTop = ss[i].offsetTop - $('pScrollBox').offsetTop - 8;
}
$('pScrollBox').addEventListener('scroll', marcarSecao, { passive:true });

/* púlpito: toque e segure um trecho para marcar onde parou (fica salvo neste aparelho) */
const chaveMarca = () => 'parei.' + atual;
function mostrarMarca(){
  const l = ls.get(chaveMarca(), '');
  $('pTexto').querySelectorAll('.parei').forEach(el => el.classList.remove('parei'));
  const el = l !== '' ? $('pTexto').querySelector('[data-l="' + l + '"]') : null;
  if (el) el.classList.add('parei');
  $('pMarca').classList.toggle('hide', !el);
}
let segP = null, ignorarCliqueP = false;
function marcarAqui(el){
  const l = el.dataset.l, mesma = ls.get(chaveMarca(), '') === l;
  if (mesma) { try { localStorage.removeItem(chaveMarca()); } catch (e) {} }
  else ls.set(chaveMarca(), l);
  try { navigator.vibrate?.(30); } catch (e) {}
  mostrarMarca();
}
$('pTexto').addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const el = e.target.closest('[data-l]'); if (!el) return;
  segP = { x: e.clientX, y: e.clientY, t: setTimeout(() => { segP = null; ignorarCliqueP = true; marcarAqui(el); }, 550) };
});
$('pTexto').addEventListener('pointermove', e => { if (segP && Math.hypot(e.clientX - segP.x, e.clientY - segP.y) > 10) { clearTimeout(segP.t); segP = null; } });
['pointerup','pointercancel','pointerleave'].forEach(t => $('pTexto').addEventListener(t, () => { if (segP) { clearTimeout(segP.t); segP = null; } }));
$('pScrollBox').addEventListener('scroll', () => { if (segP) { clearTimeout(segP.t); segP = null; } }, { passive:true });
$('pTexto').addEventListener('contextmenu', e => e.preventDefault());
$('pTexto').addEventListener('click', e => { if (ignorarCliqueP) { ignorarCliqueP = false; e.preventDefault(); e.stopPropagation(); } }, true);
$('pMarca').onclick = () => {
  const el = $('pTexto').querySelector('.parei'); if (!el) return;
  $('pScrollBox').scrollTop = el.offsetTop - $('pScrollBox').offsetTop - $('pScrollBox').clientHeight / 3;
};
function abrirPulpito(){
  $('pulpito').classList.add('on'); desenharPulpito(); $('pScrollBox').scrollTop = 0; marcarSecao();
  try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch (e) {}
  try { navigator.wakeLock?.request('screen').then(l => { window._wl = l; }).catch(() => {}); } catch (e) {}
}
function fecharPulpito(){
  $('pulpito').classList.remove('on','limpo'); pararRolagem();
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  try { window._wl?.release(); } catch (e) {}
  desenharVer();
}
function passo(t){
  if (!rolando) return;
  const dt = ult ? (t - ult) / 1000 : 0; ult = t;
  acum += dt * 18 * vel;
  if (acum >= 1) { $('pScrollBox').scrollTop += Math.floor(acum); acum -= Math.floor(acum); }
  requestAnimationFrame(passo);
}
function pararRolagem(){ rolando = false; $('pScroll').classList.remove('on'); $('pScroll').textContent = '▶ Rolar'; }
$('pScroll').onclick = () => {
  rolando = !rolando; $('pScroll').classList.toggle('on', rolando);
  $('pScroll').textContent = rolando ? '⏸ Parar' : '▶ Rolar';
  if (rolando) { ult = 0; acum = 0; requestAnimationFrame(passo); }
};
$('pVel').onclick = () => { const v = [0.5,1,1.5,2,3]; vel = v[(v.indexOf(vel)+1) % v.length]; $('pVel').textContent = vel + 'x'; };
/* cronômetro: azul nos 5 min finais, vermelho ao passar da meta */
const decorrido = () => relAcum + (relOn ? Date.now() - relIni : 0);
const mmss = ms => { const t = Math.floor(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2,'0'); };
function tique(){
  const s = porId(atual), ms = decorrido(), meta = (s && s.minutos ? s.minutos : 0) * 60000;
  $('relogio').textContent = (relOn ? '⏸ ' : '▶ ') + mmss(ms) + (meta ? ' / ' + s.minutos + "'" : '');
  $('relogio').classList.toggle('aviso', !!meta && ms >= meta - 300000 && ms < meta);
  $('relogio').classList.toggle('vermelho', !!meta && ms >= meta);
  $('pProg').firstElementChild.style.width = meta ? Math.min(100, ms / meta * 100) + '%' : '0';
  tempoSecao();
}
/* no púlpito: até quando a seção atual deveria ir, e aviso se passou */
function tempoSecao(){
  const el = $('pSecT'); if (!el) return;
  const ss = secoes(), i = Math.max(0, secaoAtual()), sec = ss[i];
  if (!sec || !sec.dataset.ate) { el.textContent = ''; el.classList.remove('atraso'); return; }
  const ate = +sec.dataset.ate * 60000, ms = decorrido(), nome = sec.firstChild ? sec.firstChild.textContent : '';
  const atraso = relAcum + (relOn ? 1 : 0) > 0 && ms > ate;
  el.textContent = atraso ? nome + ': passou ' + mmss(ms - ate) : nome + ': até ' + sec.dataset.ate + "'";
  el.classList.toggle('atraso', atraso);
}
$('relogio').onclick = () => {
  if (relOn) { relAcum += Date.now() - relIni; relOn = false; clearInterval(relTimer); }
  else { relIni = Date.now(); relOn = true; relTimer = setInterval(tique, 500); }
  tique();
};
$('pZerar').onclick = () => { relOn = false; clearInterval(relTimer); relAcum = 0; tique(); };
function alternarLimpo(v){
  $('pulpito').classList.toggle('limpo', v);
  if (v) { $('pDica').classList.add('on'); setTimeout(() => $('pDica').classList.remove('on'), 2000); }
}
$('pLimpo').onclick = () => alternarLimpo(true);
$('pScrollBox').addEventListener('click', () => { if ($('pulpito').classList.contains('limpo')) alternarLimpo(false); });
$('verPulpito').onclick = abrirPulpito;
$('pFechar').onclick = fecharPulpito;
$('pAnt').onclick = () => irSecao(-1);
$('pProx').onclick = () => irSecao(1);
$('pFMais').onclick = () => { pfs = Math.min(64, pfs + 3); ls.set('pfs', pfs); $('pTexto').style.setProperty('--pfs', pfs + 'px'); };
$('pFMenos').onclick = () => { pfs = Math.max(16, pfs - 3); ls.set('pfs', pfs); $('pTexto').style.setProperty('--pfs', pfs + 'px'); };
document.addEventListener('keydown', e => {
  if ($('pulpito').classList.contains('on')) {
    if (e.key === 'Escape') fecharPulpito();
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); irSecao(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); irSecao(-1); }
    if (e.key === ' ') { e.preventDefault(); $('pScroll').click(); }
    return;
  }
  if (telaAtual === 'vBiblia' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
    if (e.key === 'ArrowRight') irCap(1);
    if (e.key === 'ArrowLeft') irCap(-1);
  }
});

/* ---------- editar ---------- */
const CAMPOS = { titulo:'edTitulo', referencia:'edRef', serie:'edSerie', status:'edStatus', data:'edData', minutos:'edMin', pregador:'edPregador', conteudo:'edTexto' };
function editar(id, campos){
  editando = id;
  const s = campos || (id ? porId(id) : null) || { status:'rascunho', conteudo: MODELO };
  $('edCab').textContent = id ? 'Editar sermão' : 'Novo sermão';
  for (const [k, el] of Object.entries(CAMPOS)) $(el).value = s[k] ?? (k === 'status' ? 'rascunho' : '');
  if (!$('edMin').value || $('edMin').value === '0') $('edMin').value = '';
  $('edSalvoMsg').textContent = '';
  $('edExcluir').classList.toggle('hide', !id);
  tela('vEdit');
}
const lerCampos = () => Object.fromEntries(Object.entries(CAMPOS).map(([k, el]) => [k, $(el).value]));
$('btnNovo').onclick = () => editar(null);
$('edVoltar').onclick = () => editando ? abrir(editando) : tela('vLista');
let avisoModelo = 0;
$('edModelo').onclick = () => {
  if ($('edTexto').value.trim() && Date.now() - avisoModelo > 4000) { avisoModelo = Date.now(); $('edSalvoMsg').textContent = 'Isso substitui o esboço atual. Toque de novo para confirmar.'; return; }
  $('edTexto').value = MODELO; $('edSalvoMsg').textContent = '';
};
let cursorEd = null;
$('edVersiculo').onclick = () => {
  cursorEd = [$('edTexto').selectionStart, $('edTexto').selectionEnd];
  const r = lerRef($('edRef').value);
  abrirBiblia('vEdit', r);
};
$('edDic').onclick = () => abrirDic('vEdit');
function inserirNoEditor(txt){
  const ta = $('edTexto'), [a, b] = cursorEd || [ta.value.length, ta.value.length];
  const antes = ta.value.slice(0, a), depois = ta.value.slice(b);
  const pre = antes && !antes.endsWith('\n') ? '\n' : '', pos = depois && !depois.startsWith('\n') ? '\n' : '';
  ta.value = antes + pre + txt + pos + depois;
  const p = (antes + pre + txt).length;
  tela('vEdit');
  try { ta.focus(); ta.setSelectionRange(p, p); } catch (e) {}
  cursorEd = [p, p];
}
$('edSalvar').onclick = async () => {
  const c = lerCampos();
  const titulo = c.titulo.trim();
  if (!titulo) { $('edSalvoMsg').textContent = 'Dê um título para o sermão.'; return; }
  $('edSalvar').disabled = true; $('edSalvoMsg').textContent = 'Salvando...';
  try {
    const dados = {
      titulo, referencia: c.referencia.trim(), serie: c.serie.trim(),
      status: STATUS[c.status] ? c.status : 'rascunho', data: c.data,
      minutos: Math.max(0, Math.min(180, parseInt(c.minutos) || 0)),
      pregador: c.pregador.trim(), conteudo: c.conteudo.replace(/\r/g,''), atualizadoEm: new Date().toISOString()
    };
    const id = editando || novoId();
    const velho = porId(id);
    dados.ordem = velho ? (velho.ordem ?? 0) : sermoes.reduce((a, s) => Math.max(a, s.ordem ?? 0), 0) + 1;
    dados.tempos = velho && velho.tempos ? velho.tempos : null;
    await salvarSermao(id, dados);
    editando = id;
    $('edSalvoMsg').textContent = 'Salvo.';
    setTimeout(() => abrir(id), 300);
  } catch (err) {
    $('edSalvoMsg').textContent = 'Não consegui salvar (' + (err && err.code || 'erro') + '). Tente de novo.';
  }
  $('edSalvar').disabled = false;
};
let avisoDel = 0;
$('edExcluir').onclick = async () => {
  if (Date.now() - avisoDel > 4000) { avisoDel = Date.now(); $('edSalvoMsg').textContent = 'Toque de novo em "Excluir sermão" para confirmar.'; return; }
  try { const id = editando; editando = null; atual = null; tela('vLista'); await salvarSermao(id, null); }
  catch (e) { $('status').textContent = 'Não consegui excluir agora.'; }
};

/* ---------- Bíblia ---------- */
let bLivro = +ls.get('bLivro', 42) || 0, bCap = +ls.get('bCap', 1) || 1, bVer = 'arc', bfs = +ls.get('bfs', 18) || 18;
let selecao = new Set(), destaque = null, buscaId = 0, ultimoCap = '';
const arq = (ver, b) => 'dados/' + ver + '/' + String(b + 1).padStart(2, '0') + '.json';
function opcoesLivros(){
  $('bLivro').innerHTML = LIVROS.map(([n], i) => '<option value="' + i + '">' + esc(n) + '</option>').join('');
}
function opcoesCaps(){
  $('bCap').innerHTML = Array.from({ length: LIVROS[bLivro][2] }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + '</option>').join('');
}
function abrirBiblia(origem, r){
  if (!LIVROS.length) return;
  origemBiblia = origem === 'vBiblia' ? origemBiblia : origem;
  if (r) { bLivro = r.b; bCap = r.c; }
  selecao = new Set();
  if (r && r.v1) { for (let v = r.v1; v <= (r.v2 || r.v1); v++) selecao.add(v); destaque = r.v1; }
  $('bRes').classList.add('hide');
  tela('vBiblia');
  desenharCap();
}
async function desenharCap(){
  ls.set('bLivro', bLivro); ls.set('bCap', bCap); ls.set('bVer', bVer);
  $('bLivro').value = String(bLivro); opcoesCaps(); $('bCap').value = String(bCap);
  document.querySelectorAll('#vBiblia .seg button').forEach(b => b.classList.toggle('on', b.dataset.v === bVer));
  $('bAnt').disabled = bLivro === 0 && bCap === 1;
  $('bProx').disabled = bLivro === LIVROS.length - 1 && bCap === LIVROS[bLivro][2];
  const r = { b: bLivro, c: bCap };
  $('bExt').innerHTML = 'Este capítulo em: ' + EXTERNAS.map(v => '<a href="' + linkYV(r, v) + '" target="_blank" rel="noopener">' + v + '</a>').join('');
  $('bTexto').style.setProperty('--bfs', bfs + 'px');
  $('bTexto').classList.toggle('lado', bVer === 'lado');
  $('bMsg').textContent = '';
  const pedido = bLivro + ':' + bCap + ':' + bVer;
  $('bTexto').dataset.pedido = pedido;
  try {
    const [arc, kjv] = await Promise.all([
      bVer !== 'kjv' ? carregar(arq('arc', bLivro)) : null,
      bVer !== 'arc' ? carregar(arq('kjv', bLivro)) : null
    ]);
    if ($('bTexto').dataset.pedido !== pedido) return;
    const pt = arc ? arc[bCap - 1] || [] : [], en = kjv ? kjv[bCap - 1] || [] : [];
    const n = Math.max(pt.length, en.length);
    let h = '<h3>' + esc(LIVROS[bLivro][0]) + ' ' + bCap + (bVer === 'kjv' ? ' <span class="lingua">KJV · inglês</span>' : bVer === 'lado' ? ' <span class="lingua">ARC · KJV</span>' : ' <span class="lingua">ARC 1911</span>') + '</h3>';
    for (let v = 1; v <= n; v++) {
      const a = pt[v - 1], k = en[v - 1];
      h += '<div class="vers' + (selecao.has(v) ? ' sel' : '') + '" data-v="' + v + '"><span><sup>' + v + '</sup>' +
        esc(bVer === 'kjv' ? k || '' : a || '') + '</span>' + (bVer === 'lado' ? '<span class="en">' + esc(k || '') + '</span>' : '') + '</div>';
    }
    const mesmoCap = ultimoCap === bLivro + ':' + bCap; ultimoCap = bLivro + ':' + bCap;
    /* trocar de versão mantém o mesmo versículo no alto da tela */
    const topo = $('vBiblia').querySelector('.bTop').getBoundingClientRect().bottom;
    const ancora = mesmoCap ? [...$('bTexto').querySelectorAll('.vers')].find(d => d.getBoundingClientRect().bottom > topo + 4) : null;
    const vAncora = ancora ? ancora.dataset.v : null;
    $('bTexto').innerHTML = h;
    mostrarSelBar();
    if (destaque) { const el = $('bTexto').querySelector('[data-v="' + destaque + '"]'); destaque = null; if (el) el.scrollIntoView({ block:'center' }); }
    else if (!mesmoCap) window.scrollTo(0, 0);
    else if (vAncora) { const el = $('bTexto').querySelector('[data-v="' + vAncora + '"]'); if (el) window.scrollBy(0, el.getBoundingClientRect().top - topo - 6); }
  } catch (e) {
    $('bTexto').innerHTML = '';
    $('bMsg').textContent = 'Não consegui abrir este capítulo. Verifique a internet e tente de novo.';
  }
}
function irCap(d){
  let b = bLivro, c = bCap + d;
  if (c < 1) { if (b === 0) return; b--; c = LIVROS[b][2]; }
  if (c > LIVROS[b][2]) { if (b === LIVROS.length - 1) return; b++; c = 1; }
  bLivro = b; bCap = c; selecao = new Set(); desenharCap();
}
$('bLivro').onchange = e => { bLivro = +e.target.value; bCap = 1; selecao = new Set(); desenharCap(); };
$('bCap').onchange = e => { bCap = +e.target.value; selecao = new Set(); desenharCap(); };
$('bAnt').onclick = () => irCap(-1);
$('bProx').onclick = () => irCap(1);
$('bFMais').onclick = () => { bfs = Math.min(34, bfs + 2); ls.set('bfs', bfs); $('bTexto').style.setProperty('--bfs', bfs + 'px'); };
$('bFMenos').onclick = () => { bfs = Math.max(13, bfs - 2); ls.set('bfs', bfs); $('bTexto').style.setProperty('--bfs', bfs + 'px'); };
$('bVoltar').onclick = () => { selecao = new Set(); tela(origemBiblia === 'vBiblia' ? 'vLista' : origemBiblia); if (origemBiblia === 'vVer') desenharVer(); };
$('bTexto').onclick = e => {
  if (ignorarClique) { ignorarClique = false; return; }
  const d = e.target.closest('.vers'); if (!d) return;
  const v = +d.dataset.v;
  if (selecao.has(v)) selecao.delete(v); else selecao.add(v);
  d.classList.toggle('sel', selecao.has(v));
  mostrarSelBar();
};
function refSelecao(){
  const vs = [...selecao].sort((a, b) => a - b);
  const partes = []; let ini = vs[0], ant = vs[0];
  for (const v of vs.slice(1).concat([null])) { if (v === ant + 1) { ant = v; continue; } partes.push(ini === ant ? '' + ini : ini + '-' + ant); ini = ant = v; }
  return ABR[bLivro] + ' ' + bCap + ':' + partes.join(',');
}
function mostrarSelBar(){
  const tem = telaAtual === 'vBiblia' && selecao.size > 0;
  $('selBar').classList.toggle('hide', !tem);
  if (!tem) return;
  $('selRef').textContent = refSelecao();
  $('selInserir').classList.toggle('hide', origemBiblia !== 'vEdit');
}
async function textoSelecao(){
  const ver = bVer === 'kjv' ? 'kjv' : 'arc';
  const livro = await carregar(arq(ver, bLivro));
  const cap = livro[bCap - 1] || [];
  return { ver: ver === 'kjv' ? 'KJV' : 'ARC', txt: [...selecao].sort((a, b) => a - b).map(v => cap[v - 1] || '').join(' ') };
}
$('selInserir').onclick = async () => {
  const { ver, txt } = await textoSelecao();
  const ref = refSelecao();
  selecao = new Set();
  inserirNoEditor('> "' + txt + '" (' + ref + ' ' + ver + ')');
};
$('selCopiar').onclick = async () => {
  const { ver, txt } = await textoSelecao();
  try { await navigator.clipboard.writeText('"' + txt + '" (' + refSelecao() + ' ' + ver + ')'); $('bMsg').textContent = 'Copiado.'; }
  catch (e) { $('bMsg').textContent = 'Não consegui copiar neste aparelho.'; }
};
function abrirExterno(ver){
  const vs = [...selecao].sort((a, b) => a - b);
  const url = linkYV({ b: bLivro, c: bCap, v1: vs[0], v2: vs[vs.length - 1] }, ver);
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
}
document.querySelectorAll('#selBar [data-ext]').forEach(b => b.onclick = () => abrirExterno(b.dataset.ext));
$('selLimpar').onclick = () => { selecao = new Set(); $('bTexto').querySelectorAll('.vers.sel').forEach(d => d.classList.remove('sel')); mostrarSelBar(); };

/* ir para referência ou buscar palavra em toda a Bíblia */
$('bBusca').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('bIr').click(); } });
$('bIr').onclick = async () => {
  const q = $('bBusca').value.trim(); if (!q) return;
  const r = lerRef(q);
  if (r) { $('bBusca').value = ''; abrirBiblia('vBiblia', r); return; }
  const termo = base1(q);
  if (termo.length < 3) { $('bMsg').textContent = 'Digite uma referência (ex.: Rm 8:28) ou uma palavra com 3 letras ou mais.'; return; }
  const id = ++buscaId, ver = bVer === 'kjv' ? 'kjv' : 'arc', res = [], MAX = 300;
  $('bRes').classList.remove('hide'); $('bRes').innerHTML = '';
  for (let b = 0; b < LIVROS.length && res.length < MAX; b++) {
    if (id !== buscaId) return;
    $('bMsg').textContent = 'Buscando "' + q + '" em ' + LIVROS[b][0] + '... (' + (b + 1) + ' de 66)';
    let livro; try { livro = await carregar(arq(ver, b)); } catch (e) { continue; }
    livro.forEach((cap, ci) => cap.forEach((t, vi) => {
      if (res.length >= MAX) return;
      const pos = base1(t).indexOf(termo);
      if (pos >= 0) res.push([b, ci + 1, vi + 1, t, pos]);
    }));
  }
  if (id !== buscaId) return;
  $('bMsg').textContent = res.length ? res.length + (res.length >= MAX ? '+ ' : ' ') + 'versículos com "' + q + '"' + (ver === 'arc' ? ' (Almeida)' : ' (King James, inglês)') : 'Nenhum versículo com "' + q + '".';
  $('bRes').innerHTML = (res.length ? '<button id="bFecharRes">Fechar resultados</button>' : '') + res.map(([b, c, v, t, p]) =>
    '<div class="r" data-b="' + b + '" data-c="' + c + '" data-v="' + v + '"><b>' + ABR[b] + ' ' + c + ':' + v + '</b> ' +
    esc(t.slice(0, p)) + '<mark>' + esc(t.slice(p, p + termo.length)) + '</mark>' + esc(t.slice(p + termo.length)) + '</div>').join('');
};
$('bRes').onclick = e => {
  if (e.target.id === 'bFecharRes') { $('bRes').classList.add('hide'); $('bMsg').textContent = ''; return; }
  const d = e.target.closest('.r'); if (!d) return;
  $('bRes').classList.add('hide'); $('bMsg').textContent = '';
  abrirBiblia('vBiblia', { b: +d.dataset.b, c: +d.dataset.c, v1: +d.dataset.v, v2: 0 });
};
$('navBiblia').onclick = () => abrirBiblia('vLista', null);

/* ---------- etimologia: tocar e segurar uma palavra ---------- */
let ignorarClique = false, segurar = null;
function palavraEm(x, y){
  let no = null, off = 0;
  if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(x, y); if (c) { no = c.offsetNode; off = c.offset; } }
  else if (document.caretRangeFromPoint) { const c = document.caretRangeFromPoint(x, y); if (c) { no = c.startContainer; off = c.startOffset; } }
  if (!no || no.nodeType !== 3) return null;
  const t = no.textContent, L = /[\p{L}\p{M}'’-]/u;
  let a = off, b = off;
  while (a > 0 && L.test(t[a - 1])) a--;
  while (b < t.length && L.test(t[b])) b++;
  const w = t.slice(a, b).replace(/^['’-]+|['’-]+$/g, '');
  return w ? { w, el: no.parentElement } : null;
}
function iniciarSegurar(x, y){
  cancelarSegurar();
  segurar = { x, y, t: setTimeout(() => { const s = segurar; segurar = null; if (s) dispararEtim(s.x, s.y); }, 500) };
}
function cancelarSegurar(){ if (segurar) { clearTimeout(segurar.t); segurar = null; } }
$('bTexto').addEventListener('pointerdown', e => { if (e.button === 0) iniciarSegurar(e.clientX, e.clientY); });
$('bTexto').addEventListener('pointermove', e => { if (segurar && Math.hypot(e.clientX - segurar.x, e.clientY - segurar.y) > 10) cancelarSegurar(); });
['pointerup','pointercancel','pointerleave'].forEach(t => $('bTexto').addEventListener(t, cancelarSegurar));
$('bTexto').addEventListener('scroll', cancelarSegurar, { passive:true });
window.addEventListener('scroll', cancelarSegurar, { passive:true });
$('bTexto').addEventListener('contextmenu', e => { e.preventDefault(); cancelarSegurar(); dispararEtim(e.clientX, e.clientY); });
function dispararEtim(x, y){
  const p = palavraEm(x, y); if (!p) return;
  const d = p.el.closest('.vers'); if (!d) return;
  ignorarClique = true; setTimeout(() => { ignorarClique = false; }, 700);
  const ingles = bVer === 'kjv' || !!p.el.closest('.en');
  try { navigator.vibrate?.(15); } catch (e) {}
  abrirEtim(p.w, +d.dataset.v, ingles);
}
const lev = (a, b) => {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
};
const prefixo = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
function parecido(a, b){
  if (!a || !b) return 0;
  if (a === b) return 100;
  const p = prefixo(a, b), d = lev(a, b), m = Math.min(a.length, b.length);
  if (p >= 4) return 50 + p;
  if (m >= 4 && d <= 2) return 45 - d;
  if (m >= 3 && d <= 1) return 40;
  return 0;
}
/* escolhe as palavras originais do versículo que correspondem à palavra tocada */
function escolher(palavra, lista, ingles, glo){
  const w = semAcento(palavra);
  const pts = lista.map(([num, en, es]) => {
    let sc = 0;
    if (ingles) for (const x of en.split(' ')) sc = Math.max(sc, parecido(w, semAcento(x)));
    else {
      for (const x of es.split(' ')) sc = Math.max(sc, parecido(w, semAcento(x)));
      for (const [termo, , n] of glo) if (n === num && termo.split(/[\s/(]+/).some(t => t.length >= 4 && prefixo(w, semAcento(t)) >= 5)) sc = Math.max(sc, 95);
    }
    return [num, sc];
  }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  return pts.length ? pts.filter(x => x[1] >= pts[0][1] - 5).slice(0, 2).map(x => x[0]) : [];
}
function cartaoEtim(num, st, prov){
  const e = st[num]; if (!e) return '';
  const [lem, tr, def, kjv, der] = e;
  const lingua = num[0] === 'H' ? 'hebraico' : 'grego';
  let h = '<div class="et' + (prov ? ' prov' : '') + '">' + (prov ? '<div class="muted">Palavra original provável</div>' : '') +
    '<div><span class="heb" lang="' + (num[0] === 'H' ? 'he' : 'el') + '" dir="auto">' + esc(lem) + '</span></div>' +
    '<div><span class="tr">' + esc(tr) + '</span> · ' + lingua + ' · <button class="lnk" data-strong="' + esc(num) + '">Strong ' + esc(num) + '</button></div>' +
    (def ? '<p><b>Significado</b> (inglês): ' + esc(def) + '</p>' : '') +
    (kjv ? '<p><b>Traduzida na KJV como:</b> ' + esc(kjv) + '</p>' : '') +
    (der ? '<p><b>Origem:</b> ' + marcarNums(der) + '</p>' : '');
  /* raízes: segue as palavras de que esta deriva, até 3 níveis */
  const vistos = new Set([num]), raizes = [];
  let fila = (der.match(/\b[HG]\d+\b/g) || []).map(n => [n, 1]);
  while (fila.length && raizes.length < 4) {
    const [n, nivel] = fila.shift();
    if (vistos.has(n) || !st[n]) continue; vistos.add(n);
    raizes.push([n, nivel]);
    if (nivel < 3) fila = fila.concat((st[n][4].match(/\b[HG]\d+\b/g) || []).map(m => [m, nivel + 1]));
  }
  if (raizes.length) h += '<div class="raiz"><b>Raízes</b>' + raizes.map(([n, nv]) => { const [l, t, d] = st[n];
    return '<p style="margin-left:' + (nv - 1) * 12 + 'px">' + '↳ '.repeat(1) + '<span lang="' + (n[0] === 'H' ? 'he' : 'el') + '" dir="auto" style="font-size:1.15em">' + esc(l) + '</span> <span class="tr">' + esc(t) + '</span> <button class="lnk" data-strong="' + n + '">' + n + '</button> — ' + esc((d || '').slice(0, 140)) + (d && d.length > 140 ? '…' : '') + '</p>'; }).join('') + '</div>';
  return h + '</div>';
}
let etimEstado = null;
async function abrirEtim(palavra, v, ingles){
  const ref = ABR[bLivro] + ' ' + bCap + ':' + v;
  $('etTitulo').textContent = '"' + palavra + '" · ' + ref;
  $('etCorpo').innerHTML = '<p class="muted">Carregando...</p>';
  $('etim').classList.remove('hide');
  try {
    const [orig, st, glo] = await Promise.all([carregar('dados/orig/' + String(bLivro + 1).padStart(2, '0') + '.json'), carregar('dados/strong.json'), carregar('dados/glossario.json')]);
    const lista = ((orig[bCap - 1] || [])[v - 1] || []).filter(([n]) => st[n]);
    if (!lista.length) { $('etCorpo').innerHTML = '<p class="muted">Não há palavras originais ligadas a este versículo.</p>'; return; }
    const achados = escolher(palavra, lista, ingles, glo);
    etimEstado = { lista, st, achados, mostrando: achados[0] || null };
    desenharEtim(palavra);
  } catch (e) { $('etCorpo').innerHTML = '<p class="muted">Não consegui carregar a etimologia. Verifique a internet.</p>'; }
}
function desenharEtim(palavra){
  const { lista, st, achados, mostrando } = etimEstado;
  let h = '';
  if (mostrando) h += cartaoEtim(mostrando, st, achados.includes(mostrando));
  else h += '<p>Não achei com certeza a palavra original de <b>' + esc(palavra) + '</b>. Escolha abaixo entre as palavras originais deste versículo.</p>';
  if (achados.length > 1 && mostrando === achados[0]) h += cartaoEtim(achados[1], st, true);
  h += '<p class="muted" style="margin-top:14px">Palavras originais deste versículo (com a tradução da KJV):</p><div class="chips">' +
    lista.map(([n, en]) => '<button data-et="' + esc(n) + '" class="' + (n === mostrando ? 'on' : '') + '"><span class="heb2" dir="auto">' + esc(st[n][0]) + '</span> ' + esc(en || st[n][1]) + '</button>').join('') + '</div>' +
    '<p class="muted" style="font-size:.8rem;margin-top:12px">A ligação entre a palavra em português e a original é feita por aproximação com a Reina-Valera (espanhol) e a King James. Confira sempre o contexto.</p>';
  $('etCorpo').innerHTML = h;
  $('etim').querySelector('.sheet').scrollTop = 0;
}
$('etCorpo').addEventListener('click', e => {
  const c = e.target.closest('[data-et]');
  if (c) { etimEstado.mostrando = c.dataset.et; desenharEtim($('etTitulo').textContent); return; }
  const s = e.target.closest('[data-strong]');
  if (s) { fecharEtim(); abrirDic('vBiblia', 'str', s.dataset.strong); }
});
function fecharEtim(){ $('etim').classList.add('hide'); }
$('etFechar').onclick = fecharEtim;
$('etim').addEventListener('click', e => { if (e.target.id === 'etim') fecharEtim(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('etim').classList.contains('hide')) fecharEtim(); });

/* ---------- dicionários ---------- */
let dTab = ls.get('dTab', 'glo'), dBuscaId = 0;
const DICAS = {
  glo: 'Buscar termo: graça, aliança, shalom...',
  str: 'Número (G26, H2617), palavra em inglês (love) ou transliteração (agape)',
  eas: 'Termo em inglês: Abraham, covenant, tabernacle...'
};
function abrirDic(origem, tab, q){
  origemDic = origem;
  if (tab) dTab = tab;
  if (q !== undefined) $('dBusca').value = q;
  tela('vDic'); buscarDic();
}
$('navDic').onclick = () => abrirDic('vLista');
$('dVoltar').onclick = () => { tela(origemDic); if (origemDic === 'vVer') desenharVer(); };
$('dTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; dTab = b.dataset.t; $('dBusca').value = ''; buscarDic(); };
let tDic = null;
$('dBusca').oninput = () => { clearTimeout(tDic); tDic = setTimeout(buscarDic, 200); };
const marcarNums = s => esc(s).replace(/\b([HG]\d{1,5})\b/g, '<button class="lnk" data-strong="$1">$1</button>');
async function buscarDic(){
  ls.set('dTab', dTab);
  document.querySelectorAll('#dTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === dTab));
  $('dBusca').placeholder = DICAS[dTab];
  const q = $('dBusca').value.trim(), qs = semAcento(q), id = ++dBuscaId;
  const arquivo = { glo:'dados/glossario.json', str:'dados/strong.json', eas:'dados/easton.json' }[dTab];
  $('dMsg').textContent = 'Carregando...';
  let dados; try { dados = await carregar(arquivo); } catch (e) { $('dMsg').textContent = 'Não consegui abrir o dicionário. Verifique a internet.'; return; }
  if (id !== dBuscaId) return;
  let html = '', n = 0;
  if (dTab === 'glo') {
    const r = dados.filter(([t, o, , d]) => !qs || semAcento(t + ' ' + o).includes(qs)).concat(
      qs ? dados.filter(([t, o, , d]) => !semAcento(t + ' ' + o).includes(qs) && semAcento(d).includes(qs)) : []);
    n = r.length;
    html = r.map(([t, o, num, d, refs]) => '<div class="ent"><h3>' + esc(t) + '</h3><div class="orig">' + esc(o) +
      (num ? ' · <button class="lnk" data-strong="' + esc(num) + '">Strong ' + esc(num) + '</button>' : '') + '</div><p>' + esc(d) + '</p>' +
      '<div class="refs">' + refs.split(/;\s*/).map(x => refHtml(x)).join('; ') + '</div></div>').join('');
    $('dMsg').textContent = q ? n + ' termo(s)' : n + ' termos. Explicações em português.';
  } else if (dTab === 'str') {
    let r = [];
    const num = q.toUpperCase().replace(/\s/g, '');
    if (/^[HG]\d+$/.test(num)) { if (dados[num]) r = [num]; }
    else if (qs.length >= 2) {
      const ql = q.toLowerCase();
      for (const [k, [lem, tr, def, kjv]] of Object.entries(dados)) {
        if (semAcento(tr).replace(/[ʼʻ'ᵉ]/g, '').includes(qs) || lem.includes(q) || (' ' + kjv + ' ' + def).toLowerCase().includes(ql)) r.push(k);
        if (r.length >= 60) break;
      }
    }
    n = r.length;
    html = r.map(k => { const [lem, tr, def, kjv, der] = dados[k]; return '<div class="ent"><h3><span class="num">' + esc(k) + '</span> <span class="heb" lang="' + (k[0] === 'H' ? 'he' : 'el') + '" dir="auto">' + esc(lem) + '</span></h3>' +
      '<div class="orig">' + esc(tr) + ' · ' + (k[0] === 'H' ? 'hebraico/aramaico' : 'grego') + '</div>' +
      (def ? '<p><b>Definição:</b> ' + marcarNums(def) + '</p>' : '') + (kjv ? '<p><b>Na KJV:</b> ' + esc(kjv) + '</p>' : '') +
      (der ? '<p class="refs"><b>Origem:</b> ' + marcarNums(der) + '</p>' : '') + '</div>'; }).join('');
    $('dMsg').textContent = !q ? 'Léxico de Strong (em inglês). Ex.: G26 (ágape), H2617 (chésed), love, grace, shalom.' : n ? n + (n >= 60 ? '+' : '') + ' resultado(s) · definições em inglês' : 'Nada encontrado.';
  } else {
    let r = [];
    if (qs.length >= 2) {
      const ql = qs;
      const a = dados.filter(([t]) => semAcento(t).startsWith(ql)), b = dados.filter(([t]) => !semAcento(t).startsWith(ql) && semAcento(t).includes(ql));
      r = a.concat(b);
      if (r.length < 10) r = r.concat(dados.filter(([t, ds]) => !semAcento(t).includes(ql) && ds.some(d => semAcento(d).includes(ql))).slice(0, 30));
      r = r.slice(0, 40);
    }
    n = r.length;
    html = r.map(([t, ds]) => '<div class="ent"><h3>' + esc(t) + '<span class="lingua">inglês</span></h3>' + ds.map(d => '<p>' + esc(d) + '</p>').join('') + '</div>').join('');
    $('dMsg').textContent = !q ? 'Dicionário Bíblico de Easton (1897), em inglês, com 3.961 verbetes. Digite um termo.' : n ? n + ' verbete(s)' : 'Nada encontrado.';
  }
  $('dRes').innerHTML = html;
}
$('dRes').addEventListener('click', e => {
  const b = e.target.closest('[data-strong]'); if (!b) return;
  dTab = 'str'; $('dBusca').value = b.dataset.strong; buscarDic(); window.scrollTo(0, 0);
});

/* ---------- backup ---------- */
$('bkCopiar').onclick = async () => {
  try { await navigator.clipboard.writeText(JSON.stringify({ app:'sermoes', v:1, sermoes })); $('bkMsg').textContent = 'Backup copiado. Cole e guarde em um lugar seguro.'; }
  catch (e) { $('bkMsg').textContent = 'Não consegui copiar neste aparelho.'; }
};
$('bkAbrir').onclick = () => { $('bkBox').classList.remove('hide'); $('bkTexto').focus(); };
$('bkFechar').onclick = () => { $('bkBox').classList.add('hide'); $('bkTexto').value = ''; };
let avisoBk = 0;
$('bkRestaurar').onclick = async () => {
  let dados;
  try { dados = JSON.parse($('bkTexto').value.trim()); } catch (e) { $('bkMsg').textContent = 'Esse texto não é um backup válido.'; return; }
  const lista = Array.isArray(dados) ? dados : dados && dados.sermoes;
  if (!Array.isArray(lista)) { $('bkMsg').textContent = 'Esse texto não é um backup válido.'; return; }
  if (Date.now() - avisoBk > 4000) { avisoBk = Date.now(); $('bkMsg').textContent = 'Isso junta ' + lista.length + ' sermões do backup aos seus (os de mesmo id são substituídos). Toque de novo em Restaurar.'; return; }
  $('bkRestaurar').disabled = true;
  try {
    for (const [k, x] of lista.filter(x => x && typeof x === 'object').entries()) {
      await salvarSermao(String(x.id || novoId()).slice(0, 60).replace(/[^\w-]/g, '_'), {
        ordem: +x.ordem || k + 1, titulo: String(x.titulo || ''), referencia: String(x.referencia || ''),
        serie: String(x.serie || ''), status: STATUS[x.status] ? x.status : 'rascunho', data: String(x.data || ''),
        minutos: +x.minutos || 0, pregador: String(x.pregador || ''), conteudo: String(x.conteudo || ''), atualizadoEm: String(x.atualizadoEm || new Date().toISOString()),
        tempos: limparTempos(x.tempos)
      });
    }
    $('bkBox').classList.add('hide'); $('bkTexto').value = ''; $('bkMsg').textContent = 'Backup restaurado.';
  } catch (e) { $('bkMsg').textContent = 'Não consegui restaurar tudo agora. Tente de novo.'; }
  $('bkRestaurar').disabled = false;
};

addEventListener('claude:export', e => e.detail.setRows('#lista', visiveis().map(s => ({
  'Título': s.titulo || '', 'Texto-base': s.referencia || '', 'Série': s.serie || '',
  'Situação': STATUS[s.status] || 'Rascunho', 'Data': fmtData(s.data), 'Minutos': s.minutos || '', 'Esboço': s.conteudo || ''
}))));

/* ---------- início ---------- */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tela: telaAtual, atual, editando, campos: telaAtual === 'vEdit' ? lerCampos() : null, bLivro, bCap }));
async function iniciar(d){
  $('pTopicos').classList.toggle('on', soTopicos);
  atualizar();
  try { LIVROS = await carregar('dados/livros.json'); montarAlias(); opcoesLivros(); }
  catch (e) { $('bkMsg').textContent = 'Não consegui carregar a lista de livros da Bíblia.'; }
  if (d && d.tela === 'vEdit' && d.campos) editar(d.editando || null, d.campos);
  else if (d && d.tela === 'vBiblia' && LIVROS.length) { bLivro = d.bLivro ?? bLivro; bCap = d.bCap ?? bCap; abrirBiblia('vLista', null); }
  else if (d && d.tela === 'vVer' && d.atual) atual = d.atual;
  conectar(d && d.tela === 'vVer' ? d.atual : null);
}
function telaEntrar(msg, comForm){
  logado = false; backend = null; carregado = false; sermoes = [];
  TELAS.forEach(v => $(v).classList.add('hide'));
  $('selBar').classList.add('hide'); $('etim').classList.add('hide');
  $('vEntrar').classList.remove('hide');
  $('fEntrar').classList.toggle('hide', !comForm);
  if (comForm) $('fNova').classList.add('hide');
  $('entrarMsg').textContent = msg;
}
function mostrarApp(nome){
  logado = true;
  $('vEntrar').classList.add('hide');
  if (TELAS.every(v => $(v).classList.contains('hide'))) tela('vLista');
  $('quem').textContent = nome ? 'Olá, ' + nome : '';
  $('btnSair').classList.toggle('hide', EM_CLAUDE);
  window.FaceID?.repintar();
}
function conectar(abrirDepois){ return EM_CLAUDE ? conectarClaude(abrirDepois) : conectarSupabase(abrirDepois); }

/* ---- dentro do Claude ---- */
async function conectarClaude(abrirDepois){
  let falhou = false;
  const timer = setTimeout(() => { if (!carregado) { falhou = true; telaEntrar('Não consegui falar com a sua conta. Verifique a internet e abra o app de novo.'); } }, 15000);
  let db = null, user = null, uid = null;
  try {
    db = await window.claude.use('db');
    user = db ? await window.claude.use('user') : null;
    uid = user ? await user.id() : null;
  } catch (e) {}
  if (falhou) return;
  if (!db || !uid) { clearTimeout(timer); telaEntrar('Para usar o app, entre com a sua conta do Claude. Cada pessoa vê e guarda só os próprios sermões.'); return; }
  let nome = '';
  try { const me = await user.me(); nome = (me && me.name) || ((await user.profiles([uid]))[uid] || {}).name || ''; } catch (e) {}
  mostrarApp(nome);
  const col = db.collection('data/users/' + uid);
  backend = { salvar: (id, d) => col.doc(id).set(d), apagar: id => col.doc(id).delete() };
  col.onSnapshot(snap => {
    if (!snap.docs.length && snap.metadata && snap.metadata.fromCache) return;
    clearTimeout(timer);
    if (falhou) { falhou = false; mostrarApp(nome); }
    const primeira = !carregado;
    sermoes = snap.docs.map(d => ({ ...d.data(), id: d.id })); ordenar();
    carregado = true;
    atualizar();
    if (primeira && abrirDepois && porId(abrirDepois)) abrir(abrirDepois);
  }, err => {
    clearTimeout(timer);
    telaEntrar('Não consegui abrir os sermões da sua conta. Tente abrir o app de novo.');
  });
}

/* ---- no GitHub Pages: Supabase ---- */
let sb = null, uidSb = null;
const CAMPOS_DB = ['ordem','titulo','referencia','serie','status','data','minutos','pregador','conteudo'];
const deLinha = l => ({ id: l.id, ...Object.fromEntries(CAMPOS_DB.map(k => [k, l[k]])), tempos: limparTempos(l.tempos), atualizadoEm: l.updated_at });
const paraLinha = (id, d) => ({ id, user_id: uidSb, ...Object.fromEntries(CAMPOS_DB.map(k => [k, k === 'ordem' || k === 'minutos' ? (+d[k] || 0) : String(d[k] ?? '')])), tempos: limparTempos(d.tempos) });
const chaveCache = () => 'sermoes.cache.' + uidSb;
const gravarCache = () => { try { localStorage.setItem(chaveCache(), JSON.stringify(sermoes)); } catch (e) {} };
const loginSlug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
function erroLogin(e){
  const m = String(e && e.message || e || '');
  if (/Invalid login credentials/i.test(m)) return 'Nome/e-mail ou senha incorretos.';
  if (/already registered|already exists/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".';
  if (/at least 6/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/valid email|invalid format/i.test(m)) return 'E-mail inválido.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (/fetch|network/i.test(m)) return 'Sem conexão com a internet.';
  return 'Algo deu errado: ' + m;
}
const carregarScript = src => new Promise((ok, falha) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = falha; document.head.appendChild(s); });
async function conectarSupabase(abrirDepois){
  const cfg = window.SERMOES_CONFIG || {};
  try { if (!window.supabase) await carregarScript('vendor/supabase-2.119.2.js'); }
  catch (e) { telaEntrar('Não consegui carregar o app. Verifique a internet e abra de novo.'); return; }
  if (!cfg.url || !window.supabase) { telaEntrar('O app ainda não está configurado (config.js).'); return; }
  sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cifras.auth' } });
  sb.auth.onAuthStateChange((ev, sessao) => { if (ev === 'SIGNED_OUT') telaEntrar('Você saiu. Entre de novo para ver seus sermões.', true); });
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { telaEntrar('Entre com a mesma conta do Cifras do Louvor. Cada pessoa vê e guarda só os próprios sermões.', true); return; }
  await entrarSupabase(session.user, abrirDepois);
}
/* senha provisória: pede a senha nova antes de abrir o app */
function pedirSenhaNova(u){
  return new Promise(pronto => {
    telaEntrar('Bem-vindo! Antes de começar, troque a senha provisória.', false);
    $('fNova').classList.remove('hide'); $('fNovaUser').value = u.email || '';
    $('fNova').onsubmit = async e => {
      e.preventDefault();
      const a = $('fNova1').value, b = $('fNova2').value;
      if (a.length < 6) { $('entrarMsg').textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
      if (a !== b) { $('entrarMsg').textContent = 'As duas senhas estão diferentes.'; return; }
      if (a === '123456') { $('entrarMsg').textContent = 'Escolha uma senha diferente da provisória.'; return; }
      $('fNovaBtn').disabled = true; $('entrarMsg').textContent = 'Salvando...';
      const { data, error } = await sb.auth.updateUser({ password: a, data: { trocar_senha: false } });
      $('fNovaBtn').disabled = false;
      if (error) { $('entrarMsg').textContent = /different from the old|same/i.test(error.message) ? 'Escolha uma senha diferente da atual.' : erroLogin(error); return; }
      $('fNova1').value = $('fNova2').value = ''; $('fNova').classList.add('hide');
      pronto(data.user || u);
    };
  });
}
async function entrarSupabase(u, abrirDepois){
  if (u.user_metadata && u.user_metadata.trocar_senha) u = await pedirSenhaNova(u);
  uidSb = u.id;
  let nome = (u.user_metadata && u.user_metadata.name) || '';
  backend = {
    async salvar(id, d){
      const { data, error } = await sb.from('sermons').upsert(paraLinha(id, d), { onConflict: 'user_id,id' }).select().single();
      if (error) throw error;
      const i = sermoes.findIndex(s => s.id === id), novo = deLinha(data);
      if (i >= 0) sermoes[i] = novo; else sermoes.push(novo);
      ordenar(); gravarCache(); atualizar();
    },
    async apagar(id){
      const { error } = await sb.from('sermons').delete().eq('id', id);
      if (error) throw error;
      sermoes = sermoes.filter(s => s.id !== id); gravarCache(); atualizar();
    }
  };
  /* mostra a última cópia guardada enquanto busca a versão do servidor */
  try { const c = JSON.parse(localStorage.getItem(chaveCache()) || 'null'); if (Array.isArray(c)) { sermoes = c; ordenar(); carregado = true; } } catch (e) {}
  mostrarApp(nome); atualizar();
  if (!nome) sb.from('profiles').select('name').eq('id', u.id).maybeSingle().then(({ data }) => { if (data && data.name) $('quem').textContent = 'Olá, ' + data.name; });
  await buscarServidor();
  if (abrirDepois && porId(abrirDepois)) abrir(abrirDepois);
}
async function buscarServidor(){
  if (!sb || !uidSb) return;
  const { data, error } = await sb.from('sermons').select('*').order('ordem');
  if (error) {
    aviso = carregado ? 'Sem internet: mostrando a última cópia salva. Para salvar alterações é preciso estar conectado.' : 'Não consegui buscar seus sermões. Verifique a internet.';
    carregado = true; atualizar(); return;
  }
  sermoes = data.map(deLinha); ordenar(); gravarCache();
  carregado = true; aviso = ''; atualizar();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && backend && !EM_CLAUDE && telaAtual !== 'vEdit') buscarServidor(); });
window.addEventListener('online', () => { if (backend && !EM_CLAUDE) buscarServidor(); });
let modoCadastro = false;
function ajustarForm(){
  $('fNomeBox').classList.toggle('hide', !modoCadastro);
  $('fQuemLbl').textContent = modoCadastro ? 'E-mail' : 'Nome ou e-mail';
  $('fEntrarBtn').textContent = modoCadastro ? 'Criar conta' : 'Entrar';
  $('fTrocar').textContent = modoCadastro ? 'Já tenho conta' : 'Criar conta nova';
  $('fSenha').autocomplete = modoCadastro ? 'new-password' : 'current-password';
}
$('fTrocar').onclick = () => { modoCadastro = !modoCadastro; ajustarForm(); };
$('fEntrar').addEventListener('submit', async e => {
  e.preventDefault();
  if (!sb) return;
  const quem = $('fQuem').value.trim(), senha = $('fSenha').value, nome = $('fNome').value.trim();
  if (!quem || !senha || (modoCadastro && !nome)) { $('entrarMsg').textContent = 'Preencha todos os campos.'; return; }
  $('fEntrarBtn').disabled = true; $('entrarMsg').textContent = modoCadastro ? 'Criando conta...' : 'Entrando...';
  try {
    let res;
    if (modoCadastro) res = await sb.auth.signUp({ email: quem, password: senha, options: { data: { name: nome } } });
    else res = await sb.auth.signInWithPassword({ email: quem.includes('@') ? quem : loginSlug(quem) + '@acesso.invalid', password: senha });
    if (res.error) throw res.error;
    if (!res.data.session) { $('entrarMsg').textContent = 'Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.'; modoCadastro = false; ajustarForm(); }
    else { $('fSenha').value = ''; await entrarSupabase(res.data.session.user, null); }
  } catch (err) { $('entrarMsg').textContent = erroLogin(err); }
  $('fEntrarBtn').disabled = false;
});
let avisoSair = 0;
$('btnSair').onclick = async () => {
  if (Date.now() - avisoSair > 4000) { avisoSair = Date.now(); $('btnSair').textContent = 'Sair? Toque de novo'; setTimeout(() => { $('btnSair').textContent = 'Sair'; }, 4000); return; }
  try { localStorage.removeItem(chaveCache()); } catch (e) {}
  try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
  $('btnSair').textContent = 'Sair';
  window.FaceID?.desligar();
  telaEntrar('Você saiu. Entre de novo para ver seus sermões.', true);
};
if (!EM_CLAUDE) window.FaceID?.iniciar({
  app: 'sermoes', titulo: 'Sermões e Pregações', frase: 'Prepare, organize e pregue a Palavra.', icone: 'icon.svg',
  sair: async () => { try { localStorage.removeItem(chaveCache()); } catch (e) {} await sb.auth.signOut({ scope: 'local' }); },
  logado: () => logado, ocupado: () => $('pulpito').classList.contains('on'),
});
if (hot?.ready) hot.ready(iniciar); else iniciar(hot?.data ?? {});
}
