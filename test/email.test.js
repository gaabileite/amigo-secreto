import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  montarEmail, criarTransporte, LOGO_CID, PRESENTE_CID, CADEADO_CID, CANTOS, LOGO_ESCURO_CID, PRESENTE_ESCURO_CID,
} from '../lib/email.js';

const base = {
  nomeSorteio: 'Natal da Firma',
  participante: { nome: 'Gabriela', email: 'gabi@x.com' },
  amigo: { nome: 'Lucas', email: 'lucas@x.com' },
  local: '',
  data: '',
  valor: null,
};

describe('montarEmail', () => {
  test('assunto: nome do sorteio + resultado', () => {
    assert.equal(montarEmail(base).subject, 'Natal da Firma · resultado do amigo secreto');
  });

  test('assunto sem emoji (ajuda a não cair no spam)', () => {
    assert.ok(!/\p{Extended_Pictographic}/u.test(montarEmail(base).subject));
  });

  test('saudação com o nome de quem recebe, como foi digitado', () => {
    const { html, text } = montarEmail(base);
    assert.match(html, /oi, <span class="e-acento" style="color:#e2340d;">Gabriela!<\/span>/);
    assert.match(text, /oi, Gabriela! o seu amigo secreto foi sorteado\. você tirou: Lucas/);
  });

  test('mostra quem foi tirado no destaque', () => {
    const { html } = montarEmail(base);
    assert.match(html, /você tirou:<\/p>\s*<span[^>]*background:#e2340d[^>]*>Lucas<\/span>/);
  });

  test('mostra o nome do sorteio', () => {
    const { html, text } = montarEmail(base);
    assert.match(html, />Natal da Firma<\/span>/);
    assert.match(text, /^Natal da Firma\n/);
  });

  test('mostra quem organizou, quando informado', () => {
    const com = montarEmail({ ...base, organizador: 'Gabi' });
    assert.match(com.html, /organizado por Gabi/);
    assert.match(com.text, /^Natal da Firma\norganizado por Gabi\n/);
    assert.ok(!/organizado por/.test(montarEmail(base).html));
  });

  test('texto do segredo, sem a despedida "boas ideias"', () => {
    const { html, text } = montarEmail(base);
    for (const t of [html, text]) {
      assert.match(t, /shhh! guarda segredo até a revelação, combinado\?/);
      assert.ok(!/boas ideias/.test(t));
    }
  });

  test('modo escuro avisado (apple mail, outlook): troca logo e presente por versões com detalhes claros', () => {
    const { html } = montarEmail(base);
    assert.match(html, /<meta name="color-scheme" content="light dark">/);
    assert.match(html, /@media \(prefers-color-scheme: dark\)[\s\S]*\.e-so-claro \{ display: none !important; \}[\s\S]*\.e-so-escuro \{ display: block !important; \}/);
    // versão clara aparece por padrão; a escura começa escondida (inclusive no gmail, que ignora o modo escuro)
    assert.match(html, /<img class="e-so-claro" src="cid:logo@mimo"/);
    assert.match(html, /<div class="e-so-escuro" style="display:none;mso-hide:all;"><img src="cid:logo-escuro@mimo"/);
    assert.match(html, /<img class="e-so-claro" src="cid:presente@mimo"/);
    assert.match(html, /<div class="e-so-escuro" style="display:none;mso-hide:all;"><img src="cid:presente-escuro@mimo"/);
    // cores escuras do design system
    for (const cor of ['#0b0b0b', '#151515', '#f9f9f9', '#f2603c']) assert.ok(html.includes(cor), cor);
  });

  test('modo escuro: blocos de cor fixa são imagens, não fundos que o gmail inverte', () => {
    const { html } = montarEmail(base);
    // nenhum bloco colorido feito com background (sobrou só o ponto do divisor e o destaque do nome)
    for (const cor of ['#ec936a', '#cdcdad']) assert.ok(!html.includes(`background:${cor}`), cor);
    for (const c of CANTOS) assert.ok(html.includes(`src="cid:${c.cid}"`), c.cid);
    assert.match(html, /src="cid:cadeado@mimo" width="44" height="44"/);
  });

  test('preview do email (texto que aparece na lista da caixa de entrada)', () => {
    assert.match(montarEmail(base).html, /<div style="display:none[^"]*">o seu amigo secreto foi sorteado! você tirou: Lucas<\/div>/);
  });

  test('sem nome do sorteio usa "amigo secreto"', () => {
    assert.equal(montarEmail({ ...base, nomeSorteio: '' }).subject, 'amigo secreto · resultado do amigo secreto');
  });

  test('não revela outros participantes', () => {
    const { html, text } = montarEmail(base);
    assert.ok(!html.includes('lucas@x.com') && !text.includes('lucas@x.com'));
  });

  test('escapa html de tudo que a pessoa digita (evita injeção)', () => {
    const { html } = montarEmail({
      ...base,
      nomeSorteio: '<b>x</b>',
      organizador: '<img src=x>',
      participante: { nome: '<i>a</i>' },
      amigo: { nome: '<script>alert(1)</script>' },
      local: '<u>y</u>',
    });
    assert.ok(!/<script>|<img src=x>|<b>x<\/b>|<i>a<\/i>|<u>y<\/u>/.test(html));
    assert.ok(html.includes('&lt;script&gt;'));
  });

  test('sem detalhes opcionais não mostra a seção de detalhes', () => {
    const { html, text } = montarEmail(base);
    assert.ok(!/detalhes do rolê/.test(html));
    assert.ok(!/quando:|onde:|o mimo:/.test(text));
  });

  test('mostra local, data com hora e valor', () => {
    const { text, html } = montarEmail({ ...base, local: 'Casa da vó', data: '2026-12-24T19:30', valor: { tipo: 'limite', quantia: 80 } });
    assert.match(html, /detalhes do rolê/);
    assert.match(text, /onde: Casa da vó/);
    assert.match(text, /quando: quinta-feira, 24 de dezembro, às 19:30/);
    assert.match(text, /o mimo: até R\$\s?80,00/);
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

  test('html completo, com as cores do design system e rodapé da marca', () => {
    const { html } = montarEmail(base);
    assert.match(html, /^<!doctype html>/);
    assert.match(html, /<html lang="pt-br">/);
    for (const cor of ['#efefed', '#f9f9f9', '#040404', '#e2340d']) assert.ok(html.includes(cor), cor);
    assert.match(html, /enviado por mimmo\./);
    assert.match(montarEmail(base).text, /— mimmo\.$/);
  });

  test('anexa logo, presente, cadeado e cantos, todos referenciados no html', () => {
    const { html, attachments } = montarEmail(base);
    assert.deepEqual(attachments.map((a) => a.cid), [
      LOGO_CID, PRESENTE_CID, CADEADO_CID, LOGO_ESCURO_CID, PRESENTE_ESCURO_CID, ...CANTOS.map((c) => c.cid),
    ]);
    for (const a of attachments) {
      assert.ok(html.includes(`src="cid:${a.cid}"`), a.cid);
      assert.equal(a.contentType, 'image/png');
      assert.deepEqual([...a.content.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], `${a.filename} é png`);
    }
    assert.match(html, /alt="mimmo\."/);
  });
});

describe('montarEmail em inglês', () => {
  const en = { ...base, idioma: 'en', nomeSorteio: 'Office Party' };

  test('assunto, saudação e segredo em inglês', () => {
    const { subject, text, html } = montarEmail(en);
    assert.equal(subject, 'Office Party · secret santa results');
    assert.match(text, /hi, Gabriela! your secret santa match is in\. you got: Lucas/);
    assert.match(text, /shhh! keep it a secret until the big reveal, ok\?/);
    assert.match(html, /<html lang="en">/);
    assert.ok(!/você|sorteado|guarda segredo|boas ideias|happy gifting/.test(html));
  });

  test('quem organizou em inglês', () => {
    assert.match(montarEmail({ ...en, organizador: 'Gabi' }).html, /hosted by Gabi/);
  });

  test('sem nome do sorteio usa "secret santa"', () => {
    assert.equal(montarEmail({ ...en, nomeSorteio: '' }).subject, 'secret santa · secret santa results');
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

  test('detalhes e rodapé em inglês', () => {
    const { html } = montarEmail({ ...en, local: 'x' });
    assert.match(html, /party details/);
    assert.match(html, /nobody \(not even the organizer\) saw the results/);
  });

  test('idioma desconhecido cai pro português', () => {
    assert.match(montarEmail({ ...base, idioma: 'de' }).text, /você tirou: Lucas/);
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
