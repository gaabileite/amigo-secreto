import { createApp } from '../lib/app.js';

/** transporte falso que guarda os emails em memória */
export function transporteFalso({ falharPara = [] } = {}) {
  const enviados = [];
  return {
    enviados,
    sendMail: async (msg) => {
      if (falharPara === '*' || falharPara.includes(msg.to)) throw new Error('smtp fora do ar');
      enviados.push(msg);
      return { messageId: String(enviados.length) };
    },
  };
}

const logMudo = { log() {}, error() {} };

/** sobe o app numa porta livre */
export async function subirApp(opts = {}) {
  const transporte = 'transporte' in opts ? opts.transporte : transporteFalso(opts);
  const app = createApp({ criarTransporte: () => transporte, log: logMudo, ...opts.deps });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    url,
    transporte,
    fechar: () => new Promise((r) => server.close(r)),
    // o nome do sorteio é obrigatório: se o teste não mandar, usa um padrão (pra testar a falta, mande nome: '')
    post: (body, headers = { 'Content-Type': 'application/json' }) =>
      fetch(`${url}/api/sorteio`, {
        method: 'POST',
        headers,
        body: typeof body === 'string' ? body : JSON.stringify({ nome: 'Teste', ...body }),
      }),
  };
}

/** extrai o nome de quem a pessoa tirou a partir do texto do email */
export const quemTirou = (msg) => msg.text.match(/você tirou: (.+)/)[1].toLowerCase();
