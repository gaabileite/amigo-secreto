// regras de validação do formulário (usadas no navegador e nos testes)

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
export function errosPessoas(pessoas) {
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
      if (!limpo(p.nome)) r.nome = 'falta o nome';
      if (!email) r.email = 'falta o email';
      else if (!EMAIL_RE.test(email)) r.email = 'email inválido';
      else if (contagem.get(email.toLowerCase()) > 1) r.email = 'email repetido';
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

/** erro ao criar uma regrinha entre a e b, ou '' se ok */
export function erroRegra(a, b, regras) {
  if (!a || !b) return 'escolhe as duas pessoas';
  if (a === b) return 'escolhe duas pessoas diferentes';
  if (regras.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))) return 'essa regrinha já existe';
  return '';
}

/** erro do valor do presente, ou '' se ok (vazio é ok: é opcional) */
export function erroValor(valor) {
  if (valor === '' || valor == null) return '';
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return 'valor inválido';
  if (n > 1_000_000) return 'valor alto demais';
  return '';
}

/** erro da data, ou '' se ok. hoje é passado como yyyy-mm-dd */
export function erroData(data, hoje) {
  if (!data) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return 'data inválida';
  if (hoje && data < hoje) return 'essa data já passou';
  return '';
}

/** erros gerais que impedem o sorteio */
export function errosGerais(pessoas) {
  const erros = [];
  const preenchidas = pessoas.filter((p) => !linhaVazia(p));
  if (preenchidas.length < MINIMO) {
    const falta = MINIMO - preenchidas.length;
    erros.push(`${falta === 1 ? 'falta 1 pessoa' : `faltam ${falta} pessoas`} pra completar o mínimo de ${MINIMO}.`);
  }
  const porPessoa = errosPessoas(pessoas);
  const comErro = preenchidas.filter((p) => porPessoa.get(p.id).nome || porPessoa.get(p.id).email).length;
  if (comErro) erros.push(`${comErro} ${comErro === 1 ? 'pessoa precisa' : 'pessoas precisam'} de ajuste na lista.`);
  return erros;
}
