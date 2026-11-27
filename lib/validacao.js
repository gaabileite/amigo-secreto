export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_PARTICIPANTES = 100;
export const TIPOS_VALOR = ['limite', 'minimo', 'aproximado'];

/**
 * Valida e normaliza o corpo de POST /api/sorteio.
 * @returns {{ erros: string[], dados: object }}
 */
export function validar(body) {
  const erros = [];
  const nomeSorteio = String(body?.nome || '').trim().slice(0, 80);
  const participantes = Array.isArray(body?.participantes) ? body.participantes : [];

  const lista = participantes.map((p) => ({
    nome: String(p?.nome || '').trim().slice(0, 60),
    email: String(p?.email || '').trim().toLowerCase().slice(0, 120),
  }));

  if (lista.length < 3) erros.push('precisa de pelo menos 3 pessoas pro sorteio.');
  if (lista.length > MAX_PARTICIPANTES) erros.push(`no máximo ${MAX_PARTICIPANTES} pessoas por sorteio.`);
  lista.forEach((p, i) => {
    const quem = p.nome || `pessoa ${i + 1}`;
    if (!p.nome) erros.push(`falta o nome da pessoa ${i + 1}.`);
    if (!p.email) erros.push(`falta o email de ${quem}.`);
    else if (!EMAIL_RE.test(p.email)) erros.push(`email inválido: ${quem}.`);
  });
  const vistos = new Set();
  const repetidos = new Set();
  for (const { email } of lista) {
    if (!email) continue;
    if (vistos.has(email)) repetidos.add(email);
    vistos.add(email);
  }
  for (const email of repetidos) erros.push(`email repetido: ${email}.`);

  const restricoes = [];
  for (const r of Array.isArray(body?.restricoes) ? body.restricoes : []) {
    const a = Number(r?.[0]);
    const b = Number(r?.[1]);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= lista.length || b >= lista.length) {
      erros.push('tem uma regrinha apontando pra alguém que não está na lista.');
      continue;
    }
    if (a === b) {
      erros.push('uma regrinha precisa de duas pessoas diferentes.');
      continue;
    }
    restricoes.push([a, b]);
  }

  let valor = null;
  if (body?.valor && body.valor.quantia !== '' && body.valor.quantia != null) {
    const quantia = Number(body.valor.quantia);
    const tipo = TIPOS_VALOR.includes(body.valor.tipo) ? body.valor.tipo : 'aproximado';
    if (!Number.isFinite(quantia) || quantia <= 0 || quantia > 1_000_000) erros.push('valor do presente inválido.');
    else valor = { tipo, quantia };
  }

  const local = String(body?.local || '').trim().slice(0, 140);
  let data = '';
  if (body?.data) {
    if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(body.data) && !Number.isNaN(Date.parse(body.data.slice(0, 10)))) data = body.data;
    else erros.push('data inválida.');
  }

  return { erros, dados: { nomeSorteio, participantes: lista, restricoes, valor, local, data } };
}
