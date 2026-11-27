import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createApp, emParalelo } from '../lib/app.js';
import { transporteFalso } from './helpers.js';

const pessoas = (n) => Array.from({ length: n }, (_, i) => ({ nome: `P${i}`, email: `p${i}@x.com` }));
const logMudo = { log() {}, error() {} };

/**
 * imita o runtime node da vercel: lê o corpo inteiro antes e expõe `req.body`
 * como um getter que faz o parse (e lança erro se o json for inválido).
 */
function servidorEstiloVercel(handler) {
  return http.createServer(async (req, res) => {
    const partes = [];
    for await (const c of req) partes.push(c);
    const bruto = Buffer.concat(partes).toString();
    let cache;
    Object.defineProperty(req, 'body', {
      configurable: true,
      enumerable: true,
      get() {
        if (cache === undefined) {
          if (!bruto) cache = {};
          else if ((req.headers['content-type'] || '').includes('application/json')) {
            try { cache = JSON.parse(bruto); } catch { throw new Error('Invalid JSON'); }
          } else cache = bruto;
        }
        return cache;
      },
      set(v) { cache = v; },
    });
    handler(req, res);
  });
}

async function subir(server) {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${server.address().port}`;
}

describe('rodando como função da vercel', () => {
  let server;
  let url;
  const transporte = transporteFalso();
  before(async () => {
    server = servidorEstiloVercel(createApp({ criarTransporte: () => transporte, log: logMudo }));
    url = await subir(server);
  });
  after(() => new Promise((r) => server.close(r)));

  const post = (body, headers = { 'Content-Type': 'application/json' }) =>
    fetch(`${url}/api/sorteio`, { method: 'POST', headers, body });

  test('usa o corpo já lido pela vercel e envia os emails', async () => {
    transporte.enviados.length = 0;
    const res = await post(JSON.stringify({ nome: 'Teste', participantes: pessoas(4) }));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, enviados: 4, falhas: [] });
    assert.equal(transporte.enviados.length, 4);
  });

  test('validação funciona igual', async () => {
    const res = await post(JSON.stringify({ nome: 'Teste', participantes: pessoas(2) }));
    assert.equal(res.status, 400);
  });

  test('json inválido vira 400 (o getter da vercel lança erro)', async () => {
    const res = await post('{"participantes": [');
    assert.equal(res.status, 400);
    assert.deepEqual((await res.json()).erros, ['pedido inválido.']);
  });

  test('corpo grande demais vira 413', async () => {
    const res = await post(JSON.stringify({ nome: 'Teste', participantes: pessoas(3), lixo: 'x'.repeat(200_000) }));
    assert.equal(res.status, 413);
  });

  test('rota desconhecida da api responde 404 em json', async () => {
    const res = await fetch(`${url}/api/outra`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).ok, false);
  });
});

describe('envio em paralelo', () => {
  test('emParalelo mantém a ordem e respeita o limite', async () => {
    let ativos = 0;
    let pico = 0;
    const res = await emParalelo([1, 2, 3, 4, 5, 6, 7], 3, async (x) => {
      ativos++; pico = Math.max(pico, ativos);
      await new Promise((r) => setTimeout(r, 15 - x));
      ativos--;
      return x * 10;
    });
    assert.deepEqual(res, [10, 20, 30, 40, 50, 60, 70]);
    assert.equal(pico, 3);
  });

  test('emParalelo com lista vazia', async () => {
    assert.deepEqual(await emParalelo([], 4, async () => 1), []);
  });

  test('envia vários emails ao mesmo tempo (cabe no tempo limite)', async () => {
    const enviados = [];
    const lento = {
      sendMail: async (m) => { await new Promise((r) => setTimeout(r, 100)); enviados.push(m.to); },
      close() { this.fechado = true; },
    };
    const server = http.createServer(createApp({ criarTransporte: () => lento, log: logMudo, simultaneos: 4 }));
    const url = await subir(server);
    try {
      const t0 = Date.now();
      const res = await fetch(`${url}/api/sorteio`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: 'Teste', participantes: pessoas(8) }),
      });
      const ms = Date.now() - t0;
      assert.equal(res.status, 200);
      assert.equal(enviados.length, 8);
      // 8 emails de 100ms, 4 por vez: ~200ms (um por vez levaria 800ms)
      assert.ok(ms < 600, `levou ${ms}ms`);
      assert.ok(lento.fechado, 'fecha as conexões no fim');
    } finally {
      await new Promise((r) => server.close(r));
    }
  });

  test('falhas no meio do paralelo são reportadas na ordem certa', async () => {
    const server = http.createServer(createApp({ criarTransporte: () => transporteFalso({ falharPara: ['p1@x.com', 'p4@x.com'] }), log: logMudo }));
    const url = await subir(server);
    try {
      const res = await fetch(`${url}/api/sorteio`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: 'Teste', participantes: pessoas(6) }),
      });
      assert.deepEqual(await res.json(), { ok: true, enviados: 4, falhas: ['p1@x.com', 'p4@x.com'] });
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
});

describe('arquivos de deploy', () => {
  test('vercel.json é válido e aponta pros lugares certos', () => {
    const cfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
    assert.equal(cfg.outputDirectory, 'public');
    assert.ok(existsSync(new URL('../public/pt-br.html', import.meta.url)));
    assert.ok(existsSync(new URL('../public/en-us.html', import.meta.url)));
    assert.equal(cfg.cleanUrls, true, 'cleanUrls serve /pt-br a partir de pt-br.html');
    assert.equal(cfg.trailingSlash, false);
    for (const arq of Object.keys(cfg.functions)) assert.ok(existsSync(new URL(`../${arq}`, import.meta.url)), arq);
    assert.ok(cfg.functions['api/sorteio.js'].maxDuration <= 60);
  });

  test('api/sorteio.js exporta um handler (req, res)', async () => {
    const mod = await import('../api/sorteio.js');
    assert.equal(typeof mod.default, 'function');
    assert.equal(mod.default.length >= 2, true);
  });

  test('importar server.js não abre porta', async () => {
    const mod = await import('../server.js');
    assert.equal(typeof mod.default, 'function');
    // se tivesse aberto a porta, o processo de teste não terminaria
  });

  test('.env e testes não vão pro deploy', () => {
    const ign = readFileSync(new URL('../.vercelignore', import.meta.url), 'utf8');
    assert.match(ign, /^\.env$/m);
    assert.match(ign, /^test\/$/m);
    assert.match(ign, /^src\/$/m);
  });
});
