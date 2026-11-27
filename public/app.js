(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const DRAFT_KEY = 'mimo:rascunho';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  let uid = 0;
  const novaPessoa = (nome = '', email = '') => ({ id: ++uid, nome, email });

  const state = {
    nome: '',
    pessoas: [novaPessoa(), novaPessoa(), novaPessoa()],
    regras: [], // [{a: id, b: id}]
    local: '',
    data: '',
    hora: '',
    tipo: 'aproximado',
    valor: '',
  };

  // ---------- rascunho (só neste navegador) ----------
  function carregarRascunho() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      Object.assign(state, d);
      if (!Array.isArray(state.pessoas) || !state.pessoas.length) state.pessoas = [novaPessoa(), novaPessoa(), novaPessoa()];
      uid = Math.max(0, ...state.pessoas.map((p) => p.id || 0));
      state.pessoas.forEach((p) => { if (!p.id) p.id = ++uid; });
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
    regraA: $('#regra-a'), regraB: $('#regra-b'), addRegra: $('#add-regra'), regras: $('#regras'),
    local: $('#local'), data: $('#data'), hora: $('#hora'), valor: $('#valor'),
    chips: [...document.querySelectorAll('.chip')],
    rTitulo: $('#r-titulo'), rN: $('#r-n'), meter: $('#meter'), rLista: $('#r-lista'),
    erros: $('#erros'), sortear: $('#sortear'),
    pronto: $('#pronto'), pMsg: $('#p-msg'), pFalhas: $('#p-falhas'), novo: $('#novo'),
  };

  const nomeDe = (id) => {
    const p = state.pessoas.find((x) => x.id === id);
    return p && p.nome.trim() ? p.nome.trim() : null;
  };
  const pessoasValidas = () => state.pessoas.filter((p) => p.nome.trim() && EMAIL_RE.test(p.email.trim()));
  const pessoasPreenchidas = () => state.pessoas.filter((p) => p.nome.trim() || p.email.trim());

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
      n.setAttribute('aria-label', `nome da pessoa ${i + 1}`);
      e.setAttribute('aria-label', `email da pessoa ${i + 1}`);
      $('.rm', li).disabled = state.pessoas.length <= 3;
      el.pessoas.appendChild(li);
    });
    if (focarUltima) $('li:last-child [data-k="nome"]', el.pessoas)?.focus();
  }

  function renderSelects() {
    const opts = state.pessoas
      .filter((p) => p.nome.trim())
      .map((p) => `<option value="${p.id}">${esc(p.nome.trim())}</option>`)
      .join('');
    const vazio = '<option value="">escolhe alguém</option>';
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
      .map((r, i) => `<li class="regra"><b>${esc(nomeDe(r.a))}</b> não tira <b>${esc(nomeDe(r.b))}</b> (e vice-versa)
        <button type="button" class="rm" data-regra="${i}" aria-label="remover regra">✕</button></li>`)
      .join('');
  }

  let ultimoN = -1;
  function renderResumo() {
    const n = pessoasValidas().length;
    el.rTitulo.textContent = state.nome.trim() || 'seu amigo secreto';
    el.rN.textContent = n;
    if (n !== ultimoN && ultimoN !== -1) { el.rN.classList.remove('bump'); void el.rN.offsetWidth; el.rN.classList.add('bump'); }
    ultimoN = n;
    [...el.meter.children].forEach((i, k) => i.classList.toggle('on', k < n));
    el.contador.textContent = `${n} ${n === 1 ? 'pessoa' : 'pessoas'}${n < 3 ? ` · faltam ${3 - n}` : ' ✓'}`;
    el.contador.classList.toggle('ok', n >= 3);

    const linhas = [];
    if (state.regras.length) linhas.push(['regrinhas', `${state.regras.length}`]);
    if (state.data) linhas.push(['quando', formatarData(state.data, state.hora)]);
    if (state.local.trim()) linhas.push(['onde', state.local.trim()]);
    if (Number(state.valor) > 0) {
      const pre = { limite: 'até', minimo: 'a partir de', aproximado: '~' }[state.tipo];
      linhas.push(['o mimo', `${pre} ${brl(state.valor)}`]);
    }
    el.rLista.innerHTML = linhas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    el.sortear.disabled = n < 3;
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
  function brl(v) {
    return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).toLowerCase();
  }
  function formatarData(data, hora) {
    const [y, m, d] = data.split('-').map(Number);
    if (!y) return '';
    const txt = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
    return hora ? `${txt}, ${hora}` : txt;
  }
  function mostrarErros(lista) {
    el.erros.innerHTML = lista.map((e) => `<li>${esc(e)}</li>`).join('');
  }

  // ---------- eventos ----------
  el.nome.addEventListener('input', () => { state.nome = el.nome.value; renderResumo(); salvarRascunho(); });
  el.local.addEventListener('input', () => { state.local = el.local.value; renderResumo(); salvarRascunho(); });
  el.data.addEventListener('input', () => { state.data = el.data.value; renderResumo(); salvarRascunho(); });
  el.hora.addEventListener('input', () => { state.hora = el.hora.value; renderResumo(); salvarRascunho(); });
  el.valor.addEventListener('input', () => { state.valor = el.valor.value; renderResumo(); salvarRascunho(); });

  el.chips.forEach((c) => c.addEventListener('click', () => {
    state.tipo = c.dataset.tipo;
    el.chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    renderResumo(); salvarRascunho();
  }));

  el.pessoas.addEventListener('input', (ev) => {
    const li = ev.target.closest('.pessoa');
    const p = state.pessoas.find((x) => x.id === Number(li.dataset.id));
    p[ev.target.dataset.k] = ev.target.value;
    ev.target.removeAttribute('aria-invalid');
    if (ev.target.dataset.k === 'nome') { renderSelects(); renderRegras(); }
    renderResumo(); salvarRascunho();
  });
  el.pessoas.addEventListener('focusout', (ev) => {
    if (ev.target.dataset.k === 'email' && ev.target.value.trim()) {
      ev.target.setAttribute('aria-invalid', String(!EMAIL_RE.test(ev.target.value.trim())));
    }
  });
  el.pessoas.addEventListener('keydown', (ev) => {
    // enter no email da última pessoa já cria a próxima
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
    if (!btn || state.pessoas.length <= 3) return;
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
    if (!a || !b) return mostrarErros(['escolhe as duas pessoas da regrinha.']);
    if (a === b) return mostrarErros(['a regrinha precisa de duas pessoas diferentes.']);
    if (state.regras.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))) {
      return mostrarErros(['essa regrinha já existe.']);
    }
    state.regras.push({ a, b });
    el.regraA.value = ''; el.regraB.value = '';
    mostrarErros([]);
    renderRegras(); renderResumo(); salvarRascunho();
  });
  el.regras.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-regra]');
    if (!btn) return;
    state.regras.splice(Number(btn.dataset.regra), 1);
    renderRegras(); renderResumo(); salvarRascunho();
  });

  el.form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erros = [];
    const preenchidas = pessoasPreenchidas();
    preenchidas.forEach((p, i) => {
      if (!p.nome.trim()) erros.push(`falta o nome de quem tem o email ${p.email.trim()}.`);
      if (!EMAIL_RE.test(p.email.trim())) erros.push(`o email de ${p.nome.trim() || `pessoa ${i + 1}`} parece inválido.`);
    });
    if (preenchidas.length < 3) erros.push('precisa de pelo menos 3 pessoas pro sorteio.');
    const emails = preenchidas.map((p) => p.email.trim().toLowerCase());
    if (new Set(emails).size !== emails.length) erros.push('tem email repetido na lista.');
    if (erros.length) return mostrarErros(erros);

    const idx = new Map(preenchidas.map((p, i) => [p.id, i]));
    const payload = {
      nome: state.nome.trim(),
      participantes: preenchidas.map((p) => ({ nome: p.nome.trim(), email: p.email.trim() })),
      restricoes: state.regras.filter((r) => idx.has(r.a) && idx.has(r.b)).map((r) => [idx.get(r.a), idx.get(r.b)]),
      local: state.local.trim(),
      data: state.data ? (state.hora ? `${state.data}T${state.hora}` : state.data) : '',
      valor: Number(state.valor) > 0 ? { tipo: state.tipo, quantia: Number(state.valor) } : null,
    };

    mostrarErros([]);
    el.sortear.classList.add('loading');
    el.sortear.textContent = 'sorteando';
    try {
      const res = await fetch('/api/sorteio', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) return mostrarErros(json.erros || ['algo deu errado. tenta de novo?']);
      mostrarPronto(json, payload);
    } catch {
      mostrarErros(['sem conexão com o servidor. tenta de novo?']);
    } finally {
      el.sortear.classList.remove('loading');
      el.sortear.textContent = 'realizar sorteio';
    }
  });

  function mostrarPronto(json, payload) {
    limparRascunho();
    el.form.hidden = true;
    document.querySelector('.hero').hidden = true;
    document.querySelector('.steps').hidden = true;
    el.pronto.hidden = false;
    const titulo = payload.nome ? `“${payload.nome}”` : 'o sorteio';
    el.pMsg.textContent = `${titulo} rolou e ${json.enviados} ${json.enviados === 1 ? 'pessoa recebeu' : 'pessoas receberam'} o email com quem tirou. agora é só esperar o dia da troca.`;
    el.pFalhas.innerHTML = (json.falhas || []).length
      ? `<li>não conseguimos enviar para: ${esc(json.falhas.join(', '))}. confere esses emails.</li>`
      : '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  el.novo.addEventListener('click', () => {
    Object.assign(state, { nome: '', pessoas: [novaPessoa(), novaPessoa(), novaPessoa()], regras: [], local: '', data: '', hora: '', tipo: 'aproximado', valor: '' });
    el.pronto.hidden = true;
    el.form.hidden = false;
    document.querySelector('.hero').hidden = false;
    document.querySelector('.steps').hidden = false;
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

  carregarRascunho();
  renderTudo();
})();
