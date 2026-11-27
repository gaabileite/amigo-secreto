// gera public/pt-br.html e public/en-us.html a partir de src/pagina.html + public/i18n.js
//
//   npm run paginas
//
// no modelo: {{chave}} vira o texto escapado, {{{chave}}} vira html (pra textos com <b>, <span>).
// rode sempre que mudar o modelo ou os textos. os testes avisam se as páginas ficarem desatualizadas.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TEXTOS, t } from '../public/i18n.js';

const raiz = new URL('../', import.meta.url);

export const PAGINAS = {
  pt: {
    arquivo: 'public/pt-br.html',
    caminho: '/pt-br',
    lang: 'pt-BR',
    ogLocale: 'pt_BR',
    ogImage: '/img/og.png',
    autoraUrl: 'https://gabileite.dev/pt-br',
  },
  en: {
    arquivo: 'public/en-us.html',
    caminho: '/en-us',
    lang: 'en-US',
    ogLocale: 'en_US',
    ogImage: '/img/og-en.png',
    autoraUrl: 'https://gabileite.dev/en-us',
  },
};

const AVISO = 'gerado por scripts/gerar-paginas.js a partir de src/pagina.html. não edite aqui: rode npm run paginas';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** variáveis da página que não estão no dicionário */
function variaveisDaPagina(idioma) {
  const p = PAGINAS[idioma];
  return {
    aviso: AVISO,
    'pagina.lang': p.lang,
    'pagina.caminho': p.caminho,
    'pagina.ogLocale': p.ogLocale,
    'pagina.ogImage': p.ogImage,
    'pagina.autoraUrl': p.autoraUrl,
    'pagina.contadorInicial': t(idioma, 'galera.contador', { n: 0, falta: 3 }),
    // marcação crua: só o idioma atual ganha aria-current
    'pagina.atualPt': idioma === 'pt' ? ' aria-current="page"' : '',
    'pagina.atualEn': idioma === 'en' ? ' aria-current="page"' : '',
  };
}

/** monta o html de um idioma. lança erro se o modelo pedir uma chave que não existe */
export function gerarPagina(idioma, modelo = readFileSync(new URL('src/pagina.html', raiz), 'utf8')) {
  const extras = variaveisDaPagina(idioma);
  const valor = (chave) => {
    if (chave in extras) return extras[chave];
    if (!(chave in TEXTOS[idioma])) throw new Error(`chave "${chave}" não existe em ${idioma}`);
    return t(idioma, chave);
  };
  return modelo
    .replace(/\{\{\{\s*([\w.]+)\s*\}\}\}/g, (_, k) => valor(k))
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => (k.startsWith('pagina.atual') ? valor(k) : esc(valor(k))));
}

export function gerarTodas() {
  return Object.entries(PAGINAS).map(([idioma, p]) => ({ idioma, arquivo: p.arquivo, html: gerarPagina(idioma) }));
}

// executado direto: grava os arquivos
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { arquivo, html } of gerarTodas()) {
    writeFileSync(new URL(arquivo, raiz), html);
    console.log(`gerado ${arquivo}`);
  }
}
