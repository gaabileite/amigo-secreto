import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { sortear as sortearPadrao } from './sorteio.js';
import { montarEmail, criarTransporte as criarTransportePadrao } from './email.js';
import { validar } from './validacao.js';
import { msg } from './mensagens.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const LIMITE_CORPO = 100 * 1024;
// quantos emails saem ao mesmo tempo: rápido o bastante pro tempo limite da vercel,
// leve o bastante pro gmail não reclamar
export const ENVIOS_SIMULTANEOS = 4;

// páginas do site: /pt-br e /en-us. os atalhos redirecionam pra elas (igual ao vercel.json)
export const PAGINAS = ['/pt-br', '/en-us'];
export const ATALHOS = {
  '/': '/pt-br',
  '/index': '/pt-br', // também pega /index.html
  '/pt': '/pt-br',
  '/br': '/pt-br',
  '/en': '/en-us',
  '/us': '/en-us',
};

/** redireciona atalhos e variações (/PT-BR, /pt-br/, /pt-br.html) pro endereço certo */
export function rotasDasPaginas(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const caminho = req.path.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  const query = req.url.slice(req.path.length);
  if (ATALHOS[caminho]) return res.redirect(307, ATALHOS[caminho] + query);
  if (PAGINAS.includes(caminho) && req.path !== caminho) return res.redirect(308, caminho + query);
  next();
}

/** roda `fn` em cada item com no máximo `limite` ao mesmo tempo, mantendo a ordem dos resultados */
export async function emParalelo(itens, limite, fn) {
  const resultados = new Array(itens.length);
  let proximo = 0;
  async function trabalhador() {
    while (proximo < itens.length) {
      const i = proximo++;
      resultados[i] = await fn(itens[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
  return resultados;
}

/**
 * na vercel, o corpo da requisição já chega lido em `req.body` (um getter que faz o parse).
 * aqui a gente aproveita esse valor quando existe e marca como lido, pro express.json não
 * tentar ler de novo. rodando local, `req.body` não existe e o express.json faz o trabalho.
 */
/** idioma pra mensagens de erro quando o corpo não deu pra ler: usa o cabeçalho do navegador */
export function idiomaDoCabecalho(req) {
  const primeiro = String(req.headers['accept-language'] || '').split(',')[0].trim().toLowerCase();
  if (!primeiro || primeiro === '*' || primeiro.startsWith('pt')) return 'pt';
  return 'en';
}

function corpoDaVercel(req, res, next) {
  if (Number(req.headers['content-length']) > LIMITE_CORPO) {
    return res.status(413).json({ ok: false, erros: [msg(idiomaDoCabecalho(req)).pedidoGrande] });
  }
  if (!('body' in req)) return next();
  try {
    const corpo = req.body;
    if (corpo && typeof corpo === 'object' && !Buffer.isBuffer(corpo)) req._body = true;
  } catch {
    return res.status(400).json({ ok: false, erros: [msg(idiomaDoCabecalho(req)).pedidoInvalido] });
  }
  next();
}

/**
 * Cria o app express. As dependências podem ser trocadas nos testes.
 */
export function createApp({
  criarTransporte = criarTransportePadrao,
  sortear = sortearPadrao,
  remetente = () => `"mimmo." <${process.env.GMAIL_USER || 'mimo.sorteio@gmail.com'}>`,
  log = console,
  simultaneos = ENVIOS_SIMULTANEOS,
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(corpoDaVercel);
  app.use(express.json({ limit: LIMITE_CORPO }));
  // na vercel os arquivos de public/ são servidos direto pela cdn; isso aqui vale pra rodar local
  app.use(rotasDasPaginas);
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'], index: false }));

  app.post('/api/sorteio', async (req, res) => {
    const { erros, dados } = validar(req.body);
    const m = msg(dados.idioma);
    if (erros.length) return res.status(400).json({ ok: false, erros });

    const resultado = sortear(dados.participantes.length, dados.restricoes);
    if (!resultado) {
      return res.status(422).json({
        ok: false,
        erros: [m.impossivel],
      });
    }

    const transporte = criarTransporte();
    if (!transporte) {
      return res.status(500).json({ ok: false, erros: [m.semEmail] });
    }

    const from = remetente();
    const enviados = await emParalelo(dados.participantes, simultaneos, async (participante, i) => {
      const amigo = dados.participantes[resultado[i]];
      const { subject, html, text, attachments } = montarEmail({ ...dados, participante, amigo });
      try {
        await transporte.sendMail({ from, to: participante.email, subject, html, text, attachments });
        if (process.env.MAIL_DRY_RUN) log.log(`[dry-run] para ${participante.email}: ${text.split('\n')[2]}`);
        return true;
      } catch (err) {
        log.error(`falha ao enviar para ${participante.email}:`, err.message);
        return false;
      }
    });
    transporte.close?.();

    const falhas = dados.participantes.filter((_, i) => !enviados[i]).map((p) => p.email);
    if (falhas.length === dados.participantes.length) {
      return res.status(502).json({ ok: false, erros: [m.falhaTotal] });
    }
    res.json({ ok: true, enviados: dados.participantes.length - falhas.length, falhas });
  });

  app.all('/api/*', (req, res) => res.status(404).json({ ok: false, erros: [msg(idiomaDoCabecalho(req)).naoEncontrado] }));

  // json malformado ou grande demais
  app.use((err, req, res, next) => {
    const m = msg(idiomaDoCabecalho(req));
    if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, erros: [m.pedidoInvalido] });
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, erros: [m.pedidoGrande] });
    log.error(err);
    res.status(500).json({ ok: false, erros: [m.erroInterno] });
  });

  return app;
}
