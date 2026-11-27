import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { sortear as sortearPadrao } from './sorteio.js';
import { montarEmail, criarTransporte as criarTransportePadrao } from './email.js';
import { validar } from './validacao.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

/**
 * Cria o app express. As dependências podem ser trocadas nos testes.
 */
export function createApp({
  criarTransporte = criarTransportePadrao,
  sortear = sortearPadrao,
  remetente = () => `"mimo." <${process.env.GMAIL_USER || 'mimo.sorteio@gmail.com'}>`,
  log = console,
} = {}) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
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
    const falhas = [];
    // envia um por vez pra não esbarrar no limite do gmail
    for (let i = 0; i < dados.participantes.length; i++) {
      const participante = dados.participantes[i];
      const amigo = dados.participantes[resultado[i]];
      const { subject, html, text, attachments } = montarEmail({ ...dados, participante, amigo });
      try {
        await transporte.sendMail({ from, to: participante.email, subject, html, text, attachments });
        if (process.env.MAIL_DRY_RUN) log.log(`[dry-run] para ${participante.email}: ${text.split('\n')[2]}`);
      } catch (err) {
        log.error(`falha ao enviar para ${participante.email}:`, err.message);
        falhas.push(participante.email);
      }
    }

    if (falhas.length === dados.participantes.length) {
      return res.status(502).json({ ok: false, erros: ['não conseguimos enviar os emails agora. tenta de novo daqui a pouco.'] });
    }
    res.json({ ok: true, enviados: dados.participantes.length - falhas.length, falhas });
  });

  // json malformado
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, erros: ['pedido inválido.'] });
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, erros: ['pedido grande demais.'] });
    next(err);
  });

  return app;
}
