/* Sermões e Pregações — app.js
   Sermões privados por conta (db em data/users/<id>), com reserva neste aparelho.
   Bíblia ARC 1911 + KJV (domínio público) em dados/, dicionários em dados/. */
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
const YV = { NVI:129, NVT:1930 };
const linkYV = (r, ver) => 'https://www.bible.com/bible/' + YV[ver] + '/' + LIVROS[r.b][1] + '.' + r.c + (r.v1 ? '.' + r.v1 + (r.v2 && r.v2 !== r.v1 ? '-' + r.v2 : '') : '') + '.' + ver;
function refHtml(txt){
  const r = lerRef(txt);
  return r ? '<a class="ref" href="#" data-ref="' + esc(txt) + '">' + esc(txt) + '</a>' : esc(txt);
}

/* ---------- render do esboço ---------- */
let soTopicos = ls.get('soTopicos','0') === '1';
function render(txt){
  let html = '', secN = 0;
  for (const l0 of String(txt || '').replace(/\r/g,'').split('\n')){
    const l = l0.trim();
    if (!l) continue;
    let m;
    if ((m = l.match(/^\[(.+)\]$/))) { html += '<div class="sec" data-sec="' + (secN++) + '">' + esc(m[1]) + '</div>'; continue; }
    if ((m = l.match(/^>\s?(.*)$/))) {
      const p = m[1].match(/^(.*)\(([^()]+)\)\s*$/);
      html += '<div class="vs">' + (p && lerRef(p[2].replace(/\s+(ARC|KJV|NVI|NVT)$/i, '')) ? esc(p[1]) + '(' + refHtml(p[2].replace(/\s+(ARC|KJV|NVI|NVT)$/i, '')) + ')' : esc(m[1])) + '</div>';
      continue;
    }
    if (/^(\d+|[IVX]+)[.)]\s/.test(l)) { html += '<div class="pt">' + esc(l) + '</div>'; continue; }
    if (/^[a-z]\)\s/.test(l)) { html += '<div class="sub">' + esc(l) + '</div>'; continue; }
    if ((m = l.match(/^(?:->|→)\s?(.*)$/))) { html += '<div class="ap">' + esc(m[1]) + '</div>'; continue; }
    if ((m = l.match(/^!\s?(.*)$/))) { if (!soTopicos) html += '<div class="il">' + esc(m[1]) + '</div>'; continue; }
    if ((m = l.match(/^[-•*]\s(.*)$/))) { html += '<div class="li">' + esc(m[1]) + '</div>'; continue; }
    if (!soTopicos) html += '<p>' + esc(l) + '</p>';
  }
  return html;
}
const numSecoes = txt => (String(txt || '').match(/^\s*\[.+\]\s*$/gm) || []).length;

/* ---------- armazenamento ---------- */
const KEY = 'sermoes_v1';
let modo = 'carregando', col = null, sermoes = [], carregado = false, aviso = '';
const novoId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function lerLocal(){ try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function gravarLocal(){ try { localStorage.setItem(KEY, JSON.stringify(sermoes)); return true; } catch (e) { return false; } }
const ordenar = () => sermoes.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
const semPermissao = e => /perm|denied|forbidden|unauth|not.?allowed/i.test(String(e && (e.code || '') + ' ' + (e.message || '')));
function irParaLocal(motivo){
  modo = 'local'; col = null; aviso = motivo;
  const locais = lerLocal(), ids = new Set(locais.map(s => s.id));
  sermoes = [...locais, ...sermoes.filter(s => !ids.has(s.id))]; ordenar(); gravarLocal();
}
/* grava (ou apaga, se dados === null) um sermão */
async function salvarSermao(id, dados){
  if (modo === 'nuvem') {
    try { if (dados === null) await col.doc(id).delete(); else await col.doc(id).set(dados); return; }
    catch (e) {
      if (!semPermissao(e)) throw e;
      irParaLocal('Sua conta não pode salvar na nuvem nesta página, então os sermões ficam salvos neste aparelho.');
    }
  }
  const i = sermoes.findIndex(s => s.id === id);
  if (dados === null) { if (i >= 0) sermoes.splice(i, 1); }
  else if (i >= 0) sermoes[i] = { ...dados, id }; else sermoes.push({ ...dados, id });
  ordenar();
  if (!gravarLocal()) aviso = 'Este navegador não está deixando salvar. Copie o backup para não perder.';
  atualizar();
}
const semId = s => { const { id, ...r } = s; return r; };

function atualizar(){
  const n = sermoes.length, preg = sermoes.filter(s => s.status === 'pregado').length;
  const onde = modo === 'nuvem' ? 'salvos na sua conta, só você vê' : modo === 'local' ? 'salvos neste aparelho' : '';
  $('status').textContent = carregado ? n + (n === 1 ? ' sermão' : ' sermões') + (preg ? ' · ' + preg + ' pregado' + (preg === 1 ? '' : 's') : '') + (onde ? ' · ' + onde : '') : 'Carregando...';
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
  const ops = [['todos','Todos'],['rascunho','Rascunhos'],['pronto','Prontos'],['pregado','Pregados'], ...series.map(s => ['serie:' + s, s])];
  if (!ops.some(o => o[0] === filtro)) filtro = 'todos';
  $('filtros').innerHTML = ops.map(([v, t]) => '<button data-f="' + esc(v) + '" class="' + (v === filtro ? 'on' : '') + '">' + esc(t) + '</button>').join('');
}
$('filtros').onclick = e => { const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.f; ls.set('filtro', filtro); desenharLista(); };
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
  $('tInfo').textContent = n ? n + ' seções' + (s.minutos ? ' · cerca de ' + Math.round(s.minutos / n) + ' min por seção' : '') : '';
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
/* cronômetro: amarelo nos 5 min finais, vermelho ao passar da meta */
const decorrido = () => relAcum + (relOn ? Date.now() - relIni : 0);
const mmss = ms => { const t = Math.floor(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2,'0'); };
function tique(){
  const s = porId(atual), ms = decorrido(), meta = (s && s.minutos ? s.minutos : 0) * 60000;
  $('relogio').textContent = (relOn ? '⏸ ' : '▶ ') + mmss(ms) + (meta ? ' / ' + s.minutos + "'" : '');
  $('relogio').classList.toggle('amarelo', !!meta && ms >= meta - 300000 && ms < meta);
  $('relogio').classList.toggle('vermelho', !!meta && ms >= meta);
  $('pProg').firstElementChild.style.width = meta ? Math.min(100, ms / meta * 100) + '%' : '0';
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
let bLivro = +ls.get('bLivro', 42) || 0, bCap = +ls.get('bCap', 1) || 1, bVer = ls.get('bVer', 'arc'), bfs = +ls.get('bfs', 18) || 18;
let selecao = new Set(), destaque = null, buscaId = 0;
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
  $('bExt').innerHTML = 'Este capítulo em: <a href="' + linkYV(r, 'NVI') + '" target="_blank" rel="noopener">NVI</a><a href="' + linkYV(r, 'NVT') + '" target="_blank" rel="noopener">NVT</a>';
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
    let h = '<h3>' + esc(LIVROS[bLivro][0]) + ' ' + bCap + (bVer === 'kjv' ? ' <span class="lingua">KJV</span>' : bVer === 'lado' ? ' <span class="lingua">ARC · KJV</span>' : ' <span class="lingua">ARC 1911</span>') + '</h3>';
    for (let v = 1; v <= n; v++) {
      const a = pt[v - 1], k = en[v - 1];
      h += '<div class="vers' + (selecao.has(v) ? ' sel' : '') + '" data-v="' + v + '"><span><sup>' + v + '</sup>' +
        esc(bVer === 'kjv' ? k || '' : a || '') + '</span>' + (bVer === 'lado' ? '<span class="en">' + esc(k || '') + '</span>' : '') + '</div>';
    }
    $('bTexto').innerHTML = h;
    mostrarSelBar();
    if (destaque) { const el = $('bTexto').querySelector('[data-v="' + destaque + '"]'); destaque = null; if (el) el.scrollIntoView({ block:'center' }); }
    else window.scrollTo(0, 0);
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
document.querySelector('#vBiblia .seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; bVer = b.dataset.v; desenharCap(); };
$('bFMais').onclick = () => { bfs = Math.min(34, bfs + 2); ls.set('bfs', bfs); $('bTexto').style.setProperty('--bfs', bfs + 'px'); };
$('bFMenos').onclick = () => { bfs = Math.max(13, bfs - 2); ls.set('bfs', bfs); $('bTexto').style.setProperty('--bfs', bfs + 'px'); };
$('bVoltar').onclick = () => { selecao = new Set(); tela(origemBiblia === 'vBiblia' ? 'vLista' : origemBiblia); if (origemBiblia === 'vVer') desenharVer(); };
$('bTexto').onclick = e => {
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
$('selNvi').onclick = () => abrirExterno('NVI');
$('selNvt').onclick = () => abrirExterno('NVT');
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
  $('bMsg').textContent = res.length ? res.length + (res.length >= MAX ? '+ ' : ' ') + 'versículos com "' + q + '"' + (ver === 'arc' ? ' (Almeida)' : ' (King James)') : 'Nenhum versículo com "' + q + '".';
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
        minutos: +x.minutos || 0, pregador: String(x.pregador || ''), conteudo: String(x.conteudo || ''), atualizadoEm: String(x.atualizadoEm || new Date().toISOString())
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
async function conectar(abrirDepois){
  const usarLocal = motivo => { modo = 'local'; aviso = motivo; sermoes = lerLocal(); ordenar(); carregado = true; atualizar(); if (abrirDepois && porId(abrirDepois)) abrir(abrirDepois); };
  const timer = setTimeout(() => { if (!carregado) usarLocal('Não consegui falar com a sua conta agora, então mostrando os sermões salvos neste aparelho.'); }, 12000);
  let db = null, uid = null;
  try {
    db = await window.claude?.use?.('db');
    const user = db ? await window.claude.use('user') : null;
    uid = user ? await user.id() : null;
  } catch (e) {}
  if (carregado) return;
  if (!db || !uid) { clearTimeout(timer); usarLocal('Entre na sua conta para guardar os sermões nela. Por enquanto, eles ficam neste aparelho.'); return; }
  modo = 'nuvem';
  col = db.collection('data/users/' + uid);
  col.onSnapshot(snap => {
    if (modo !== 'nuvem') return;
    if (!snap.docs.length && snap.metadata && snap.metadata.fromCache) return;
    clearTimeout(timer);
    const primeira = !carregado;
    sermoes = snap.docs.map(d => ({ ...d.data(), id: d.id })); ordenar();
    carregado = true; aviso = '';
    atualizar();
    if (primeira && abrirDepois && porId(abrirDepois)) abrir(abrirDepois);
  }, err => {
    clearTimeout(timer);
    if (modo === 'nuvem') usarLocal('Não consegui abrir os sermões da sua conta, então eles ficam neste aparelho por enquanto.');
  });
}
if (hot?.ready) hot.ready(iniciar); else iniciar(hot?.data ?? {});
}
