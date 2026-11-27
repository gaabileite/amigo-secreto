import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { subirApp, quemTirou } from './helpers.js';

const pessoas = (n) =>
  Array.from({ length: n }, (_, i) => ({ nome: `Pessoa${i}`, email: `p${i}@x.com` }));

describe('POST /api/sorteio', () => {
  let srv;
  before(async () => { srv = await subirApp(); });
  after(() => srv.fechar());

  test('sorteio válido envia um email por pessoa', async () => {
    srv.transporte.enviados.length = 0;
    const res = await srv.post({ nome: 'Natal', participantes: pessoas(5) });
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(json, { ok: true, enviados: 5, falhas: [] });
    const env = srv.transporte.enviados;
    assert.equal(env.length, 5);
    assert.deepEqual(env.map((m) => m.to).sort(), pessoas(5).map((p) => p.email).sort());
  });

  test('cada pessoa tira alguém diferente e ninguém tira a si mesmo', async () => {
    srv.transporte.enviados.length = 0;
    await srv.post({ participantes: pessoas(8) });
    const env = srv.transporte.enviados;
    const tirados = env.map(quemTirou);
    assert.equal(new Set(tirados).size, 8);
    for (const m of env) {
      const dono = pessoas(8).find((p) => p.email === m.to).nome.toLowerCase();
      assert.notEqual(quemTirou(m), dono);
    }
  });

  test('resposta não vaza o resultado do sorteio', async () => {
    const res = await srv.post({ participantes: pessoas(4) });
    const txt = await res.text();
    for (const p of pessoas(4)) assert.ok(!txt.toLowerCase().includes(p.nome.toLowerCase()));
  });

  test('respeita as regrinhas em várias rodadas', async () => {
    const lista = pessoas(4); // 0 e 1 não se tiram; 2 e 3 não se tiram
    for (let k = 0; k < 30; k++) {
      srv.transporte.enviados.length = 0;
      const res = await srv.post({ participantes: lista, restricoes: [[0, 1], [2, 3]] });
      assert.equal(res.status, 200);
      const mapa = Object.fromEntries(srv.transporte.enviados.map((m) => [m.to, quemTirou(m)]));
      assert.notEqual(mapa['p0@x.com'], 'pessoa1');
      assert.notEqual(mapa['p1@x.com'], 'pessoa0');
      assert.notEqual(mapa['p2@x.com'], 'pessoa3');
      assert.notEqual(mapa['p3@x.com'], 'pessoa2');
    }
  });

  test('email leva nome do sorteio, local, data e valor', async () => {
    srv.transporte.enviados.length = 0;
    await srv.post({
      nome: 'Amigas da Facul', participantes: pessoas(3),
      local: 'Bar do Zé', data: '2026-12-20T18:00', valor: { tipo: 'minimo', quantia: 40 },
    });
    const m = srv.transporte.enviados[0];
    assert.equal(m.subject, 'Amigas da Facul · resultado do amigo secreto');
    assert.match(m.text, /onde: Bar do Zé/);
    assert.match(m.text, /quando: domingo, 20 de dezembro, às 18:00/);
    assert.match(m.text, /o mimo: a partir de R\$\s?40,00/);
    assert.match(m.from, /mimmo\./);
    assert.equal(m.attachments[0].cid, 'logo@mimo');
  });

  test('400 com menos de 3 pessoas', async () => {
    const res = await srv.post({ participantes: pessoas(2) });
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).erros, ['precisa de pelo menos 3 pessoas pro sorteio.']);
  });

  test('400 com email inválido, sem enviar nada', async () => {
    srv.transporte.enviados.length = 0;
    const lista = pessoas(3);
    lista[1].email = 'nao-eh-email';
    const res = await srv.post({ participantes: lista });
    assert.equal(res.status, 400);
    assert.ok((await res.json()).erros.includes('email inválido: Pessoa1.'));
    assert.equal(srv.transporte.enviados.length, 0);
  });

  test('400 com email repetido', async () => {
    const lista = pessoas(3);
    lista[2].email = lista[0].email;
    const res = await srv.post({ participantes: lista });
    assert.equal(res.status, 400);
    assert.ok((await res.json()).erros.includes('email repetido: p0@x.com.'));
  });

  test('400 junta vários erros de uma vez', async () => {
    const res = await srv.post({ participantes: [{ nome: '', email: 'a@x.com' }, { nome: 'B', email: '' }, { nome: 'C', email: 'c@' }] });
    const { erros } = await res.json();
    assert.equal(res.status, 400);
    assert.ok(erros.length >= 3);
  });

  test('422 quando as regrinhas deixam o sorteio impossível', async () => {
    srv.transporte.enviados.length = 0;
    const res = await srv.post({ participantes: pessoas(3), restricoes: [[0, 1]] });
    assert.equal(res.status, 422);
    assert.match((await res.json()).erros[0], /não dá pra sortear/);
    assert.equal(srv.transporte.enviados.length, 0);
  });

  test('400 com json malformado', async () => {
    const res = await srv.post('{"participantes": [');
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).erros, ['pedido inválido.']);
  });

  test('413 com corpo grande demais', async () => {
    const res = await srv.post({ participantes: pessoas(3), lixo: 'x'.repeat(200_000) });
    assert.equal(res.status, 413);
  });

  test('sem content-type json cai na validação', async () => {
    const res = await srv.post('nome=x', { 'Content-Type': 'application/x-www-form-urlencoded' });
    assert.equal(res.status, 400);
  });

  test('GET na api não existe', async () => {
    const res = await fetch(`${srv.url}/api/sorteio`);
    assert.equal(res.status, 404);
  });
});

describe('falhas de envio', () => {
  test('falha parcial: avisa quais emails não foram', async () => {
    const srv = await subirApp({ falharPara: ['p1@x.com'] });
    try {
      const res = await srv.post({ participantes: pessoas(4) });
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true, enviados: 3, falhas: ['p1@x.com'] });
    } finally { await srv.fechar(); }
  });

  test('falha total: 502', async () => {
    const srv = await subirApp({ falharPara: '*' });
    try {
      const res = await srv.post({ participantes: pessoas(3) });
      assert.equal(res.status, 502);
      assert.match((await res.json()).erros[0], /não conseguimos enviar/);
    } finally { await srv.fechar(); }
  });

  test('sem email configurado: 500', async () => {
    const srv = await subirApp({ transporte: null });
    try {
      const res = await srv.post({ participantes: pessoas(3) });
      assert.equal(res.status, 500);
      assert.match((await res.json()).erros[0], /não está configurado/);
    } finally { await srv.fechar(); }
  });
});

describe('arquivos do site', () => {
  let srv;
  before(async () => { srv = await subirApp(); });
  after(() => srv.fechar());

  test('serve a página inicial', async () => {
    const res = await fetch(srv.url);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /<title>mimmo\./);
    assert.ok(!html.includes('versão 2026'));
    assert.match(html, /<a class="autora" href="https:\/\/gabileite\.dev\/pt-br"/);
    assert.ok(!/github\.com/.test(html), 'ainda tem link do github');
  });

  test('a marca é mimmo. (e não sobrou a antiga)', async () => {
    const html = await (await fetch(srv.url)).text();
    assert.match(html, /<span class="logo-txt">mimmo</);
    assert.ok(!/\bmimo\.(?![a-z])/.test(html.replace(/mimo\.sorteio@gmail\.com/g, '')), 'sobrou "mimo." na página');
  });

  test('página usa a logo nova', async () => {
    const html = await (await fetch(srv.url)).text();
    assert.match(html, /<symbol id="presente"/);
    assert.match(html, /<use href="#presente"\/>/);
    assert.match(html, /rel="icon" href="\/img\/logo-icone\.svg"/);
  });

  for (const arq of ['app.js', 'app.css', 'regras.js', 'tokens.css', 'img/logo-icone.svg', 'img/og.png', 'img/apple-touch-icon.png']) {
    test(`serve ${arq}`, async () => {
      const res = await fetch(`${srv.url}/${arq}`);
      assert.equal(res.status, 200);
    });
  }
});

describe('api em inglês', () => {
  let srv;
  before(async () => { srv = await subirApp(); });
  after(() => srv.fechar());

  test('emails saem em inglês quando o sorteio é em inglês', async () => {
    srv.transporte.enviados.length = 0;
    const res = await srv.post({ idioma: 'en', nome: 'Office Party', participantes: pessoas(3), valor: { tipo: 'limite', quantia: 25 } });
    assert.equal(res.status, 200);
    for (const m of srv.transporte.enviados) {
      assert.equal(m.subject, 'Office Party · secret santa results');
      assert.match(m.text, /you got: Pessoa\d/);
      assert.match(m.text, /the gift: up to \$25\.00/);
    }
  });

  test('erros de validação em inglês', async () => {
    const res = await srv.post({ idioma: 'en', participantes: pessoas(2) });
    assert.deepEqual((await res.json()).erros, ['you need at least 3 people for the draw.']);
  });

  test('sorteio impossível em inglês', async () => {
    const res = await srv.post({ idioma: 'en', participantes: pessoas(3), restricoes: [[0, 1]] });
    assert.equal(res.status, 422);
    assert.match((await res.json()).erros[0], /no way to match everyone/);
  });

  test('json malformado usa o idioma do navegador', async () => {
    const en = await srv.post('{', { 'Content-Type': 'application/json', 'Accept-Language': 'en-US,en;q=0.9' });
    assert.deepEqual((await en.json()).erros, ['invalid request.']);
    const pt = await srv.post('{', { 'Content-Type': 'application/json', 'Accept-Language': 'pt-BR,pt;q=0.9' });
    assert.deepEqual((await pt.json()).erros, ['pedido inválido.']);
  });

  test('sem email configurado, em inglês', async () => {
    const s2 = await subirApp({ transporte: null });
    try {
      const res = await s2.post({ idioma: 'en', participantes: pessoas(3) });
      assert.match((await res.json()).erros[0], /isn’t set up/);
    } finally { await s2.fechar(); }
  });

  test('falha total, em inglês', async () => {
    const s2 = await subirApp({ falharPara: '*' });
    try {
      const res = await s2.post({ idioma: 'en', participantes: pessoas(3) });
      assert.equal(res.status, 502);
      assert.match((await res.json()).erros[0], /couldn’t send the emails/);
    } finally { await s2.fechar(); }
  });
});

describe('idiomaDoCabecalho', async () => {
  const { idiomaDoCabecalho } = await import('../lib/app.js');
  const req = (v) => ({ headers: v === undefined ? {} : { 'accept-language': v } });
  test('casos', () => {
    assert.equal(idiomaDoCabecalho(req(undefined)), 'pt');
    assert.equal(idiomaDoCabecalho(req('*')), 'pt');
    assert.equal(idiomaDoCabecalho(req('pt-BR,pt;q=0.9,en;q=0.8')), 'pt');
    assert.equal(idiomaDoCabecalho(req('en-US,en;q=0.9')), 'en');
    assert.equal(idiomaDoCabecalho(req('es-ES')), 'en');
  });
});

describe('nome do sorteio e quem organizou na api', () => {
  let srv;
  before(async () => { srv = await subirApp(); });
  after(() => srv.fechar());

  test('sem nome do sorteio: 400 e nada é enviado', async () => {
    srv.transporte.enviados.length = 0;
    const res = await srv.post({ nome: '  ', participantes: pessoas(3) });
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).erros, ['falta dar um nome pro amigo secreto.']);
    assert.equal(srv.transporte.enviados.length, 0);
  });

  test('quem organizou vai em todos os emails', async () => {
    srv.transporte.enviados.length = 0;
    await srv.post({ nome: 'Natal', organizador: 'Gabi', participantes: pessoas(3) });
    assert.equal(srv.transporte.enviados.length, 3);
    for (const m of srv.transporte.enviados) assert.match(m.text, /organizado por Gabi/);
  });
});
