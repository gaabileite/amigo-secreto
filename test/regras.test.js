import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  linhaVazia, errosPessoas, pessoasValidas, erroRegra, erroValor, erroData, errosGerais,
} from '../public/regras.js';

const p = (id, nome, email) => ({ id, nome, email });

describe('regras do formulário', () => {
  test('linhaVazia', () => {
    assert.ok(linhaVazia(p(1, '', '')));
    assert.ok(linhaVazia(p(1, '  ', ' ')));
    assert.ok(!linhaVazia(p(1, 'ana', '')));
  });

  test('linha vazia não tem erro', () => {
    assert.deepEqual(errosPessoas([p(1, '', '')]).get(1), {});
  });

  test('"falta o nome"', () => {
    assert.equal(errosPessoas([p(1, '', 'a@x.com')]).get(1).nome, 'falta o nome');
  });

  test('"falta o email"', () => {
    assert.equal(errosPessoas([p(1, 'ana', '')]).get(1).email, 'falta o email');
  });

  test('"email inválido"', () => {
    for (const e of ['ana', 'ana@', 'ana@x', 'a b@x.com']) {
      assert.equal(errosPessoas([p(1, 'ana', e)]).get(1).email, 'email inválido', e);
    }
  });

  test('"email repetido" marca as duas linhas, ignorando caixa', () => {
    const erros = errosPessoas([p(1, 'ana', 'a@x.com'), p(2, 'bia', 'A@X.com'), p(3, 'caio', 'c@x.com')]);
    assert.equal(erros.get(1).email, 'email repetido');
    assert.equal(erros.get(2).email, 'email repetido');
    assert.equal(erros.get(3).email, undefined);
  });

  test('pessoa ok não tem erros', () => {
    assert.deepEqual(errosPessoas([p(1, 'ana', 'a@x.com')]).get(1), {});
  });

  test('pessoasValidas filtra só as completas', () => {
    const lista = [p(1, 'ana', 'a@x.com'), p(2, 'bia', 'ruim'), p(3, '', ''), p(4, 'caio', 'c@x.com')];
    assert.deepEqual(pessoasValidas(lista).map((x) => x.id), [1, 4]);
  });

  test('erroRegra', () => {
    assert.equal(erroRegra(0, 2, []), 'escolhe as duas pessoas');
    assert.equal(erroRegra(1, 1, []), 'escolhe duas pessoas diferentes');
    assert.equal(erroRegra(2, 1, [{ a: 1, b: 2 }]), 'essa regrinha já existe');
    assert.equal(erroRegra(1, 3, [{ a: 1, b: 2 }]), '');
  });

  test('erroValor', () => {
    assert.equal(erroValor(''), '');
    assert.equal(erroValor(null), '');
    assert.equal(erroValor('50'), '');
    assert.equal(erroValor('0'), 'valor inválido');
    assert.equal(erroValor('-5'), 'valor inválido');
    assert.equal(erroValor('abc'), 'valor inválido');
    assert.equal(erroValor('5000000'), 'valor alto demais');
  });

  test('erroData', () => {
    assert.equal(erroData('', '2026-11-27'), '');
    assert.equal(erroData('2026-12-24', '2026-11-27'), '');
    assert.equal(erroData('2026-11-27', '2026-11-27'), '');
    assert.equal(erroData('2026-01-01', '2026-11-27'), 'essa data já passou');
    assert.equal(erroData('24/12', '2026-11-27'), 'data inválida');
  });

  test('errosGerais: faltam pessoas', () => {
    assert.deepEqual(errosGerais([p(1, 'ana', 'a@x.com'), p(2, '', '')]), ['faltam 2 pessoas pra completar o mínimo de 3.']);
    assert.deepEqual(errosGerais([p(1, 'a', 'a@x.com'), p(2, 'b', 'b@x.com')]), ['falta 1 pessoa pra completar o mínimo de 3.']);
  });

  test('errosGerais: conta pessoas com ajuste', () => {
    const lista = [p(1, 'ana', 'a@x.com'), p(2, 'bia', 'ruim'), p(3, '', 'c@x.com')];
    assert.deepEqual(errosGerais(lista), ['2 pessoas precisam de ajuste na lista.']);
  });

  test('errosGerais: tudo certo', () => {
    assert.deepEqual(errosGerais([p(1, 'a', 'a@x.com'), p(2, 'b', 'b@x.com'), p(3, 'c', 'c@x.com')]), []);
  });
});
