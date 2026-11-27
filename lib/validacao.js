import { msg, normalizarIdioma } from './mensagens.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_PARTICIPANTES = 100;
export const TIPOS_VALOR = ['limite', 'minimo', 'aproximado'];

/**
 * Valida e normaliza o corpo de POST /api/sorteio.
 * @returns {{ erros: string[], dados: object }}
 */
export function validar(body) {
  const erros = [];
  const idioma = normalizarIdioma(body?.idioma);
  const m = msg(idioma);
  const nomeSorteio = String(body?.nome || '').trim().slice(0, 80);
  const organizador = String(body?.organizador || '').trim().slice(0, 60);
  if (!nomeSorteio) erros.push(m.faltaNomeSorteio);
  const participantes = Array.isArray(body?.participantes) ? body.participantes : [];

  const lista = participantes.map((p) => ({
    nome: String(p?.nome || '').trim().slice(0, 60),
    email: String(p?.email || '').trim().toLowerCase().slice(0, 120),
  }));

  if (lista.length < 3) erros.push(m.minimo);
  if (lista.length > MAX_PARTICIPANTES) erros.push(m.maximo(MAX_PARTICIPANTES));
  lista.forEach((p, i) => {
    const quem = p.nome || m.pessoaN(i + 1);
    if (!p.nome) erros.push(m.faltaNome(i + 1));
    if (!p.email) erros.push(m.faltaEmail(quem));
    else if (!EMAIL_RE.test(p.email)) erros.push(m.emailInvalido(quem));
  });
  const vistos = new Set();
  const repetidos = new Set();
  for (const { email } of lista) {
    if (!email) continue;
    if (vistos.has(email)) repetidos.add(email);
    vistos.add(email);
  }
  for (const email of repetidos) erros.push(m.emailRepetido(email));

  const restricoes = [];
  for (const r of Array.isArray(body?.restricoes) ? body.restricoes : []) {
    const a = Number(r?.[0]);
    const b = Number(r?.[1]);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= lista.length || b >= lista.length) {
      erros.push(m.regraFora);
      continue;
    }
    if (a === b) {
      erros.push(m.regraIgual);
      continue;
    }
    restricoes.push([a, b]);
  }

  let valor = null;
  if (body?.valor && body.valor.quantia !== '' && body.valor.quantia != null) {
    const quantia = Number(body.valor.quantia);
    const tipo = TIPOS_VALOR.includes(body.valor.tipo) ? body.valor.tipo : 'aproximado';
    if (!Number.isFinite(quantia) || quantia <= 0 || quantia > 1_000_000) erros.push(m.valorInvalido);
    else valor = { tipo, quantia };
  }

  const local = String(body?.local || '').trim().slice(0, 140);
  let data = '';
  if (body?.data) {
    if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(body.data) && !Number.isNaN(Date.parse(body.data.slice(0, 10)))) data = body.data;
    else erros.push(m.dataInvalida);
  }

  return { erros, dados: { nomeSorteio, organizador, participantes: lista, restricoes, valor, local, data, idioma } };
}
