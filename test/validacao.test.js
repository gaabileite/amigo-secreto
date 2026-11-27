import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validar, EMAIL_RE, MAX_PARTICIPANTES } from '../lib/validacao.js';

const tres = () => [
  { nome: 'Ana', email: 'ana@x.com' },
  { nome: 'Bia', email: 'bia@x.com' },
  { nome: 'Caio', email: 'caio@x.com' },
];

describe('EMAIL_RE', () => {
  for (const ok of ['a@b.co', 'nome.sobrenome@empresa.com.br', 'x+tag@gmail.com'])
    test(`aceita ${ok}`, () => assert.ok(EMAIL_RE.test(ok)));
  for (const ruim of ['', 'ana', 'ana@', '@x.com', 'ana@x', 'ana @x.com', 'ana@x .com'])
    test(`recusa "${ruim}"`, () => assert.ok(!EMAIL_RE.test(ruim)));
});

describe('validar', () => {
  test('dados mínimos válidos', () => {
    const { erros, dados } = validar({ nome: 'Natal', participantes: tres() });
    assert.deepEqual(erros, []);
    assert.equal(dados.participantes.length, 3);
    assert.equal(dados.valor, null);
    assert.equal(dados.data, '');
  });

  test('corpo vazio ou nulo', () => {
    assert.ok(validar(undefined).erros.includes('precisa de pelo menos 3 pessoas pro sorteio.'));
    assert.ok(validar(null).erros.length > 0);
    assert.ok(validar({}).erros.length > 0);
  });

  test('menos de 3 pessoas', () => {
    const { erros } = validar({ nome: 'Natal', participantes: tres().slice(0, 2) });
    assert.ok(erros.includes('precisa de pelo menos 3 pessoas pro sorteio.'));
  });

  test('participantes que não é array', () => {
    assert.ok(validar({ nome: 'Natal', participantes: 'ana' }).erros.length > 0);
  });

  test('mais que o máximo de pessoas', () => {
    const muitos = Array.from({ length: MAX_PARTICIPANTES + 1 }, (_, i) => ({ nome: `p${i}`, email: `p${i}@x.com` }));
    assert.ok(validar({ nome: 'Natal', participantes: muitos }).erros.some((e) => e.includes('no máximo')));
  });

  test('normaliza espaços e caixa do email', () => {
    const p = tres();
    p[0] = { nome: '  Ana  ', email: '  ANA@X.COM ' };
    const { erros, dados } = validar({ nome: 'Natal', participantes: p });
    assert.deepEqual(erros, []);
    assert.deepEqual(dados.participantes[0], { nome: 'Ana', email: 'ana@x.com' });
  });

  test('corta nomes muito longos', () => {
    const p = tres();
    p[0].nome = 'a'.repeat(500);
    assert.equal(validar({ nome: 'Natal', participantes: p }).dados.participantes[0].nome.length, 60);
  });

  test('falta o nome', () => {
    const p = tres();
    p[1].nome = '   ';
    assert.ok(validar({ nome: 'Natal', participantes: p }).erros.includes('falta o nome da pessoa 2.'));
  });

  test('falta o email', () => {
    const p = tres();
    p[1].email = '';
    assert.ok(validar({ nome: 'Natal', participantes: p }).erros.includes('falta o email de Bia.'));
  });

  test('email inválido', () => {
    const p = tres();
    p[2].email = 'caio@';
    assert.ok(validar({ nome: 'Natal', participantes: p }).erros.includes('email inválido: Caio.'));
  });

  test('email repetido (mesmo com caixa diferente) aparece uma vez', () => {
    const p = [...tres(), { nome: 'Ana 2', email: 'ANA@x.com' }, { nome: 'Ana 3', email: 'ana@x.com' }];
    const erros = validar({ nome: 'Natal', participantes: p }).erros.filter((e) => e.startsWith('email repetido'));
    assert.deepEqual(erros, ['email repetido: ana@x.com.']);
  });

  test('restrição válida passa adiante', () => {
    const p = [...tres(), { nome: 'Duda', email: 'duda@x.com' }];
    const { erros, dados } = validar({ nome: 'Natal', participantes: p, restricoes: [[0, 1], ['2', '3']] });
    assert.deepEqual(erros, []);
    assert.deepEqual(dados.restricoes, [[0, 1], [2, 3]]);
  });

  test('restrição fora da lista', () => {
    for (const r of [[0, 3], [-1, 0], [0, 1.5], ['x', 1], null]) {
      assert.ok(validar({ nome: 'Natal', participantes: tres(), restricoes: [r] }).erros.some((e) => e.includes('regrinha')), JSON.stringify(r));
    }
  });

  test('restrição com a mesma pessoa', () => {
    assert.ok(validar({ nome: 'Natal', participantes: tres(), restricoes: [[1, 1]] }).erros.includes('uma regrinha precisa de duas pessoas diferentes.'));
  });

  test('valor do presente: tipos', () => {
    for (const tipo of ['limite', 'minimo', 'aproximado']) {
      assert.deepEqual(validar({ nome: 'Natal', participantes: tres(), valor: { tipo, quantia: 50 } }).dados.valor, { tipo, quantia: 50 });
    }
  });

  test('valor com tipo desconhecido vira aproximado', () => {
    assert.equal(validar({ nome: 'Natal', participantes: tres(), valor: { tipo: 'hack', quantia: '30' } }).dados.valor.tipo, 'aproximado');
  });

  test('valor vazio é ignorado', () => {
    assert.equal(validar({ nome: 'Natal', participantes: tres(), valor: { tipo: 'limite', quantia: '' } }).dados.valor, null);
  });

  test('valor inválido', () => {
    for (const quantia of [0, -10, 'abc', 2_000_000]) {
      assert.ok(validar({ nome: 'Natal', participantes: tres(), valor: { tipo: 'limite', quantia } }).erros.includes('valor do presente inválido.'), String(quantia));
    }
  });

  test('data com e sem hora', () => {
    assert.equal(validar({ nome: 'Natal', participantes: tres(), data: '2026-12-24' }).dados.data, '2026-12-24');
    assert.equal(validar({ nome: 'Natal', participantes: tres(), data: '2026-12-24T19:30' }).dados.data, '2026-12-24T19:30');
  });

  test('data inválida', () => {
    for (const data of ['24/12/2026', 'amanhã', '2026-13-45']) {
      assert.ok(validar({ nome: 'Natal', participantes: tres(), data }).erros.includes('data inválida.'), data);
    }
  });

  test('local e nome do sorteio são aparados e limitados', () => {
    const { dados } = validar({ nome: 'Natal', participantes: tres(), nome: '  Natal  ', local: ' x'.repeat(200) });
    assert.equal(dados.nomeSorteio, 'Natal');
    assert.ok(dados.local.length <= 140);
  });
});

describe('validar em inglês', () => {
  const en = (extra) => validar({ idioma: 'en', nome: 'Office', ...extra });

  test('guarda o idioma nos dados (padrão pt)', () => {
    assert.equal(validar({ nome: 'Natal', participantes: tres() }).dados.idioma, 'pt');
    assert.equal(en({ participantes: tres() }).dados.idioma, 'en');
    assert.equal(validar({ idioma: 'zz', nome: 'x', participantes: tres() }).dados.idioma, 'pt');
  });

  test('mensagens em inglês', () => {
    const p = [{ nome: '', email: 'a@x.com' }, { nome: 'Bia', email: '' }, { nome: 'Caio', email: 'c@' }, { nome: 'D', email: 'a@x.com' }];
    const { erros } = en({ participantes: p, restricoes: [[0, 9], [1, 1]], valor: { quantia: -1 }, data: 'ontem' });
    for (const esperado of [
      'person 1 is missing a name.',
      'Bia is missing an email.',
      'invalid email: Caio.',
      'duplicate email: a@x.com.',
      'a rule points to someone who isn’t on the list.',
      'a rule needs two different people.',
      'invalid gift budget.',
      'invalid date.',
    ]) assert.ok(erros.includes(esperado), `faltou: ${esperado}\nveio: ${erros.join(' | ')}`);
  });

  test('mínimo de pessoas em inglês', () => {
    assert.ok(en({ participantes: [] }).erros.includes('you need at least 3 people for the draw.'));
  });
});

describe('nome do sorteio e quem organizou', () => {
  test('nome do sorteio é obrigatório', () => {
    for (const nome of [undefined, '', '   ']) {
      assert.ok(validar({ nome, participantes: tres() }).erros.includes('falta dar um nome pro amigo secreto.'), String(nome));
    }
    assert.ok(validar({ idioma: 'en', participantes: tres() }).erros.includes('your secret santa needs a name.'));
  });

  test('quem organizou é opcional, aparado e limitado', () => {
    assert.equal(validar({ nome: 'x', participantes: tres() }).dados.organizador, '');
    assert.equal(validar({ nome: 'x', organizador: '  Gabi  ', participantes: tres() }).dados.organizador, 'Gabi');
    assert.equal(validar({ nome: 'x', organizador: 'g'.repeat(300), participantes: tres() }).dados.organizador.length, 60);
    assert.deepEqual(validar({ nome: 'x', organizador: 'Gabi', participantes: tres() }).erros, []);
  });
});
