import { randomInt } from 'node:crypto';

/**
 * Embaralha uma cópia do array (Fisher–Yates com aleatoriedade criptográfica).
 */
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Sorteia o amigo secreto.
 *
 * @param {number} n quantidade de participantes (índices 0..n-1)
 * @param {Array<[number, number]>} restricoes pares que não podem se tirar (nos dois sentidos)
 * @returns {number[] | null} resultado[i] = índice de quem i tirou, ou null se for impossível
 */
export function sortear(n, restricoes = []) {
  const proibido = Array.from({ length: n }, (_, i) => new Set([i]));
  for (const [a, b] of restricoes) {
    proibido[a].add(b);
    proibido[b].add(a);
  }

  const resultado = new Array(n).fill(-1);
  const usado = new Array(n).fill(false);
  // ordem aleatória de quem "tira" primeiro, pra não favorecer ninguém
  const ordem = shuffle([...Array(n).keys()]);

  let passos = 0;
  const LIMITE = 200_000; // trava de segurança pra casos patológicos
  function backtrack(k) {
    if (k === n) return true;
    if (++passos > LIMITE) return false;
    const quem = ordem[k];
    for (const alvo of shuffle([...Array(n).keys()])) {
      if (usado[alvo] || proibido[quem].has(alvo)) continue;
      usado[alvo] = true;
      resultado[quem] = alvo;
      if (backtrack(k + 1)) return true;
      usado[alvo] = false;
      resultado[quem] = -1;
    }
    return false;
  }

  return backtrack(0) ? resultado : null;
}
