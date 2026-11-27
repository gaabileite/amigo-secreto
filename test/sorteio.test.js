import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortear } from '../lib/sorteio.js';

function valido(res, n, restricoes) {
  assert.equal(res.length, n);
  assert.equal(new Set(res).size, n, 'cada pessoa é tirada uma única vez');
  res.forEach((alvo, i) => assert.notEqual(alvo, i, 'ninguém tira a si mesmo'));
  for (const [a, b] of restricoes) {
    assert.notEqual(res[a], b);
    assert.notEqual(res[b], a);
  }
}

test('sorteio simples com 3 pessoas', () => {
  for (let k = 0; k < 200; k++) valido(sortear(3), 3, []);
});

test('respeita restrições nos dois sentidos', () => {
  const r = [[0, 1], [2, 3]];
  for (let k = 0; k < 500; k++) valido(sortear(6, r), 6, r);
});

test('retorna null quando é impossível', () => {
  // com 3 pessoas, proibir 0<->1 obriga 0->2 e 1->2: impossível
  assert.equal(sortear(3, [[0, 1]]), null);
});

test('funciona com muita gente', () => {
  const r = Array.from({ length: 20 }, (_, i) => [i, i + 20]);
  valido(sortear(50, r), 50, r);
});
