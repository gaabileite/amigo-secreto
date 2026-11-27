import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { sortear } from './lib/sorteio.js';
import { montarEmail, criarTransporte } from './lib/email.js';

try {
  process.loadEnvFile();
} catch {
  /* sem .env: usa as variáveis do ambiente */
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PARTICIPANTES = 100;
const TIPOS_VALOR = ['limite', 'minimo', 'aproximado'];

function validar(body) {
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
    if (!p.nome) erros.push(`falta o nome da pessoa ${i + 1}.`);
    if (!EMAIL_RE.test(p.email)) erros.push(`o email de ${p.nome || `pessoa ${i + 1}`} parece inválido.`);
  });
  const emails = lista.map((p) => p.email);
  if (new Set(emails).size !== emails.length) erros.push('tem email repetido na lista.');

  const restricoes = [];
  for (const r of Array.isArray(body?.restricoes) ? body.restricoes : []) {
    const a = Number(r?.[0]);
    const b = Number(r?.[1]);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= lista.length || b >= lista.length) {
      erros.push('tem uma regra apontando pra alguém que não está na lista.');
      continue;
    }
    if (a === b) {
      erros.push('uma regra precisa de duas pessoas diferentes.');
      continue;
    }
    restricoes.push([a, b]);
  }

  let valor = null;
  if (body?.valor && body.valor.quantia !== '' && body.valor.quantia != null) {
    const quantia = Number(body.valor.quantia);
    const tipo = TIPOS_VALOR.includes(body.valor.tipo) ? body.valor.tipo : 'aproximado';
    if (!Number.isFinite(quantia) || quantia <= 0 || quantia > 1_000_000) erros.push('o valor do presente parece estranho.');
    else valor = { tipo, quantia };
  }

  const local = String(body?.local || '').trim().slice(0, 140);
  const data = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(body?.data || '') ? body.data : '';

  return { erros, dados: { nomeSorteio, participantes: lista, restricoes, valor, local, data } };
}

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

  const remetente = `"mimo." <${process.env.GMAIL_USER || 'mimo.sorteio@gmail.com'}>`;
  const falhas = [];

  // envia um por vez pra não esbarrar no limite do gmail
  for (let i = 0; i < dados.participantes.length; i++) {
    const participante = dados.participantes[i];
    const amigo = dados.participantes[resultado[i]];
    const { subject, html, text } = montarEmail({ ...dados, participante, amigo });
    try {
      const info = await transporte.sendMail({ from: remetente, to: participante.email, subject, html, text });
      if (process.env.MAIL_DRY_RUN) {
        const msg = JSON.parse(info.message);
        console.log(`[dry-run] para ${msg.to?.[0]?.address}: ${text.split('\n')[2]}`);
      }
    } catch (err) {
      console.error(`falha ao enviar para ${participante.email}:`, err.message);
      falhas.push(participante.email);
    }
  }

  if (falhas.length === dados.participantes.length) {
    return res.status(502).json({ ok: false, erros: ['não conseguimos enviar os emails agora. tenta de novo daqui a pouco.'] });
  }

  res.json({ ok: true, enviados: dados.participantes.length - falhas.length, falhas });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`mimo. rodando em http://localhost:${port}`));
