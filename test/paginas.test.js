import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gerarPagina, gerarTodas, PAGINAS } from '../scripts/gerar-paginas.js';
import { TEXTOS } from '../public/i18n.js';
import { ATALHOS } from '../lib/app.js';
import { subirApp } from './helpers.js';

const ler = (arq) => readFileSync(new URL(`../${arq}`, import.meta.url), 'utf8');

describe('geração das páginas', () => {
  test('as páginas em public/ estão em dia com o modelo (rode npm run paginas)', () => {
    for (const { arquivo, html } of gerarTodas()) {
      assert.equal(ler(arquivo), html, `${arquivo} está desatualizado: rode npm run paginas`);
    }
  });

  test('não sobra nenhum {{marcador}} nem atributo de tradução antigo', () => {
    for (const { arquivo } of Object.values(PAGINAS)) {
      const html = ler(arquivo);
      assert.ok(!/\{\{|\}\}/.test(html), arquivo);
      assert.ok(!/data-i18n/.test(html), arquivo);
    }
  });

  test('cada página tem idioma, endereço e prévia de link certos', () => {
    const pt = ler('public/pt-br.html');
    const en = ler('public/en-us.html');
    assert.match(pt, /<html lang="pt-BR">/);
    assert.match(en, /<html lang="en-US">/);
    assert.match(pt, /<link rel="canonical" href="\/pt-br">/);
    assert.match(en, /<link rel="canonical" href="\/en-us">/);
    assert.match(pt, /og:locale" content="pt_BR"/);
    assert.match(en, /og:locale" content="en_US"/);
    assert.match(pt, /og:image" content="\/img\/og\.png"/);
    assert.match(en, /og:image" content="\/img\/og-en\.png"/);
    assert.ok(existsSync(new URL('../public/img/og-en.png', import.meta.url)));
    for (const html of [pt, en]) {
      assert.match(html, /hreflang="pt-BR" href="\/pt-br"/);
      assert.match(html, /hreflang="en-US" href="\/en-us"/);
      assert.match(html, /hreflang="x-default" href="\/pt-br"/);
    }
  });

  test('textos vêm prontos no html, no idioma da página', () => {
    const pt = ler('public/pt-br.html');
    const en = ler('public/en-us.html');
    assert.match(pt, /<title>mimmo\. - amigo secreto<\/title>/);
    assert.match(en, /<title>mimmo\. - secret santa<\/title>/);
    assert.match(pt, />realizar sorteio</);
    assert.match(en, />draw names</);
    assert.match(pt, />0 pessoas · faltam 3</);
    assert.match(en, />0 people · 3 to go</);
    assert.ok(!/realizar sorteio|regrinhas|pessoas na roda/.test(en), 'português na página em inglês');
    assert.ok(!/draw names|ground rules|people in</.test(pt), 'inglês na página em português');
  });

  test('deixa claro que é amigo secreto / secret santa', () => {
    const pt = ler('public/pt-br.html');
    const en = ler('public/en-us.html');
    assert.match(pt, /class="hero-tag">.*sorteio de amigo secreto online<\/p>/);
    assert.match(en, /class="hero-tag">.*online secret santa generator<\/p>/);
    const conta = (html, re) => (html.replace(/<head>[\s\S]*<\/head>/, '').match(re) || []).length;
    assert.ok(conta(pt, /amigo secreto/g) >= 4, 'amigo secreto aparece pouco na página em português');
    assert.ok(conta(en, /secret santa/g) >= 4, 'secret santa aparece pouco na página em inglês');
    assert.match(pt, /<meta name="description" content="[^"]*amigo secreto/);
    assert.match(en, /<meta name="description" content="[^"]*secret santa/);
  });

  test('nome do sorteio marcado como obrigatório e campo "seu nome" opcional', () => {
    const pt = ler('public/pt-br.html');
    const en = ler('public/en-us.html');
    assert.match(pt, /id="nome"[^>]* required aria-required="true"/);
    assert.match(pt, />obrigatório</);
    assert.match(en, />required</);
    assert.match(pt, /seu nome <em>· opcional<\/em>/);
    assert.match(en, /your name <em>· optional<\/em>/);
    assert.match(pt, /<input id="organizador"/);
  });

  test('tela final tem o aviso de spam', () => {
    assert.match(ler('public/pt-br.html'), /class="aviso-spam"[\s\S]*olhem o spam![\s\S]*não é spam/);
    assert.match(ler('public/en-us.html'), /class="aviso-spam"[\s\S]*check spam![\s\S]*not spam/);
  });

  test('nome da aba sem a parte do cadastro', () => {
    for (const html of [ler('public/pt-br.html'), ler('public/en-us.html')]) {
      const titulo = html.match(/<title>([^<]*)<\/title>/)[1];
      assert.ok(!/cadastro|sign-up/.test(titulo), titulo);
    }
  });

  test('textos com marcação viram html; o resto é escapado', () => {
    const pt = ler('public/pt-br.html');
    assert.match(pt, /<b>mimo\.sorteio@gmail\.com<\/b>/);
    assert.match(pt, /<span class="accent">sorteado\.<\/span>/);
    assert.match(ler('public/en-us.html'), /let’s go ↓/);
  });

  test('botão do gabileite.dev leva pra versão no mesmo idioma', () => {
    assert.match(ler('public/pt-br.html'), /<a class="autora" href="https:\/\/gabileite\.dev\/pt-br"/);
    assert.match(ler('public/en-us.html'), /<a class="autora" href="https:\/\/gabileite\.dev\/en-us"/);
  });

  test('botão de idioma: links, com a página atual marcada', () => {
    const pt = ler('public/pt-br.html');
    const en = ler('public/en-us.html');
    assert.match(pt, /href="\/pt-br"[^>]*aria-current="page">pt</);
    assert.match(pt, /href="\/en-us"[^>]*title="english">en</);
    assert.match(en, /href="\/en-us"[^>]*aria-current="page">en</);
    assert.equal((pt.match(/aria-current="page"/g) || []).length, 1);
    assert.equal((en.match(/aria-current="page"/g) || []).length, 1);
  });

  test('arquivos usam caminhos absolutos (funcionam em qualquer endereço)', () => {
    for (const { arquivo } of Object.values(PAGINAS)) {
      const html = ler(arquivo);
      for (const m of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
        const url = m[1];
        assert.ok(url.startsWith('/') || url.startsWith('https://'), `${arquivo}: caminho relativo ${url}`);
      }
    }
  });

  test('modelo com chave inexistente dá erro claro', () => {
    assert.throws(() => gerarPagina('pt', '<p>{{nao.existe}}</p>'), /chave "nao.existe" não existe em pt/);
  });

  test('escapa textos e não escapa {{{html}}}', () => {
    assert.equal(gerarPagina('pt', '{{{resumo.nota}}}'), TEXTOS.pt['resumo.nota']);
    assert.match(gerarPagina('pt', '{{resumo.nota}}'), /&lt;b&gt;/);
  });

  test('logo com fita e laço claros no tema escuro (site e ícone da aba)', () => {
    const css = ler('public/app.css');
    assert.match(css, /@media \(prefers-color-scheme: dark\)[\s\S]*?--logo-fita: #f2f2f0;/);
    assert.match(css, /--logo-laco: var\(--ink\)/);
    const icone = ler('public/img/logo-icone.svg');
    assert.match(icone, /@media \(prefers-color-scheme: dark\) \{ \.d \{ stroke: #f2f2f0; \} \}/);
    assert.equal((icone.match(/class="d"/g) || []).length, 2);
  });

    test('não existe mais index.html solto', () => {
    assert.ok(!existsSync(new URL('../public/index.html', import.meta.url)));
  });
});

describe('rotas', () => {
  let srv;
  before(async () => { srv = await subirApp(); });
  after(() => srv.fechar());

  const semSeguir = (caminho) => fetch(srv.url + caminho, { redirect: 'manual' });

  test('/pt-br e /en-us servem as páginas', async () => {
    const pt = await semSeguir('/pt-br');
    const en = await semSeguir('/en-us');
    assert.equal(pt.status, 200);
    assert.equal(en.status, 200);
    assert.match(await pt.text(), /<html lang="pt-BR">/);
    assert.match(await en.text(), /<html lang="en-US">/);
  });

  test('a raiz leva pro português', async () => {
    const res = await semSeguir('/');
    assert.equal(res.status, 307);
    assert.equal(res.headers.get('location'), '/pt-br');
  });

  for (const [de, para] of Object.entries(ATALHOS)) {
    test(`atalho ${de} → ${para}`, async () => {
      const res = await semSeguir(de);
      assert.equal(res.headers.get('location'), para);
    });
  }

  for (const [de, para] of [['/pt-br/', '/pt-br'], ['/PT-BR', '/pt-br'], ['/en-US', '/en-us'], ['/en-us.html', '/en-us']]) {
    test(`variação ${de} → ${para}`, async () => {
      const res = await semSeguir(de);
      assert.equal(res.status, 308);
      assert.equal(res.headers.get('location'), para);
    });
  }

  test('/index.html também vai pro português', async () => {
    assert.equal((await semSeguir('/index.html')).headers.get('location'), '/pt-br');
  });

  test('redirecionamento mantém a query string', async () => {
    const res = await semSeguir('/en?ref=insta');
    assert.equal(res.headers.get('location'), '/en-us?ref=insta');
  });

  test('vercel.json tem os mesmos atalhos que o servidor local', () => {
    const cfg = JSON.parse(ler('vercel.json'));
    const naVercel = Object.fromEntries(cfg.redirects.map((r) => [r.source, r.destination]));
    for (const [de, para] of Object.entries(ATALHOS)) {
      assert.equal(naVercel[de], para, `faltou ${de} no vercel.json`);
    }
  });

  test('endereço que não existe dá 404', async () => {
    const res = await semSeguir('/fr-fr');
    assert.equal(res.status, 404);
  });
});
