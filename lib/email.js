import nodemailer from 'nodemailer';
import { readFileSync } from 'node:fs';
import { txtEmail, normalizarIdioma, LOCALE, MOEDA } from './mensagens.js';

// logo em png (gerada a partir de public/img/logo-icone.svg), anexada inline no email
const LOGO_PNG = readFileSync(new URL('./logo-email.png', import.meta.url));
export const LOGO_CID = 'logo@mimo';
const PRESENTE_PNG = readFileSync(new URL('./email-presente.png', import.meta.url));
export const PRESENTE_CID = 'presente@mimo';
// versões pro modo escuro (detalhes claros), usadas por quem avisa que está escuro
// (apple mail, outlook…). o app do gmail não avisa: nele ficam as versões claras.
const LOGO_ESCURO_PNG = readFileSync(new URL('./logo-email-escuro.png', import.meta.url));
export const LOGO_ESCURO_CID = 'logo-escuro@mimo';
const PRESENTE_ESCURO_PNG = readFileSync(new URL('./email-presente-escuro.png', import.meta.url));
export const PRESENTE_ESCURO_CID = 'presente-escuro@mimo';
const CADEADO_PNG = readFileSync(new URL('./email-cadeado.png', import.meta.url));
export const CADEADO_CID = 'cadeado@mimo';

// tudo que tem cor fixa vai como imagem: o app do gmail no modo escuro inverte as cores
// de fundos e textos, mas não mexe em imagens. assim os cantos, o cadeado e a logo
// ficam iguais nos dois modos.
const png = (arquivo) => readFileSync(new URL(`./${arquivo}`, import.meta.url));
export const CANTOS = [
  { cid: 'canto-sup-esq@mimo', arquivo: 'email-canto-sup-esq.png', w: 120, h: 72 },
  { cid: 'canto-sup-dir@mimo', arquivo: 'email-canto-sup-dir.png', w: 56, h: 96 },
  { cid: 'canto-inf-esq@mimo', arquivo: 'email-canto-inf-esq.png', w: 64, h: 64 },
  { cid: 'canto-inf-dir@mimo', arquivo: 'email-canto-inf-dir.png', w: 64, h: 64 },
].map((c) => ({ ...c, conteudo: png(c.arquivo) }));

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

// cores do design system (emails não leem variáveis css)
const C = {
  canvas: '#efefed',
  surface: '#f9f9f9',
  ink: '#040404',
  muted: '#5c5c5b',
  line: '#b1b1b1',
  accent: '#e2340d',
  peach: '#ec936a',
  sage: '#cdcdad',
};
// tema escuro do design system
const E = { canvas: '#0b0b0b', surface: '#151515', ink: '#f9f9f9', muted: '#b1b1b1', line: '#3a3a39', accent: '#f2603c' };
const FONTE = "Helvetica,Arial,sans-serif";

/** bloco decorativo de canto (os mesmos blocos arredondados do site), como imagem */
const canto = (i) => {
  const c = CANTOS[i];
  return `<img src="cid:${c.cid}" width="${c.w}" height="${c.h}" alt="" style="display:block;border:0;width:${c.w}px;height:${c.h}px;">`;
};

export function montarEmail({ nomeSorteio, organizador, participante, amigo, local, data, valor, idioma: idiomaPedido }) {
  const idioma = normalizarIdioma(idiomaPedido);
  const tx = txtEmail(idioma);
  const titulo = nomeSorteio || tx.tituloPadrao;
  const nome = participante.nome;
  const nomeAmigo = amigo.nome;
  const detalhes = [];
  if (data) detalhes.push([tx.quando, formatarData(data, idioma)]);
  if (local) detalhes.push([tx.onde, local]);
  if (valor && valor.quantia) detalhes.push([tx.mimo, `${tx.valor[valor.tipo] || ''} ${dinheiro(valor.quantia, idioma)}`.trim()]);

  const linhas = detalhes
    .map(
      ([k, v], i) => `
              <tr>
                <td class="e-muted e-linha" style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}font:400 13px/18px ${FONTE};color:${C.muted};width:92px;">${esc(k)}</td>
                <td class="e-txt e-linha" style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}font:500 15px/22px ${FONTE};color:${C.ink};">${esc(v)}</td>
              </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${idioma === 'pt' ? 'pt-br' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  .e-so-escuro { display: none; }
  /* modo escuro: só vale em quem avisa que está escuro (apple mail, outlook, etc.) */
  @media (prefers-color-scheme: dark) {
    .e-so-claro { display: none !important; }
    .e-so-escuro { display: block !important; }
    body, .e-fundo { background: ${E.canvas} !important; }
    .e-cartao { background: ${E.surface} !important; }
    .e-caixa { background: ${E.canvas} !important; }
    .e-txt { color: ${E.ink} !important; }
    .e-muted { color: ${E.muted} !important; }
    .e-acento { color: ${E.accent} !important; }
    .e-pill { background: ${E.accent} !important; color: #040404 !important; }
    .e-ponto { background: ${E.accent} !important; }
    .e-linha { border-color: ${E.line} !important; }
  }
  @media (max-width: 480px) {
    .presente-cel { width: 64px !important; padding-left: 16px !important; }
    .presente-cel img { width: 60px !important; height: 66px !important; }
    .tirado { font-size: 28px !important; line-height: 34px !important; padding: 12px 20px !important; }
  }
</style>
<title>${esc(tx.assunto(titulo))}</title></head>
<body class="e-fundo" style="margin:0;padding:0;background:${C.canvas};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(tx.subtitulo)} ${esc(tx.voceTirou)} ${esc(nomeAmigo)}</div>
  <table class="e-fundo" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.canvas};">
    <tr><td align="center" style="padding:32px 12px;">
      <table class="e-cartao" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${C.surface};border-radius:24px;">

        <!-- cantos de cima -->
        <tr><td>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td width="120" valign="top">${canto(0)}</td>
            <td>&nbsp;</td>
            <td width="56" valign="top" align="right">${canto(1)}</td>
          </tr></table>
        </td></tr>

        <!-- logo -->
        <tr><td align="center" style="padding:0 24px 8px;">
          <img class="e-so-claro" src="cid:${LOGO_CID}" width="190" height="62" alt="mimmo." style="display:block;border:0;width:190px;height:62px;">
          <div class="e-so-escuro" style="display:none;mso-hide:all;"><img src="cid:${LOGO_ESCURO_CID}" width="190" height="62" alt="mimmo." style="display:block;border:0;width:190px;height:62px;margin:0 auto;"></div>
        </td></tr>

        <!-- nome do sorteio + quem organizou -->
        <tr><td align="center" style="padding:20px 24px 0;">
          <span class="e-caixa e-txt" style="display:inline-block;padding:6px 14px;border-radius:999px;background:${C.canvas};font:500 13px/18px ${FONTE};color:${C.ink};">${esc(titulo)}</span>
          ${organizador ? `<p class="e-muted" style="margin:8px 0 0;font:400 13px/18px ${FONTE};color:${C.muted};">${esc(tx.organizadoPor(organizador))}</p>` : ''}
        </td></tr>

        <!-- saudação -->
        <tr><td align="center" style="padding:24px 24px 0;">
          <p class="e-txt" style="margin:0;font:500 36px/40px ${FONTE};letter-spacing:-1.2px;color:${C.ink};">${esc(tx.oi)} <span class="e-acento" style="color:${C.accent};">${esc(nome)}!</span></p>
          <p class="e-muted" style="margin:10px 0 0;font:400 18px/26px ${FONTE};color:${C.muted};">${esc(tx.subtitulo)}</p>
        </td></tr>

        <!-- quem tirou -->
        <tr><td style="padding:28px 24px 0;">
          <table class="e-caixa" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.canvas};border-radius:24px;">
            <tr>
              <td class="presente-cel" width="112" align="center" valign="middle" style="padding:24px 0 24px 20px;">
                <img class="e-so-claro" src="cid:${PRESENTE_CID}" width="88" height="96" alt="" style="display:block;border:0;width:88px;height:96px;">
                <div class="e-so-escuro" style="display:none;mso-hide:all;"><img src="cid:${PRESENTE_ESCURO_CID}" width="88" height="96" alt="" style="display:block;border:0;width:88px;height:96px;"></div>
              </td>
              <td valign="middle" style="padding:24px 24px 24px 12px;">
                <p class="e-txt" style="margin:0 0 10px;font:500 18px/24px ${FONTE};color:${C.ink};">${esc(tx.voceTirou)}</p>
                <span class="tirado e-pill" style="display:inline-block;padding:14px 26px;border-radius:20px;background:${C.accent};font:500 34px/40px ${FONTE};letter-spacing:-1px;color:${C.ink};">${esc(nomeAmigo)}</span>
              </td>
            </tr>
          </table>
        </td></tr>

        <!-- segredo -->
        <tr><td align="center" style="padding:24px 24px 0;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td width="44" valign="middle">
              <img src="cid:${CADEADO_CID}" width="44" height="44" alt="" style="display:block;border:0;width:44px;height:44px;">
            </td>
            <td class="e-txt" style="padding-left:14px;font:400 16px/22px ${FONTE};color:${C.ink};text-align:left;">${esc(tx.segredo)}</td>
          </tr></table>
        </td></tr>

        ${linhas ? `<!-- detalhes -->
        <tr><td style="padding:28px 32px 0;">
          <p class="e-muted" style="margin:0 0 4px;font:500 11px/14px ${FONTE};letter-spacing:1px;text-transform:uppercase;color:${C.muted};">${esc(tx.detalhes)}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${linhas}
          </table>
        </td></tr>` : ''}

        <!-- divisor -->
        <tr><td style="padding:28px 48px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td class="e-linha" style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td>
            <td width="28" align="center"><div class="e-ponto" style="width:10px;height:10px;border-radius:999px;background:${C.accent};font-size:0;line-height:0;">&nbsp;</div></td>
            <td class="e-linha" style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td>
          </tr></table>
        </td></tr>

        <!-- cantos de baixo -->
        <tr><td style="padding-top:24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td width="64" valign="bottom">${canto(2)}</td>
            <td>&nbsp;</td>
            <td width="64" valign="bottom" align="right">${canto(3)}</td>
          </tr></table>
        </td></tr>
      </table>

      <!-- rodapé -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td class="e-muted" align="center" style="padding:16px 16px 0;font:400 12px/16px ${FONTE};color:${C.muted};">${esc(tx.rodape1)}<br>${esc(tx.rodape2)}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const texto = [
    titulo,
    organizador ? tx.organizadoPor(organizador) : null,
    ``,
    tx.textoTirou(nome, nomeAmigo),
    tx.segredo,
    ``,
    ...detalhes.map(([k, v]) => `${k}: ${v}`),
    detalhes.length ? `` : null,
    `— mimmo.`,
  ].filter((l) => l !== null).join('\n');

  return {
    subject: tx.assunto(titulo),
    html,
    text: texto,
    attachments: [
      { filename: 'mimmo.png', content: LOGO_PNG, cid: LOGO_CID, contentType: 'image/png' },
      { filename: 'presente.png', content: PRESENTE_PNG, cid: PRESENTE_CID, contentType: 'image/png' },
      { filename: 'cadeado.png', content: CADEADO_PNG, cid: CADEADO_CID, contentType: 'image/png' },
      { filename: 'mimmo-escuro.png', content: LOGO_ESCURO_PNG, cid: LOGO_ESCURO_CID, contentType: 'image/png' },
      { filename: 'presente-escuro.png', content: PRESENTE_ESCURO_PNG, cid: PRESENTE_ESCURO_CID, contentType: 'image/png' },
      ...CANTOS.map((c) => ({ filename: c.arquivo, content: c.conteudo, cid: c.cid, contentType: 'image/png' })),
    ],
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
