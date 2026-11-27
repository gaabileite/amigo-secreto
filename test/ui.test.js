// testes de interface no navegador. precisam do playwright:
//   npm i -D playwright && npx playwright install chromium
// sem ele, são pulados.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { subirApp } from './helpers.js';

let chromium = null;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch { /* sem playwright */ }

describe('interface', { skip: !chromium && 'playwright não instalado' }, () => {
  let srv;
  let browser;
  before(async () => {
    srv = await subirApp();
    browser = await chromium.launch();
  });
  after(async () => {
    await browser?.close();
    await srv?.fechar();
  });

  async function abrir(locale = 'pt-BR', caminho = '/') {
    const page = await browser.newPage({ reducedMotion: 'reduce', locale });
    const erros = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto(srv.url + caminho);
    page.errosJs = erros;
    return page;
  }
  const abrirEmIngles = () => abrir('en-US', '/en-us');
  const nome = (page, i) => page.locator('.pessoa').nth(i).locator('[data-k="nome"]');
  const email = (page, i) => page.locator('.pessoa').nth(i).locator('[data-k="email"]');
  const msg = (page, i, k) => page.locator('.pessoa').nth(i).locator(`[data-msg="${k}"]`);

  async function preencher(page, lista) {
    for (let i = 0; i < lista.length; i++) {
      if (i >= (await page.locator('.pessoa').count())) await page.click('#add-pessoa');
      await nome(page, i).fill(lista[i][0]);
      await email(page, i).fill(lista[i][1]);
    }
  }

  test('carrega sem erros, sem ícone do github e com botão pro gabileite.dev', async () => {
    const page = await abrir();
    assert.equal(await page.locator('.pessoa').count(), 3);
    assert.ok(!(await page.content()).includes('versão 2026'));
    assert.equal(await page.locator('a[href*="github.com"]').count(), 0);
    const btn = page.locator('a.autora');
    assert.ok(await btn.isVisible());
    assert.equal(await btn.getAttribute('href'), 'https://gabileite.dev/pt-br');
    assert.equal(await btn.getAttribute('target'), '_blank');
    assert.match(await btn.textContent(), /gabileite\.dev/);
    assert.deepEqual(page.errosJs, []);
    await page.close();
  });

  test('mostra "email inválido" ao sair do campo', async () => {
    const page = await abrir();
    await nome(page, 0).fill('Ana');
    await email(page, 0).fill('ana@');
    await nome(page, 1).focus();
    assert.equal(await msg(page, 0, 'email').textContent(), 'email inválido');
    assert.equal(await email(page, 0).getAttribute('aria-invalid'), 'true');
    // corrigindo, a mensagem some
    await email(page, 0).fill('ana@x.com');
    assert.equal(await msg(page, 0, 'email').textContent(), '');
    assert.equal(await email(page, 0).getAttribute('aria-invalid'), null);
    await page.close();
  });

  test('mostra "falta o nome" e "falta o email"', async () => {
    const page = await abrir();
    await email(page, 0).fill('ana@x.com');
    await nome(page, 1).fill('Bia');
    await nome(page, 2).focus();
    assert.equal(await msg(page, 0, 'nome').textContent(), 'falta o nome');
    assert.equal(await msg(page, 1, 'email').textContent(), 'falta o email');
    await page.close();
  });

  test('mostra "email repetido" nas duas linhas', async () => {
    const page = await abrir();
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'A@x.com'], ['Caio', 'c@x.com']]);
    await page.click('#sortear');
    assert.equal(await msg(page, 0, 'email').textContent(), 'email repetido');
    assert.equal(await msg(page, 1, 'email').textContent(), 'email repetido');
    assert.equal(await msg(page, 2, 'email').textContent(), '');
    await page.close();
  });

  test('linha vazia não mostra erro antes de mexer', async () => {
    const page = await abrir();
    await nome(page, 0).focus();
    await nome(page, 1).focus();
    assert.equal(await msg(page, 0, 'nome').textContent(), '');
    assert.equal(await msg(page, 0, 'email').textContent(), '');
    await page.close();
  });

  test('sortear sem ninguém mostra quantas pessoas faltam', async () => {
    const page = await abrir();
    await page.click('#sortear');
    assert.match(await page.locator('#erros').textContent(), /faltam 3 pessoas pra completar o mínimo de 3/);
    await nome(page, 0).fill('Ana');
    await email(page, 0).fill('a@x.com');
    assert.match(await page.locator('#erros').textContent(), /faltam 2 pessoas/);
    assert.equal(srv.transporte.enviados.length, 0);
    await page.close();
  });

  test('regrinha com a mesma pessoa mostra mensagem', async () => {
    const page = await abrir();
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.click('#add-regra');
    assert.equal(await page.locator('#regra-msg').textContent(), 'escolhe as duas pessoas');
    await page.selectOption('#regra-a', { label: 'Ana' });
    await page.selectOption('#regra-b', { label: 'Ana' });
    await page.click('#add-regra');
    assert.equal(await page.locator('#regra-msg').textContent(), 'escolhe duas pessoas diferentes');
    await page.selectOption('#regra-b', { label: 'Bia' });
    await page.click('#add-regra');
    assert.equal(await page.locator('.regra').count(), 1);
    await page.selectOption('#regra-a', { label: 'Bia' });
    await page.selectOption('#regra-b', { label: 'Ana' });
    await page.click('#add-regra');
    assert.equal(await page.locator('#regra-msg').textContent(), 'essa regrinha já existe');
    await page.close();
  });

  test('valor inválido mostra mensagem', async () => {
    const page = await abrir();
    await page.fill('#valor', '0');
    assert.equal(await page.locator('#valor-msg').textContent(), 'valor inválido');
    await page.fill('#valor', '50');
    assert.equal(await page.locator('#valor-msg').textContent(), '');
    await page.close();
  });

  test('data no passado mostra mensagem', async () => {
    const page = await abrir();
    await page.fill('#data', '2020-01-01');
    assert.equal(await page.locator('#data-msg').textContent(), 'essa data já passou');
    await page.close();
  });

  test('celular: sem caixinhas no topo, selos com ✓ no destaque e nada sai da tela', async () => {
    for (const [largura, caminho] of [[320, '/pt-br'], [375, '/en-us'], [402, '/en-us'], [430, '/pt-br'], [700, '/en-us']]) {
      const page = await browser.newPage({ viewport: { width: largura, height: 800 }, reducedMotion: 'reduce' });
      await page.goto(srv.url + caminho);
      assert.ok(await page.locator('.selos').isVisible(), `${largura}px: selos sumiram`);
      for (const tag of await page.locator('.nav-tags .tag').all()) assert.ok(!(await tag.isVisible()), `${largura}px: caixinha no topo`);
      assert.ok(await page.locator('a.autora').isVisible(), `${largura}px`);
      const sobra = await page.evaluate(() => {
        const b = document.querySelector('a.autora').getBoundingClientRect();
        return { direita: b.right, largura: window.innerWidth, rolagem: document.documentElement.scrollWidth };
      });
      assert.ok(sobra.direita <= sobra.largura, `${largura}px: botão gabileite.dev sai da tela`);
      assert.ok(sobra.rolagem <= largura, `${largura}px: página rola pro lado`);
      await page.close();
    }
  });

  test('desktop: caixinhas no topo, numa linha só, e sem selos repetidos no destaque', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    await page.goto(srv.url + '/en-us');
    const tags = await page.locator('.nav-tags .tag').all();
    assert.equal(tags.length, 3);
    for (const tag of tags) {
      assert.ok(await tag.isVisible());
      const h = (await tag.boundingBox()).height;
      assert.ok(h < 34, `caixinha quebrou linha (altura ${h})`);
    }
    assert.match(await page.locator('.nav-tags').textContent(), /no sign-up[\s\S]*free[\s\S]*actually secret/);
    assert.ok(!(await page.locator('.selos').isVisible()), 'selos repetidos no desktop');
    await page.close();
  });

    test('não dá pra remover abaixo de 3 pessoas', async () => {
    const page = await abrir();
    assert.ok(await page.locator('.pessoa .rm').first().isDisabled());
    await page.click('#add-pessoa');
    assert.equal(await page.locator('.pessoa').count(), 4);
    await page.locator('.pessoa .rm').last().click();
    assert.equal(await page.locator('.pessoa').count(), 3);
    await page.close();
  });

  test('resumo acompanha o formulário', async () => {
    const page = await abrir();
    await page.fill('#nome', 'Natal da Firma');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com']]);
    assert.equal(await page.locator('#r-titulo').textContent(), 'Natal da Firma');
    assert.equal(await page.locator('#r-n').textContent(), '2');
    assert.match(await page.locator('#contador').textContent(), /faltam 1/);
    await page.close();
  });

  test('fluxo completo: sorteia, envia e mostra a tela de pronto', async () => {
    srv.transporte.enviados.length = 0;
    const page = await abrir();
    await page.fill('#nome', 'Natal');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com'], ['Duda', 'd@x.com']]);
    await page.selectOption('#regra-a', { label: 'Ana' });
    await page.selectOption('#regra-b', { label: 'Bia' });
    await page.click('#add-regra');
    await page.fill('#local', 'casa da vó');
    await page.click('.chip[data-tipo="limite"]');
    await page.fill('#valor', '80');
    await page.click('#sortear');
    await page.locator('#pronto').waitFor({ state: 'visible' });
    assert.match(await page.locator('#p-msg').textContent(), /4 pessoas receberam/);
    assert.equal(srv.transporte.enviados.length, 4);
    const ana = srv.transporte.enviados.find((m) => m.to === 'a@x.com');
    assert.ok(!/você tirou: Bia/.test(ana.text));
    assert.match(ana.text, /o mimo: até R\$/);
    // fazer outro limpa tudo
    await page.click('#novo');
    assert.equal(await nome(page, 0).inputValue(), '');
    assert.equal(await page.locator('.regra').count(), 0);
    assert.deepEqual(page.errosJs, []);
    await page.close();
  });

  test('mostra o erro do servidor quando o sorteio é impossível', async () => {
    const page = await abrir();
    await page.fill('#nome', 'Teste');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.selectOption('#regra-a', { label: 'Ana' });
    await page.selectOption('#regra-b', { label: 'Bia' });
    await page.click('#add-regra');
    await page.click('#sortear');
    await page.locator('#erros li').waitFor();
    assert.match(await page.locator('#erros').textContent(), /não dá pra sortear/);
    await page.close();
  });

  test('nome do sorteio é obrigatório', async () => {
    srv.transporte.enviados.length = 0;
    const page = await abrir();
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    // ainda não mexeu no campo: sem mensagem
    assert.equal(await page.locator('#nome-msg').textContent(), '');
    await page.click('#sortear');
    assert.equal(await page.locator('#nome-msg').textContent(), 'dá um nome pro amigo secreto');
    assert.equal(await page.locator('#nome').getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('#erros').textContent(), /falta dar um nome pro amigo secreto/);
    assert.equal(srv.transporte.enviados.length, 0);
    // o foco vai pro campo com problema
    assert.equal(await page.evaluate(() => document.activeElement.id), 'nome');
    await page.fill('#nome', 'Natal');
    assert.equal(await page.locator('#nome-msg').textContent(), '');
    assert.equal(await page.locator('#nome').getAttribute('aria-invalid'), null);
    await page.close();
  });

  test('sair do nome do sorteio vazio já mostra a mensagem', async () => {
    const page = await abrir();
    await page.focus('#nome');
    await page.focus('#organizador');
    assert.equal(await page.locator('#nome-msg').textContent(), 'dá um nome pro amigo secreto');
    await page.close();
  });

  test('"seu nome" é opcional, aparece no resumo e vai no email', async () => {
    srv.transporte.enviados.length = 0;
    const page = await abrir();
    await page.fill('#nome', 'Natal');
    await page.fill('#organizador', 'Gabi');
    assert.match(await page.locator('#r-lista').textContent(), /quem organiza\s*Gabi/);
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.click('#sortear');
    await page.locator('#pronto').waitFor({ state: 'visible' });
    for (const m of srv.transporte.enviados) assert.match(m.text, /organizado por Gabi/);
    await page.close();
  });

  test('tela final mostra o aviso pra olhar o spam', async () => {
    const page = await abrir();
    await page.fill('#nome', 'Natal');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.click('#sortear');
    await page.locator('#pronto').waitFor({ state: 'visible' });
    assert.ok(await page.locator('.aviso-spam').isVisible());
    assert.match(await page.locator('.aviso-spam').textContent(), /olhem o spam![\s\S]*não é spam/);
    await page.close();
  });

  test('rascunho sobrevive a recarregar a página', async () => {
    const page = await abrir();
    await page.fill('#nome', 'Rascunho');
    await page.fill('#organizador', 'Gabi');
    await nome(page, 0).fill('Ana');
    await page.reload();
    assert.equal(await page.locator('#nome').inputValue(), 'Rascunho');
    assert.equal(await page.locator('#organizador').inputValue(), 'Gabi');
    assert.equal(await nome(page, 0).inputValue(), 'Ana');
    await page.close();
  });

  // ---------- idiomas: /pt-br e /en-us ----------
  const textoVisivel = (page) => page.evaluate(() => document.body.innerText);

  test('a raiz abre a página em português, mesmo com navegador em inglês', async () => {
    const page = await abrir('en-US');
    assert.equal(new URL(page.url()).pathname, '/pt-br');
    assert.equal(await page.getAttribute('html', 'lang'), 'pt-BR');
    assert.equal(await page.locator('#sortear').textContent(), 'realizar sorteio');
    assert.equal(await page.locator('.lang-btn[aria-current="page"]').textContent(), 'pt');
    assert.deepEqual(page.errosJs, []);
    await page.close();
  });

  test('/en-us abre direto em inglês, por completo', async () => {
    const page = await abrirEmIngles();
    assert.equal(new URL(page.url()).pathname, '/en-us');
    assert.equal(await page.getAttribute('html', 'lang'), 'en-US');
    assert.equal(await page.title(), 'mimmo. - secret santa');
    assert.equal(await page.locator('#sortear').textContent(), 'draw names');
    assert.equal(await page.locator('.lang-btn[aria-current="page"]').textContent(), 'en');
    assert.equal(await nome(page, 0).getAttribute('placeholder'), 'name');
    assert.match(await page.locator('#contador').textContent(), /0 people · 3 to go/);
    const txt = await textoVisivel(page);
    assert.match(txt, /draw,\s*wrap,\s*surprise\./);
    assert.ok(!/regrinhas|adicionar pessoa|realizar sorteio|pessoas na roda/.test(txt), 'sobrou português');
    assert.deepEqual(page.errosJs, []);
    await page.close();
  });

  test('o botão leva de uma página pra outra', async () => {
    const page = await abrir();
    await Promise.all([page.waitForURL('**/en-us'), page.click('.lang-btn[href="/en-us"]')]);
    assert.equal(await page.getAttribute('html', 'lang'), 'en-US');
    await Promise.all([page.waitForURL('**/pt-br'), page.click('.lang-btn[href="/pt-br"]')]);
    assert.equal(await page.getAttribute('html', 'lang'), 'pt-BR');
    await page.close();
  });

  test('trocar de página não perde o que foi digitado', async () => {
    const page = await abrir();
    await page.fill('#nome', 'Natal');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.selectOption('#regra-a', { label: 'Ana' });
    await page.selectOption('#regra-b', { label: 'Bia' });
    await page.click('#add-regra');
    await page.click('.chip[data-tipo="limite"]');
    await page.fill('#valor', '30');

    await Promise.all([page.waitForURL('**/en-us'), page.click('.lang-btn[href="/en-us"]')]);
    assert.equal(await page.locator('#t-galera').textContent(), 'who’s in');
    assert.equal(await page.locator('.money-pre').textContent(), '$');
    assert.match(await page.locator('.regra').textContent(), /Ana\s+can’t draw\s+Bia/);
    assert.match(await page.locator('#contador').textContent(), /3 people ✓/);
    assert.match(await page.locator('#r-lista').textContent(), /the gift\s*up to \$30/);
    assert.equal(await page.locator('#nome').inputValue(), 'Natal');
    assert.equal(await nome(page, 2).inputValue(), 'Caio');
    assert.equal(await page.locator('.chip[data-tipo="limite"]').getAttribute('aria-pressed'), 'true');

    await Promise.all([page.waitForURL('**/pt-br'), page.click('.lang-btn[href="/pt-br"]')]);
    assert.equal(await page.locator('#t-galera').textContent(), 'quem vai participar');
    assert.match(await page.locator('#r-lista').textContent(), /o mimo\s*até r\$\s?30/);
    await page.close();
  });

  test('mensagens dos campos em inglês', async () => {
    const page = await abrirEmIngles();
    await nome(page, 0).fill('Ana');
    await email(page, 0).fill('ana@');
    await email(page, 1).fill('b@x.com');
    await nome(page, 2).focus();
    assert.equal(await msg(page, 0, 'email').textContent(), 'invalid email');
    assert.equal(await msg(page, 1, 'nome').textContent(), 'missing name');
    await page.click('#sortear');
    assert.match(await page.locator('#erros').textContent(), /1 more person needed|people need fixing/);
    await page.fill('#valor', '0');
    assert.equal(await page.locator('#valor-msg').textContent(), 'invalid amount');
    await page.click('#add-regra');
    assert.equal(await page.locator('#regra-msg').textContent(), 'pick both people');
    await page.close();
  });

  test('fluxo completo em inglês: email sai em inglês', async () => {
    srv.transporte.enviados.length = 0;
    const page = await abrirEmIngles();
    await page.fill('#nome', 'Office Party');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.click('.chip[data-tipo="minimo"]');
    await page.fill('#valor', '20');
    await page.click('#sortear');
    await page.locator('#pronto').waitFor({ state: 'visible' });
    assert.match(await page.locator('#p-msg').textContent(), /“Office Party” is done and 3 people got an email/);
    assert.match(await page.locator('.pronto-title').textContent(), /done, names drawn\./);
    assert.equal(await page.locator('#novo').textContent(), 'start a new draw');
    assert.equal(srv.transporte.enviados.length, 3);
    for (const m of srv.transporte.enviados) {
      assert.equal(m.subject, 'Office Party · secret santa results');
      assert.match(m.text, /the gift: at least \$20\.00/);
    }
    await page.close();
  });

  test('o email segue o idioma da página: /pt-br manda em português, /en-us em inglês', async () => {
    for (const [caminho, assunto, tirou] of [
      ['/pt-br', /resultado do amigo secreto|seu amigo secreto chegou/, /você tirou: /],
      ['/en-us', /secret santa/, /you got: /],
    ]) {
      srv.transporte.enviados.length = 0;
      const page = await abrir('pt-BR', caminho);
      await page.fill('#nome', 'Natal');
      await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
      await page.click('#sortear');
      await page.locator('#pronto').waitFor({ state: 'visible' });
      assert.equal(srv.transporte.enviados.length, 3, caminho);
      for (const m of srv.transporte.enviados) {
        assert.match(m.subject, assunto, caminho);
        assert.match(m.text, tirou, caminho);
      }
      await page.close();
    }
  });

  test('botão do gabileite.dev muda junto com o idioma', async () => {
    const pt = await abrir('pt-BR', '/pt-br');
    assert.equal(await pt.locator('a.autora').getAttribute('href'), 'https://gabileite.dev/pt-br');
    await Promise.all([pt.waitForURL('**/en-us'), pt.click('.lang-btn[href="/en-us"]')]);
    assert.equal(await pt.locator('a.autora').getAttribute('href'), 'https://gabileite.dev/en-us');
    await pt.close();
  });

  test('erro do servidor vem em inglês na página em inglês', async () => {
    const page = await abrirEmIngles();
    await page.fill('#nome', 'Teste');
    await preencher(page, [['Ana', 'a@x.com'], ['Bia', 'b@x.com'], ['Caio', 'c@x.com']]);
    await page.selectOption('#regra-a', { label: 'Ana' });
    await page.selectOption('#regra-b', { label: 'Bia' });
    await page.click('#add-regra');
    await page.click('#sortear');
    await page.locator('#erros li').waitFor();
    assert.match(await page.locator('#erros').textContent(), /no way to match everyone/);
    await page.close();
  });
});
