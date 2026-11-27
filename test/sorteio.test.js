import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { sortear } from '../lib/sorteio.js';

function assertValido(res, n, restricoes = []) {
  assert.ok(Array.isArray(res), 'deveria retornar um resultado');
  assert.equal(res.length, n);
  assert.equal(new Set(res).size, n, 'cada pessoa é tirada uma única vez');
  res.forEach((alvo, i) => {
    assert.ok(Number.isInteger(alvo) && alvo >= 0 && alvo < n, 'índice dentro da lista');
    assert.notEqual(alvo, i, 'ninguém tira a si mesmo');
  });
  for (const [a, b] of restricoes) {
    assert.notEqual(res[a], b, `${a} não pode tirar ${b}`);
    assert.notEqual(res[b], a, `${b} não pode tirar ${a}`);
  }
}

describe('sortear', () => {
  test('3 pessoas sempre formam um sorteio válido', () => {
    for (let k = 0; k < 300; k++) assertValido(sortear(3), 3);
  });

  test('vários tamanhos de grupo', () => {
    for (const n of [3, 4, 5, 7, 10, 25, 100]) assertValido(sortear(n), n);
  });

  test('respeita restrições nos dois sentidos', () => {
    const r = [[0, 1], [2, 3]];
    for (let k = 0; k < 500; k++) assertValido(sortear(6, r), 6, r);
  });

  test('restrição informada ao contrário vale igual', () => {
    const r = [[4, 0]];
    for (let k = 0; k < 300; k++) assertValido(sortear(5, r), 5, r);
  });

  test('várias restrições envolvendo a mesma pessoa', () => {
    const r = [[0, 1], [0, 2], [0, 3]];
    for (let k = 0; k < 300; k++) {
      const res = sortear(6, r);
      assertValido(res, 6, r);
      assert.ok([4, 5].includes(res[0]));
    }
  });

  test('restrição repetida não quebra nada', () => {
    const r = [[0, 1], [1, 0], [0, 1]];
    assertValido(sortear(4, r), 4, r);
  });

  test('retorna null quando é impossível (3 pessoas e uma dupla proibida)', () => {
    assert.equal(sortear(3, [[0, 1]]), null);
  });

  test('retorna null quando alguém não pode tirar ninguém', () => {
    assert.equal(sortear(4, [[0, 1], [0, 2], [0, 3]]), null);
  });

  test('retorna null para menos de 2 pessoas com alvo possível', () => {
    assert.equal(sortear(1), null);
  });

  test('2 pessoas: uma tira a outra', () => {
    assert.deepEqual(sortear(2), [1, 0]);
  });

  test('0 pessoas devolve lista vazia', () => {
    assert.deepEqual(sortear(0), []);
  });

  test('não altera o array de restrições recebido', () => {
    const r = [[0, 1], [2, 3]];
    const copia = JSON.parse(JSON.stringify(r));
    sortear(6, r);
    assert.deepEqual(r, copia);
  });

  test('é aleatório: resultados variam entre execuções', () => {
    const vistos = new Set();
    for (let k = 0; k < 100; k++) vistos.add(sortear(6).join(','));
    assert.ok(vistos.size > 10, `esperava variedade, veio ${vistos.size}`);
  });

  test('distribuição justa: cada alvo aparece com frequência parecida', () => {
    const n = 4;
    const rodadas = 4000;
    const conta = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let k = 0; k < rodadas; k++) sortear(n).forEach((alvo, i) => conta[i][alvo]++);
    // cada pessoa tem 3 alvos possíveis: ~1/3 das vezes cada
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const freq = conta[i][j] / rodadas;
        assert.ok(freq > 0.25 && freq < 0.42, `pessoa ${i} -> ${j}: ${freq.toFixed(3)}`);
      }
    }
  });

  test('grupo grande com muitas restrições', () => {
    const r = Array.from({ length: 20 }, (_, i) => [i, i + 20]);
    assertValido(sortear(50, r), 50, r);
  });

  test('caso impossível grande termina rápido (trava de segurança)', () => {
    // pessoa 0 proibida de tirar todo mundo
    const r = Array.from({ length: 59 }, (_, i) => [0, i + 1]);
    const t0 = Date.now();
    assert.equal(sortear(60, r), null);
    assert.ok(Date.now() - t0 < 3000);
  });
});
