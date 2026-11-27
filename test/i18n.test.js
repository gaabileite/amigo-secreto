import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEXTOS, t, idiomaInicial, normalizarIdioma, IDIOMAS } from '../public/i18n.js';
import { MENSAGENS, EMAIL } from '../lib/mensagens.js';
import { errosPessoas, erroRegra, erroValor, erroData, errosGerais } from '../public/regras.js';

const p = (id, nome, email) => ({ id, nome, email });

describe('dicionários', () => {
  for (const [nome, dic] of [['interface', TEXTOS], ['servidor', MENSAGENS], ['email', EMAIL]]) {
    test(`${nome}: pt e en têm exatamente as mesmas chaves e tipos`, () => {
      assert.deepEqual(Object.keys(dic.en).sort(), Object.keys(dic.pt).sort());
      for (const k of Object.keys(dic.pt)) assert.equal(typeof dic.en[k], typeof dic.pt[k], k);
    });
  }

  test('nenhum texto vazio', () => {
    for (const idioma of IDIOMAS) {
      for (const [k, v] of Object.entries(TEXTOS[idioma])) {
        if (typeof v === 'string') assert.ok(v.trim(), `${idioma}.${k}`);
      }
    }
  });

  test('textos seguem a linha de minúsculas', () => {
    for (const idioma of IDIOMAS) {
      for (const [k, v] of Object.entries(TEXTOS[idioma])) {
        if (typeof v !== 'string') continue;
        const semMarcacao = v.replace(/<[^>]+>/g, '').replace(/\{\w+\}/g, '');
        assert.equal(semMarcacao, semMarcacao.toLowerCase(), `${idioma}.${k}`);
      }
    }
  });

  test('o inglês não ficou com texto em português', () => {
    const suspeitos = /\b(você|pessoa|sorteio|regrinha|adicionar|presente|quem)\b/i;
    for (const [k, v] of Object.entries(TEXTOS.en)) {
      const txt = typeof v === 'function' ? v({ n: 2, falta: 2, min: 3, titulo: 'x' }) : v;
      assert.ok(!suspeitos.test(txt.replace('mimo.sorteio@gmail.com', '')), `en.${k}: ${txt}`);
    }
  });

  test('toda chave usada no html existe no dicionário', () => {
    const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
    const chaves = new Set();
    for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) chaves.add(m[1]);
    for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
      for (const par of m[1].split(';')) chaves.add(par.split(':')[1]);
    }
    assert.ok(chaves.size > 30, `só achei ${chaves.size} chaves`);
    for (const k of chaves) {
      assert.ok(k in TEXTOS.pt, `falta pt.${k}`);
      assert.ok(k in TEXTOS.en, `falta en.${k}`);
    }
  });
});

describe('t()', () => {
  test('troca variáveis', () => {
    assert.equal(t('pt', 'galera.nomeAria', { n: 2 }), 'nome da pessoa 2');
    assert.equal(t('en', 'galera.nomeAria', { n: 2 }), 'name of person 2');
  });

  test('plural', () => {
    assert.equal(t('pt', 'galera.contador', { n: 1, falta: 2 }), '1 pessoa · faltam 2');
    assert.equal(t('pt', 'galera.contador', { n: 3, falta: 0 }), '3 pessoas ✓');
    assert.equal(t('en', 'galera.contador', { n: 1, falta: 2 }), '1 person · 2 to go');
    assert.equal(t('en', 'galera.contador', { n: 4, falta: -1 }), '4 people ✓');
  });

  test('idioma desconhecido cai pro português', () => {
    assert.equal(t('fr', 'resumo.sortear'), 'realizar sorteio');
    assert.equal(normalizarIdioma('xx'), 'pt');
    assert.equal(normalizarIdioma(undefined), 'pt');
  });

  test('chave inexistente devolve a própria chave', () => {
    assert.equal(t('en', 'nao.existe'), 'nao.existe');
  });

  test('variável que não veio fica visível (pra achar o erro)', () => {
    assert.equal(t('en', 'pronto.falhas'), 'we couldn’t send to: {lista}. double-check those emails.');
  });
});

describe('idiomaInicial', () => {
  test('respeita o idioma salvo', () => {
    assert.equal(idiomaInicial('en', ['pt-BR']), 'en');
    assert.equal(idiomaInicial('pt', ['en-US']), 'pt');
  });
  test('usa o navegador quando não tem salvo', () => {
    assert.equal(idiomaInicial(null, ['pt-BR', 'en']), 'pt');
    assert.equal(idiomaInicial(null, ['pt-PT']), 'pt');
    assert.equal(idiomaInicial(null, ['en-GB']), 'en');
    assert.equal(idiomaInicial(null, ['es-ES']), 'en');
    assert.equal(idiomaInicial(null, ['fr']), 'en');
  });
  test('salvo inválido é ignorado', () => {
    assert.equal(idiomaInicial('klingon', ['en-US']), 'en');
  });
  test('sem informação nenhuma: português', () => {
    assert.equal(idiomaInicial(null, []), 'pt');
    assert.equal(idiomaInicial(undefined, undefined), 'pt');
  });
});

describe('regras do formulário em inglês', () => {
  test('mensagens dos campos', () => {
    const e = errosPessoas([p(1, '', 'a@x.com'), p(2, 'bia', ''), p(3, 'caio', 'c@'), p(4, 'd', 'd@x.com'), p(5, 'e', 'D@x.com')], 'en');
    assert.equal(e.get(1).nome, 'missing name');
    assert.equal(e.get(2).email, 'missing email');
    assert.equal(e.get(3).email, 'invalid email');
    assert.equal(e.get(4).email, 'duplicate email');
  });
  test('regrinhas, valor e data', () => {
    assert.equal(erroRegra(0, 1, [], 'en'), 'pick both people');
    assert.equal(erroRegra(1, 1, [], 'en'), 'pick two different people');
    assert.equal(erroRegra(1, 2, [{ a: 2, b: 1 }], 'en'), 'that rule already exists');
    assert.equal(erroValor('0', 'en'), 'invalid amount');
    assert.equal(erroValor('9999999', 'en'), 'amount too high');
    assert.equal(erroData('2020-01-01', '2026-11-27', 'en'), 'that date has passed');
    assert.equal(erroData('xx', '2026-11-27', 'en'), 'invalid date');
  });
  test('erros gerais', () => {
    assert.deepEqual(errosGerais([p(1, 'a', 'a@x.com')], 'en'), ['2 more people needed to reach the minimum of 3.']);
    assert.deepEqual(errosGerais([p(1, 'a', 'a@x.com'), p(2, 'b', 'b@x.com')], 'en'), ['1 more person needed to reach the minimum of 3.']);
    assert.deepEqual(errosGerais([p(1, 'a', 'a@x.com'), p(2, 'b', 'x'), p(3, 'c', 'c@x.com')], 'en'), ['1 person needs fixing in the list.']);
  });
});
