// regras de validação do formulário (usadas no navegador e nos testes)
import { t } from './i18n.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MINIMO = 3;

const limpo = (s) => String(s || '').trim();

/** a linha está totalmente vazia? (linhas vazias são ignoradas no sorteio) */
export const linhaVazia = (p) => !limpo(p.nome) && !limpo(p.email);

/**
 * erros de cada pessoa, por campo.
 * @param {{id:number,nome:string,email:string}[]} pessoas
 * @returns {Map<number, {nome?: string, email?: string}>}
 */
export function errosPessoas(pessoas, idioma = 'pt') {
  const contagem = new Map();
  for (const p of pessoas) {
    const e = limpo(p.email).toLowerCase();
    if (e) contagem.set(e, (contagem.get(e) || 0) + 1);
  }
  const erros = new Map();
  for (const p of pessoas) {
    const r = {};
    if (!linhaVazia(p)) {
      const email = limpo(p.email);
      if (!limpo(p.nome)) r.nome = t(idioma, 'v.faltaNome');
      if (!email) r.email = t(idioma, 'v.faltaEmail');
      else if (!EMAIL_RE.test(email)) r.email = t(idioma, 'v.emailInvalido');
      else if (contagem.get(email.toLowerCase()) > 1) r.email = t(idioma, 'v.emailRepetido');
    }
    erros.set(p.id, r);
  }
  return erros;
}

/** pessoas prontas pro sorteio (nome + email válido, sem repetição) */
export function pessoasValidas(pessoas) {
  const erros = errosPessoas(pessoas);
  return pessoas.filter((p) => !linhaVazia(p) && !erros.get(p.id).nome && !erros.get(p.id).email);
}

/** erro do nome do sorteio (obrigatório), ou '' se ok */
export function erroNomeSorteio(nome, idioma = 'pt') {
  return limpo(nome) ? '' : t(idioma, 'v.faltaNomeSorteio');
}

/** erro ao criar uma regrinha entre a e b, ou '' se ok */
export function erroRegra(a, b, regras, idioma = 'pt') {
  if (!a || !b) return t(idioma, 'v.regraDuas');
  if (a === b) return t(idioma, 'v.regraDiferentes');
  if (regras.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))) return t(idioma, 'v.regraExiste');
  return '';
}

/** erro do valor do presente, ou '' se ok (vazio é ok: é opcional) */
export function erroValor(valor, idioma = 'pt') {
  if (valor === '' || valor == null) return '';
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return t(idioma, 'v.valorInvalido');
  if (n > 1_000_000) return t(idioma, 'v.valorAlto');
  return '';
}

/** erro da data, ou '' se ok. hoje é passado como yyyy-mm-dd */
export function erroData(data, hoje, idioma = 'pt') {
  if (!data) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return t(idioma, 'v.dataInvalida');
  if (hoje && data < hoje) return t(idioma, 'v.dataPassou');
  return '';
}

/** erros gerais que impedem o sorteio */
export function errosGerais(pessoas, idioma = 'pt') {
  const erros = [];
  const preenchidas = pessoas.filter((p) => !linhaVazia(p));
  if (preenchidas.length < MINIMO) {
    const falta = MINIMO - preenchidas.length;
    erros.push(t(idioma, 'v.faltamPessoas', { falta, min: MINIMO }));
  }
  const porPessoa = errosPessoas(pessoas, idioma);
  const comErro = preenchidas.filter((p) => porPessoa.get(p.id).nome || porPessoa.get(p.id).email).length;
  if (comErro) erros.push(t(idioma, 'v.ajustes', { n: comErro }));
  return erros;
}
