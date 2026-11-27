import nodemailer from 'nodemailer';
import { readFileSync } from 'node:fs';

// logo em png (gerada a partir de public/img/logo-icone.svg), anexada inline no email
const LOGO_PNG = readFileSync(new URL('./logo-email.png', import.meta.url));
export const LOGO_CID = 'logo@mimo';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const brl = (v) =>
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

const TIPO_VALOR = {
  limite: 'até',
  minimo: 'a partir de',
  aproximado: 'por volta de',
};

function formatarData(iso) {
  if (!iso) return '';
  const [data, hora] = iso.split('T');
  const [y, m, d] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dia = dt.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (hora ? `${dia}, às ${hora.slice(0, 5)}` : dia).toLowerCase();
}

export function montarEmail({ nomeSorteio, participante, amigo, local, data, valor }) {
  const titulo = (nomeSorteio || 'amigo secreto').toLowerCase();
  const detalhes = [];
  if (data) detalhes.push(['quando', formatarData(data)]);
  if (local) detalhes.push(['onde', local]);
  if (valor && valor.quantia) detalhes.push(['o mimo', `${TIPO_VALOR[valor.tipo] || ''} ${brl(valor.quantia)}`.trim()]);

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
<html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#efefed;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efefed;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
        <tr><td style="padding:0 0 16px;"><img src="cid:${LOGO_CID}" width="135" height="50" alt="mimo." style="display:block;border:0;width:135px;height:50px;"></td></tr>
        <tr><td style="background:#f9f9f9;border-radius:24px;padding:32px;">
          <p style="margin:0 0 4px;font:500 12px/16px Helvetica,Arial,sans-serif;letter-spacing:1px;color:#5c5c5b;">${esc(titulo)}</p>
          <p style="margin:0 0 24px;font:500 24px/30px Helvetica,Arial,sans-serif;letter-spacing:-0.5px;color:#040404;">oi, ${esc(participante.nome.toLowerCase())}! o sorteio rolou e você tirou…</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="background:#e2340d;border-radius:16px;padding:32px 24px;">
              <p style="margin:0;font:500 44px/48px Helvetica,Arial,sans-serif;letter-spacing:-2px;color:#040404;">${esc(amigo.nome.toLowerCase())}</p>
            </td>
          </tr></table>
          <p style="margin:24px 0 8px;font:400 15px/22px Helvetica,Arial,sans-serif;color:#040404;">guarda segredo, hein? só você sabe disso.</p>
          ${linhas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">${linhas}</table>` : ''}
        </td></tr>
        <tr><td style="padding:16px 8px 0;font:400 12px/16px Helvetica,Arial,sans-serif;color:#5c5c5b;">enviado por mimo. — sorteio de amigo secreto sem cadastro.<br>ninguém (nem quem organizou) viu o resultado.</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const texto = [
    `${titulo}`,
    ``,
    `oi, ${participante.nome.toLowerCase()}! o sorteio rolou e você tirou: ${amigo.nome.toLowerCase()}`,
    `guarda segredo, hein?`,
    ``,
    ...detalhes.map(([k, v]) => `${k}: ${v}`),
    ``,
    `— mimo.`,
  ].join('\n');

  return {
    subject: `🎁 ${titulo}: seu amigo secreto chegou`,
    html,
    text: texto,
    attachments: [{ filename: 'mimo.png', content: LOGO_PNG, cid: LOGO_CID, contentType: 'image/png' }],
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
