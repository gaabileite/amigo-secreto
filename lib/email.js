import nodemailer from 'nodemailer';
import { readFileSync } from 'node:fs';
import { txtEmail, normalizarIdioma, LOCALE, MOEDA } from './mensagens.js';

// logo em png (gerada a partir de public/img/logo-icone.svg), anexada inline no email
const LOGO_PNG = readFileSync(new URL('./logo-email.png', import.meta.url));
export const LOGO_CID = 'logo@mimo';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const dinheiro = (v, idioma) =>
  Number(v).toLocaleString(LOCALE[idioma], { style: 'currency', currency: MOEDA[idioma], minimumFractionDigits: 2 });

function formatarHora(hora, idioma) {
  if (idioma !== 'en') return hora;
  const [hh, mm] = hora.split(':').map(Number);
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`;
}

export function formatarData(iso, idioma = 'pt') {
  if (!iso) return '';
  const tx = txtEmail(idioma);
  const [data, hora] = iso.split('T');
  const [y, m, d] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dia = dt.toLocaleDateString(LOCALE[idioma], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (hora ? `${dia}, ${tx.as} ${formatarHora(hora.slice(0, 5), idioma)}` : dia).toLowerCase();
}

export function montarEmail({ nomeSorteio, organizador, participante, amigo, local, data, valor, idioma: idiomaPedido }) {
  const idioma = normalizarIdioma(idiomaPedido);
  const tx = txtEmail(idioma);
  const titulo = (nomeSorteio || tx.tituloPadrao).toLowerCase();
  const nome = participante.nome.toLowerCase();
  const nomeAmigo = amigo.nome.toLowerCase();
  const detalhes = [];
  if (organizador) detalhes.push([tx.organizador, organizador]);
  if (data) detalhes.push([tx.quando, formatarData(data, idioma)]);
  if (local) detalhes.push([tx.onde, local]);
  if (valor && valor.quantia) detalhes.push([tx.mimo, `${tx.valor[valor.tipo] || ''} ${dinheiro(valor.quantia, idioma)}`.trim()]);

  const linhas = detalhes
    .map(
      ([k, v]) => `
        <tr>
          <td style="padding:12px 0;border-top:1px solid #b1b1b1;font:400 13px/18px Helvetica,Arial,sans-serif;color:#5c5c5b;width:90px;">${esc(k)}</td>
          <td style="padding:12px 0;border-top:1px solid #b1b1b1;font:500 15px/22px Helvetica,Arial,sans-serif;color:#040404;">${esc(v)}</td>
        </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${idioma === 'pt' ? 'pt-br' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#efefed;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efefed;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
        <tr><td style="padding:0 0 16px;"><img src="cid:${LOGO_CID}" width="162" height="50" alt="mimmo." style="display:block;border:0;width:162px;height:50px;"></td></tr>
        <tr><td style="background:#f9f9f9;border-radius:24px;padding:32px;">
          <p style="margin:0 0 4px;font:500 12px/16px Helvetica,Arial,sans-serif;letter-spacing:1px;color:#5c5c5b;">${esc(titulo)}</p>
          <p style="margin:0 0 24px;font:500 24px/30px Helvetica,Arial,sans-serif;letter-spacing:-0.5px;color:#040404;">${esc(tx.saudacao(nome))}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="background:#e2340d;border-radius:16px;padding:32px 24px;">
              <p style="margin:0;font:500 44px/48px Helvetica,Arial,sans-serif;letter-spacing:-2px;color:#040404;">${esc(nomeAmigo)}</p>
            </td>
          </tr></table>
          <p style="margin:24px 0 8px;font:400 15px/22px Helvetica,Arial,sans-serif;color:#040404;">${esc(tx.segredo)}</p>
          ${linhas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">${linhas}</table>` : ''}
        </td></tr>
        <tr><td style="padding:16px 8px 0;font:400 12px/16px Helvetica,Arial,sans-serif;color:#5c5c5b;">${esc(tx.rodape1)}<br>${esc(tx.rodape2)}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const texto = [
    `${titulo}`,
    ``,
    tx.textoTirou(nome, nomeAmigo),
    tx.segredoCurto,
    ``,
    ...detalhes.map(([k, v]) => `${k}: ${v}`),
    ``,
    `— mimmo.`,
  ].join('\n');

  return {
    subject: tx.assunto(titulo),
    html,
    text: texto,
    attachments: [{ filename: 'mimmo.png', content: LOGO_PNG, cid: LOGO_CID, contentType: 'image/png' }],
  };
}

export function criarTransporte() {
  if (process.env.MAIL_DRY_RUN) {
    return nodemailer.createTransport({ jsonTransport: true });
  }
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    // reaproveita as conexões entre os envios em paralelo
    pool: true,
    maxConnections: 4,
    auth: { user, pass: pass.replace(/\s+/g, '') },
  });
}
