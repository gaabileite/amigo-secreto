import {
  MINIMO, linhaVazia, errosPessoas, pessoasValidas, erroRegra, erroValor, erroData, errosGerais,
} from './regras.js';
import { t as traduzir, idiomaInicial, IDIOMAS, LOCALE, MOEDA } from './i18n.js';

const $ = (s, el = document) => el.querySelector(s);
const DRAFT_KEY = 'mimo:rascunho';
const IDIOMA_KEY = 'mimo:idioma';

// ---------- idioma ----------
function lerIdiomaSalvo() {
  try { return localStorage.getItem(IDIOMA_KEY); } catch { return null; }
}
let idioma = idiomaInicial(lerIdiomaSalvo(), navigator.languages || [navigator.language]);
const t = (chave, vars) => traduzir(idioma, chave, vars);

let uid = 0;
const novaPessoa = (nome = '', email = '') => ({ id: ++uid, nome, email });
const estadoInicial = () => ({
  nome: '',
  pessoas: [novaPessoa(), novaPessoa(), novaPessoa()],
  regras: [], // [{a: id, b: id}]
  local: '',
  data: '',
  hora: '',
  tipo: 'aproximado',
  valor: '',
});

const state = estadoInicial();
// campos que a pessoa já mexeu (as mensagens só aparecem depois disso ou de tentar sortear)
const tocados = new Set();
let tentouSortear = false;

// ---------- rascunho (só neste navegador) ----------
function carregarRascunho() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    Object.assign(state, JSON.parse(raw));
    if (!Array.isArray(state.pessoas) || !state.pessoas.length) state.pessoas = estadoInicial().pessoas;
    uid = Math.max(0, ...state.pessoas.map((p) => p.id || 0));
    state.pessoas.forEach((p) => { if (!p.id) p.id = ++uid; });
    if (!Array.isArray(state.regras)) state.regras = [];
  } catch { /* ignora */ }
}
function salvarRascunho() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch { /* ignora */ }
}
function limparRascunho() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignora */ }
}

// ---------- elementos ----------
const el = {
  form: $('#form'), nome: $('#nome'), pessoas: $('#pessoas'), tpl: $('#tpl-pessoa'),
  addPessoa: $('#add-pessoa'), contador: $('#contador'),
  regraA: $('#regra-a'), regraB: $('#regra-b'), addRegra: $('#add-regra'), regras: $('#regras'), regraMsg: $('#regra-msg'),
  local: $('#local'), data: $('#data'), dataMsg: $('#data-msg'), hora: $('#hora'),
  valor: $('#valor'), valorMsg: $('#valor-msg'),
  chips: [...document.querySelectorAll('.chip')],
  rTitulo: $('#r-titulo'), rN: $('#r-n'), meter: $('#meter'), rLista: $('#r-lista'),
  erros: $('#erros'), sortear: $('#sortear'),
  pronto: $('#pronto'), pMsg: $('#p-msg'), pFalhas: $('#p-falhas'), novo: $('#novo'),
};

const nomeDe = (id) => {
  const p = state.pessoas.find((x) => x.id === id);
  return p && p.nome.trim() ? p.nome.trim() : null;
};
const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- render ----------
function renderPessoas(focarUltima = false) {
  el.pessoas.innerHTML = '';
  state.pessoas.forEach((p, i) => {
    const li = el.tpl.content.firstElementChild.cloneNode(true);
    li.dataset.id = p.id;
    $('.pessoa-n', li).textContent = String(i + 1).padStart(2, '0');
    const n = $('[data-k="nome"]', li);
    const e = $('[data-k="email"]', li);
    n.value = p.nome;
    e.value = p.email;
    n.placeholder = t('galera.nome');
    e.placeholder = t('galera.email');
    n.setAttribute('aria-label', t('galera.nomeAria', { n: i + 1 }));
    e.setAttribute('aria-label', t('galera.emailAria', { n: i + 1 }));
    $('.rm', li).setAttribute('aria-label', t('galera.remover'));
    const mn = $('[data-msg="nome"]', li);
    const me = $('[data-msg="email"]', li);
    mn.id = `msg-nome-${p.id}`;
    me.id = `msg-email-${p.id}`;
    n.setAttribute('aria-describedby', mn.id);
    e.setAttribute('aria-describedby', me.id);
    $('.rm', li).disabled = state.pessoas.length <= MINIMO;
    el.pessoas.appendChild(li);
  });
  renderErrosPessoas();
  if (focarUltima) $('li:last-child [data-k="nome"]', el.pessoas)?.focus();
}

function renderErrosPessoas() {
  const erros = errosPessoas(state.pessoas, idioma);
  for (const li of el.pessoas.children) {
    const id = Number(li.dataset.id);
    const r = erros.get(id) || {};
    for (const k of ['nome', 'email']) {
      const visivel = tentouSortear || tocados.has(`${id}:${k}`);
      const msg = visivel ? r[k] || '' : '';
      $(`[data-msg="${k}"]`, li).textContent = msg;
      const input = $(`[data-k="${k}"]`, li);
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }
}

function renderCampoMsg(input, msgEl, msg) {
  msgEl.textContent = msg;
  if (msg) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function renderSelects() {
  const opts = state.pessoas
    .filter((p) => p.nome.trim())
    .map((p) => `<option value="${p.id}">${esc(p.nome.trim())}</option>`)
    .join('');
  const vazio = `<option value="">${esc(t('regras.escolhe'))}</option>`;
  const [va, vb] = [el.regraA.value, el.regraB.value];
  el.regraA.innerHTML = vazio + opts;
  el.regraB.innerHTML = vazio + opts;
  el.regraA.value = va; if (el.regraA.value !== va) el.regraA.value = '';
  el.regraB.value = vb; if (el.regraB.value !== vb) el.regraB.value = '';
}

function renderRegras() {
  // remove regras com pessoas que saíram ou ficaram sem nome
  state.regras = state.regras.filter((r) => nomeDe(r.a) && nomeDe(r.b));
  el.regras.innerHTML = state.regras
    .map((r, i) => `<li class="regra">${t('regras.item', { a: esc(nomeDe(r.a)), b: esc(nomeDe(r.b)) })}
      <button type="button" class="rm" data-regra="${i}" aria-label="${esc(t('regras.remover'))}">✕</button></li>`)
    .join('');
}

let ultimoN = -1;
function renderResumo() {
  const n = pessoasValidas(state.pessoas).length;
  el.rTitulo.textContent = state.nome.trim() || t('resumo.tituloPadrao');
  el.rN.textContent = n;
  if (n !== ultimoN && ultimoN !== -1) { el.rN.classList.remove('bump'); void el.rN.offsetWidth; el.rN.classList.add('bump'); }
  ultimoN = n;
  [...el.meter.children].forEach((i, k) => i.classList.toggle('on', k < n));
  el.contador.textContent = t('galera.contador', { n, falta: MINIMO - n });
  el.contador.classList.toggle('ok', n >= MINIMO);

  const linhas = [];
  if (state.regras.length) linhas.push([t('resumo.regras'), `${state.regras.length}`]);
  if (state.data && !erroData(state.data)) linhas.push([t('resumo.quando'), formatarData(state.data, state.hora)]);
  if (state.local.trim()) linhas.push([t('resumo.onde'), state.local.trim()]);
  if (state.valor !== '' && !erroValor(state.valor)) {
    linhas.push([t('resumo.mimo'), `${t(`resumo.pre.${state.tipo}`)} ${dinheiro(state.valor)}`]);
  }
  el.rLista.innerHTML = linhas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  if (tentouSortear) mostrarErros(errosDoFormulario());
}

function renderTudo() {
  el.nome.value = state.nome;
  el.local.value = state.local;
  el.data.value = state.data;
  el.hora.value = state.hora;
  el.valor.value = state.valor;
  el.chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.tipo === state.tipo)));
  renderPessoas();
  renderSelects();
  renderRegras();
  renderResumo();
}

// ---------- helpers ----------
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function dinheiro(v) {
  return Number(v).toLocaleString(LOCALE[idioma], { style: 'currency', currency: MOEDA[idioma], maximumFractionDigits: 2 }).toLowerCase();
}
function formatarData(data, hora) {
  const [y, m, d] = data.split('-').map(Number);
  if (!y) return '';
  const txt = new Date(y, m - 1, d).toLocaleDateString(LOCALE[idioma], { day: 'numeric', month: 'short' }).replace('.', '').toLowerCase();
  if (!hora) return txt;
  if (idioma === 'en') {
    const [hh, mm] = hora.split(':').map(Number);
    return `${txt}, ${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`;
  }
  return `${txt}, ${hora}`;
}
function mostrarErros(lista) {
  el.erros.innerHTML = lista.map((e) => `<li>${esc(e)}</li>`).join('');
}
function errosDoFormulario() {
  const erros = errosGerais(state.pessoas, idioma);
  if (erroValor(state.valor)) erros.push(t('erro.valorForm'));
  if (erroData(state.data, hojeISO())) erros.push(t('erro.dataForm'));
  return erros;
}

// ---------- eventos ----------
const bind = (input, chave, extra) => input.addEventListener('input', () => {
  state[chave] = input.value;
  extra?.();
  renderResumo();
  salvarRascunho();
});
bind(el.nome, 'nome');
bind(el.local, 'local');
bind(el.hora, 'hora');
const renderMsgData = () => renderCampoMsg(el.data, el.dataMsg, erroData(state.data, hojeISO(), idioma));
const renderMsgValor = () => renderCampoMsg(el.valor, el.valorMsg, erroValor(state.valor, idioma));
bind(el.data, 'data', renderMsgData);
bind(el.valor, 'valor', renderMsgValor);

el.chips.forEach((c) => c.addEventListener('click', () => {
  state.tipo = c.dataset.tipo;
  el.chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
  renderResumo(); salvarRascunho();
}));

el.pessoas.addEventListener('input', (ev) => {
  const li = ev.target.closest('.pessoa');
  const p = state.pessoas.find((x) => x.id === Number(li.dataset.id));
  p[ev.target.dataset.k] = ev.target.value;
  if (ev.target.dataset.k === 'nome') { renderSelects(); renderRegras(); }
  renderErrosPessoas(); renderResumo(); salvarRascunho();
});
el.pessoas.addEventListener('focusout', (ev) => {
  const k = ev.target.dataset.k;
  if (!k) return;
  const li = ev.target.closest('.pessoa');
  const id = Number(li.dataset.id);
  // só marca como tocado se tiver algo na linha, pra não brigar com linha vazia
  const p = state.pessoas.find((x) => x.id === id);
  if (p && !linhaVazia(p)) { tocados.add(`${id}:nome`); tocados.add(`${id}:email`); }
  renderErrosPessoas();
});
el.pessoas.addEventListener('keydown', (ev) => {
  // enter: nome -> email -> próxima pessoa (cria uma nova no fim)
  if (ev.key === 'Enter' && ev.target.dataset.k) {
    ev.preventDefault();
    const li = ev.target.closest('.pessoa');
    if (ev.target.dataset.k === 'nome') $('[data-k="email"]', li).focus();
    else if (li === el.pessoas.lastElementChild) el.addPessoa.click();
    else $('[data-k="nome"]', li.nextElementSibling).focus();
  }
});
el.pessoas.addEventListener('click', (ev) => {
  const btn = ev.target.closest('.rm');
  if (!btn || state.pessoas.length <= MINIMO) return;
  const id = Number(btn.closest('.pessoa').dataset.id);
  state.pessoas = state.pessoas.filter((p) => p.id !== id);
  renderPessoas(); renderSelects(); renderRegras(); renderResumo(); salvarRascunho();
});
el.addPessoa.addEventListener('click', () => {
  state.pessoas.push(novaPessoa());
  renderPessoas(true); renderResumo(); salvarRascunho();
});

el.addRegra.addEventListener('click', () => {
  const a = Number(el.regraA.value);
  const b = Number(el.regraB.value);
  const erro = erroRegra(a, b, state.regras, idioma);
  el.regraMsg.textContent = erro;
  if (erro) return;
  state.regras.push({ a, b });
  el.regraA.value = ''; el.regraB.value = '';
  renderRegras(); renderResumo(); salvarRascunho();
});
[el.regraA, el.regraB].forEach((s) => s.addEventListener('change', () => { el.regraMsg.textContent = ''; }));
el.regras.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-regra]');
  if (!btn) return;
  state.regras.splice(Number(btn.dataset.regra), 1);
  renderRegras(); renderResumo(); salvarRascunho();
});

el.form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  tentouSortear = true;
  renderErrosPessoas();
  renderMsgValor();
  renderMsgData();
  const erros = errosDoFormulario();
  mostrarErros(erros);
  if (erros.length) {
    el.pessoas.querySelector('[aria-invalid="true"]')?.focus();
    return;
  }

  const preenchidas = state.pessoas.filter((p) => !linhaVazia(p));
  const idx = new Map(preenchidas.map((p, i) => [p.id, i]));
  const payload = {
    nome: state.nome.trim(),
    participantes: preenchidas.map((p) => ({ nome: p.nome.trim(), email: p.email.trim() })),
    restricoes: state.regras.filter((r) => idx.has(r.a) && idx.has(r.b)).map((r) => [idx.get(r.a), idx.get(r.b)]),
    local: state.local.trim(),
    data: state.data ? (state.hora ? `${state.data}T${state.hora}` : state.data) : '',
    valor: state.valor !== '' ? { tipo: state.tipo, quantia: Number(state.valor) } : null,
    idioma,
  };

  el.sortear.classList.add('loading');
  el.sortear.textContent = t('resumo.sorteando');
  try {
    const res = await fetch('/api/sorteio', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) return mostrarErros(json.erros || [t('erro.servidor')]);
    mostrarPronto(json, payload);
  } catch {
    mostrarErros([t('erro.conexao')]);
  } finally {
    el.sortear.classList.remove('loading');
    el.sortear.textContent = t('resumo.sortear');
  }
});

function alternarTelas(pronto) {
  el.form.hidden = pronto;
  $('.hero').hidden = pronto;
  $('.steps').hidden = pronto;
  el.pronto.hidden = !pronto;
}

let ultimoResultado = null;
function renderPronto() {
  if (!ultimoResultado) return;
  const { json, payload } = ultimoResultado;
  const titulo = payload.nome ? `“${payload.nome}”` : t('pronto.tituloPadrao');
  el.pMsg.textContent = t('pronto.msg', { titulo, n: json.enviados });
  el.pFalhas.innerHTML = (json.falhas || []).length
    ? `<li>${esc(t('pronto.falhas', { lista: json.falhas.join(', ') }))}</li>`
    : '';
}
function mostrarPronto(json, payload) {
  limparRascunho();
  alternarTelas(true);
  ultimoResultado = { json, payload };
  renderPronto();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

el.novo.addEventListener('click', () => {
  Object.assign(state, estadoInicial());
  ultimoResultado = null;
  tocados.clear();
  tentouSortear = false;
  mostrarErros([]);
  [el.valorMsg, el.dataMsg, el.regraMsg].forEach((m) => { m.textContent = ''; });
  alternarTelas(false);
  renderTudo();
  el.form.scrollIntoView({ behavior: 'smooth' });
});

// ---------- revelação ao rolar ----------
const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const reveals = document.querySelectorAll('.reveal');
if (reduz || !('IntersectionObserver' in window)) {
  reveals.forEach((r) => r.classList.add('in'));
} else {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  reveals.forEach((r) => io.observe(r));
}

// ---------- troca de idioma ----------
function aplicarIdioma() {
  const html = document.documentElement;
  html.lang = idioma === 'pt' ? 'pt-BR' : 'en';
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach((n) => { n.innerHTML = t(n.dataset.i18nHtml); });
  document.querySelectorAll('[data-i18n-attr]').forEach((n) => {
    for (const par of n.dataset.i18nAttr.split(';')) {
      const [attr, chave] = par.split(':');
      n.setAttribute(attr, t(chave));
    }
  });
  document.querySelectorAll('.lang-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === idioma)));
  if (!el.sortear.classList.contains('loading')) el.sortear.textContent = t('resumo.sortear');

  // partes geradas pelo js
  renderPessoas();
  renderSelects();
  renderRegras();
  renderResumo();
  if (state.data) renderMsgData();
  if (state.valor !== '') renderMsgValor();
  if (el.regraMsg.textContent) el.regraMsg.textContent = '';
  if (!tentouSortear) mostrarErros([]);
  renderPronto();
  html.classList.add('i18n-ok');
}

document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => {
  if (!IDIOMAS.includes(b.dataset.lang) || b.dataset.lang === idioma) return;
  idioma = b.dataset.lang;
  try { localStorage.setItem(IDIOMA_KEY, idioma); } catch { /* ignora */ }
  aplicarIdioma();
}));

el.data.min = hojeISO();
carregarRascunho();
renderTudo();
aplicarIdioma();

