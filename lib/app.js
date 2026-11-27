import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { sortear as sortearPadrao } from './sorteio.js';
import { montarEmail, criarTransporte as criarTransportePadrao } from './email.js';
import { validar } from './validacao.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const LIMITE_CORPO = 100 * 1024;
// quantos emails saem ao mesmo tempo: rápido o bastante pro tempo limite da vercel,
// leve o bastante pro gmail não reclamar
export const ENVIOS_SIMULTANEOS = 4;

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
function corpoDaVercel(req, res, next) {
  if (Number(req.headers['content-length']) > LIMITE_CORPO) {
    return res.status(413).json({ ok: false, erros: ['pedido grande demais.'] });
  }
  if (!('body' in req)) return next();
  try {
    const corpo = req.body;
    if (corpo && typeof corpo === 'object' && !Buffer.isBuffer(corpo)) req._body = true;
  } catch {
    return res.status(400).json({ ok: false, erros: ['pedido inválido.'] });
  }
  next();
}

/**
 * Cria o app express. As dependências podem ser trocadas nos testes.
 */
export function createApp({
  criarTransporte = criarTransportePadrao,
  sortear = sortearPadrao,
  remetente = () => `"mimo." <${process.env.GMAIL_USER || 'mimo.sorteio@gmail.com'}>`,
  log = console,
  simultaneos = ENVIOS_SIMULTANEOS,
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(corpoDaVercel);
  app.use(express.json({ limit: LIMITE_CORPO }));
  // na vercel os arquivos de public/ são servidos direto pela cdn; isso aqui vale pra rodar local
  app.use(express.static(PUBLIC_DIR));

  app.post('/api/sorteio', async (req, res) => {
    const { erros, dados } = validar(req.body);
    if (erros.length) return res.status(400).json({ ok: false, erros });

    const resultado = sortear(dados.participantes.length, dados.restricoes);
    if (!resultado) {
      return res.status(422).json({
        ok: false,
        erros: ['com essas regrinhas não dá pra sortear todo mundo. tira alguma restrição ou chama mais gente.'],
      });
    }

    const transporte = criarTransporte();
    if (!transporte) {
      return res.status(500).json({ ok: false, erros: ['o envio de email não está configurado no servidor.'] });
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
      return res.status(502).json({ ok: false, erros: ['não conseguimos enviar os emails agora. tenta de novo daqui a pouco.'] });
    }
    res.json({ ok: true, enviados: dados.participantes.length - falhas.length, falhas });
  });

  app.all('/api/*', (req, res) => res.status(404).json({ ok: false, erros: ['não encontrado.'] }));

  // json malformado ou grande demais
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, erros: ['pedido inválido.'] });
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, erros: ['pedido grande demais.'] });
    log.error(err);
    res.status(500).json({ ok: false, erros: ['algo deu errado do nosso lado.'] });
  });

  return app;
}
