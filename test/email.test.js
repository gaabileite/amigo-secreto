import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { montarEmail, criarTransporte, LOGO_CID } from '../lib/email.js';

const base = {
  nomeSorteio: 'Natal da Firma',
  participante: { nome: 'Ana', email: 'ana@x.com' },
  amigo: { nome: 'Bruno', email: 'bruno@x.com' },
  local: '',
  data: '',
  valor: null,
};

describe('montarEmail', () => {
  test('assunto e saudação em minúsculas', () => {
    const { subject, text, html } = montarEmail(base);
    assert.match(subject, /natal da firma: seu amigo secreto chegou/);
    assert.match(text, /oi, ana! o sorteio rolou e você tirou: bruno/);
    assert.match(html, /oi, ana!/);
    assert.match(html, />bruno</);
  });

  test('sem nome do sorteio usa "amigo secreto"', () => {
    assert.match(montarEmail({ ...base, nomeSorteio: '' }).subject, /amigo secreto: seu amigo secreto chegou/);
  });

  test('não revela outros participantes', () => {
    const { html, text } = montarEmail(base);
    assert.ok(!html.includes('bruno@x.com') && !text.includes('bruno@x.com'));
  });

  test('escapa html dos nomes (evita injeção)', () => {
    const { html } = montarEmail({ ...base, amigo: { nome: '<script>alert(1)</script>' }, local: '<b>x</b>' });
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(!html.includes('<b>x</b>'));
  });

  test('sem detalhes opcionais não mostra a tabela', () => {
    const { text } = montarEmail(base);
    assert.ok(!/quando:|onde:|o mimo:/.test(text));
  });

  test('mostra local, data com hora e valor', () => {
    const { text, html } = montarEmail({ ...base, local: 'Casa da vó', data: '2026-12-24T19:30', valor: { tipo: 'limite', quantia: 80 } });
    assert.match(text, /onde: Casa da vó/);
    assert.match(text, /quando: quinta-feira, 24 de dezembro, às 19:30/);
    assert.match(text, /o mimo: até R\$\s?80,00/);
    assert.match(html, /quinta-feira, 24 de dezembro/);
  });

  test('data sem hora', () => {
    assert.match(montarEmail({ ...base, data: '2026-12-25' }).text, /quando: sexta-feira, 25 de dezembro\n/);
  });

  test('texto de cada tipo de valor', () => {
    const t = (tipo) => montarEmail({ ...base, valor: { tipo, quantia: 50 } }).text;
    assert.match(t('limite'), /o mimo: até R\$/);
    assert.match(t('minimo'), /o mimo: a partir de R\$/);
    assert.match(t('aproximado'), /o mimo: por volta de R\$/);
  });

  test('html é um documento completo com a marca', () => {
    const { html } = montarEmail(base);
    assert.match(html, /^<!doctype html>/);
    assert.ok(html.includes(`src="cid:${LOGO_CID}"`));
    assert.match(html, /alt="mimmo\."/);
  });

  test('rodapé e assinatura com a marca mimmo.', () => {
    const { html, text } = montarEmail(base);
    assert.match(html, /enviado por mimmo\./);
    assert.match(text, /— mimmo\.$/);
    assert.match(montarEmail({ ...base, idioma: 'en' }).html, /sent by mimmo\./);
  });

  test('anexa a logo em png referenciada no html', () => {
    const { attachments } = montarEmail(base);
    assert.equal(attachments.length, 1);
    assert.equal(attachments[0].cid, LOGO_CID);
    assert.equal(attachments[0].contentType, 'image/png');
    // assinatura de arquivo png
    assert.deepEqual([...attachments[0].content.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  });
});

describe('criarTransporte', () => {
  const salvo = { ...process.env };
  afterEach(() => {
    for (const k of ['MAIL_DRY_RUN', 'GMAIL_USER', 'GMAIL_APP_PASSWORD']) {
      if (salvo[k] === undefined) delete process.env[k];
      else process.env[k] = salvo[k];
    }
  });

  test('sem credenciais retorna null', () => {
    delete process.env.MAIL_DRY_RUN;
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    assert.equal(criarTransporte(), null);
  });

  test('em dry-run gera o email sem enviar', async () => {
    process.env.MAIL_DRY_RUN = '1';
    const t = criarTransporte();
    const info = await t.sendMail({ from: 'a@x.com', to: 'b@x.com', subject: 'oi', text: 'teste' });
    const msg = JSON.parse(info.message);
    assert.equal(msg.to[0].address, 'b@x.com');
    assert.equal(msg.subject, 'oi');
  });

  test('com credenciais cria transporte do gmail (sem espaços na senha)', () => {
    delete process.env.MAIL_DRY_RUN;
    process.env.GMAIL_USER = 'mimo@x.com';
    process.env.GMAIL_APP_PASSWORD = 'abcd efgh ijkl mnop';
    const t = criarTransporte();
    assert.ok(t);
    assert.equal(t.options.auth.pass, 'abcdefghijklmnop');
    assert.equal(t.options.auth.user, 'mimo@x.com');
  });
});

describe('montarEmail em inglês', () => {
  const en = { ...base, idioma: 'en' };

  test('assunto, saudação e segredo em inglês', () => {
    const { subject, text, html } = montarEmail(en);
    assert.match(subject, /natal da firma: your secret santa match is here/);
    assert.match(text, /hi, ana! the names are drawn and you got: bruno/);
    assert.match(text, /keep it a secret, ok\?/);
    assert.match(html, /<html lang="en">/);
    assert.ok(!/você|sorteio rolou|guarda segredo/.test(html));
  });

  test('sem nome do sorteio usa "secret santa"', () => {
    assert.match(montarEmail({ ...en, nomeSorteio: '' }).subject, /secret santa: your secret santa match is here/);
  });

  test('data em inglês com hora de 12h', () => {
    assert.match(montarEmail({ ...en, data: '2026-12-24T19:30' }).text, /when: thursday, december 24, at 7:30 pm/);
    assert.match(montarEmail({ ...en, data: '2026-12-24T09:05' }).text, /at 9:05 am/);
    assert.match(montarEmail({ ...en, data: '2026-12-24T00:15' }).text, /at 12:15 am/);
    assert.match(montarEmail({ ...en, data: '2026-12-24T12:00' }).text, /at 12:00 pm/);
  });

  test('valor em dólar', () => {
    const t = (tipo) => montarEmail({ ...en, valor: { tipo, quantia: 50 } }).text;
    assert.match(t('limite'), /the gift: up to \$50\.00/);
    assert.match(t('minimo'), /the gift: at least \$50\.00/);
    assert.match(t('aproximado'), /the gift: around \$50\.00/);
  });

  test('rodapé em inglês', () => {
    assert.match(montarEmail(en).html, /nobody \(not even the organizer\) saw the results/);
  });

  test('idioma desconhecido cai pro português', () => {
    assert.match(montarEmail({ ...base, idioma: 'de' }).text, /você tirou: bruno/);
  });
});

describe('quem organizou no email', () => {
  test('aparece quando informado', () => {
    assert.match(montarEmail({ ...base, organizador: 'Gabi' }).text, /quem organizou: Gabi/);
    assert.match(montarEmail({ ...base, organizador: 'Gabi', idioma: 'en' }).text, /hosted by: Gabi/);
  });
  test('some quando não informado', () => {
    assert.ok(!/quem organizou/.test(montarEmail(base).text));
  });
  test('é escapado no html', () => {
    const { html } = montarEmail({ ...base, organizador: '<img src=x>' });
    assert.ok(!html.includes('<img src=x>'));
  });
});
