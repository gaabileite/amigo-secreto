// textos da interface em português e inglês.
// valores podem ser texto (com {variáveis}) ou funções (pra plural).

export const IDIOMAS = ['pt', 'en'];
export const PADRAO = 'pt';

export const TEXTOS = {
  pt: {
    'meta.title': 'mimmo. - amigo secreto',
    'meta.description': 'sorteio de amigo secreto online e grátis, em 1 minuto. sem cadastro: cada pessoa recebe no email quem tirou.',
    'nav.home': 'mimmo. início',
    'nav.tag1': 'sem cadastro',
    'nav.tag2': 'grátis',
    'nav.tag3': 'secreto de verdade',
    'nav.autora': 'conhecer quem fez o mimmo. (abre em outra aba)',
    'nav.idioma': 'idioma',

    'hero.titulo': 'sorteia, embrulha, surpreende.',
    'hero.w1': 'sorteia,',
    'hero.w2': 'embrulha,',
    'hero.w3': 'surpreende.',
    'hero.eyebrow': 'sorteio de amigo secreto online',
    'hero.sub': 'organiza o amigo secreto da galera em 1 minuto: a gente sorteia e manda no email de cada um quem tirou. ninguém vê o resultado — nem você.',
    'hero.cta': 'bora começar ↓',

    'steps.label': 'como funciona',
    'steps.1': 'coloca nome e email de cada pessoa',
    'steps.2': 'define as regrinhas, se quiser',
    'steps.3': 'sorteia e cada um recebe o seu por email',

    'opcional': 'opcional',
    'nome.titulo': 'dá um nome pro amigo secreto',
    'nome.placeholder': 'ex.: natal da firma, amigas da facul…',
    'nome.obrigatorio': 'obrigatório',
    'organizador.label': 'seu nome',
    'organizador.placeholder': 'pra galera saber quem organizou',

    'galera.titulo': 'quem vai participar',
    'galera.hint': 'mínimo de 3 pessoas. só precisa de nome e email.',
    'galera.add': '+ adicionar pessoa',
    'galera.nome': 'nome',
    'galera.email': 'email@exemplo.com',
    'galera.nomeAria': 'nome da pessoa {n}',
    'galera.emailAria': 'email da pessoa {n}',
    'galera.remover': 'remover pessoa',
    'galera.contador': ({ n, falta }) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}${falta > 0 ? ` · faltam ${falta}` : ' ✓'}`,

    'regras.titulo': 'regrinhas',
    'regras.hint': 'casal, irmãos, quem já se tirou ano passado… escolhe duas pessoas que não podem se tirar.',
    'regras.escolhe': 'escolhe alguém',
    'regras.a': 'primeira pessoa',
    'regras.b': 'segunda pessoa',
    'regras.add': 'adicionar',
    'regras.item': '<b>{a}</b> não tira <b>{b}</b> (e vice-versa)',
    'regras.remover': 'remover regra',

    'role.titulo': 'o rolê',
    'role.onde': 'onde',
    'role.ondePlaceholder': 'ex.: casa da vó, rua das flores 123',
    'role.dia': 'dia',
    'role.hora': 'hora',

    'mimo.titulo': 'quanto vale o mimo',
    'mimo.tipos': 'tipo de valor',
    'mimo.limite': 'no máximo',
    'mimo.minimo': 'no mínimo',
    'mimo.aproximado': 'mais ou menos',
    'mimo.moeda': 'r$',
    'mimo.valorAria': 'valor do presente em reais',

    'resumo.eyebrow': 'resumo',
    'resumo.tituloPadrao': 'seu amigo secreto',
    'resumo.pessoas': 'pessoas na roda',
    'resumo.organizador': 'quem organiza',
    'resumo.regras': 'regrinhas',
    'resumo.quando': 'quando',
    'resumo.onde': 'onde',
    'resumo.mimo': 'o mimo',
    'resumo.pre.limite': 'até',
    'resumo.pre.minimo': 'a partir de',
    'resumo.pre.aproximado': '~',
    'resumo.sortear': 'realizar sorteio',
    'resumo.sorteando': 'sorteando',
    'resumo.nota': 'cada pessoa recebe um email de <b>mimo.sorteio@gmail.com</b> com quem tirou.',

    'pronto.eyebrow': 'sorteio feito',
    'pronto.titulo': 'pronto, tá <span class="accent">sorteado.</span>',
    'pronto.msg': ({ titulo, n }) => `${titulo} rolou e ${n} ${n === 1 ? 'pessoa recebeu' : 'pessoas receberam'} o email com quem tirou. agora é só esperar o dia da troca.`,
    'pronto.tituloPadrao': 'o sorteio',
    'pronto.falhas': 'não conseguimos enviar para: {lista}. confere esses emails.',
    'pronto.novo': 'fazer outro sorteio',
    'pronto.spamTitulo': 'avisa a galera: olhem o spam!',
    'pronto.spam': 'às vezes o email cai no spam ou em promoções. se cair, é só abrir e marcar “não é spam” — assim os próximos chegam direitinho na caixa de entrada.',

    'foot.frase': 'amigo secreto online, sem cadastro. feito pra quem ama dar presente (e receber também).',

    'erro.servidor': 'algo deu errado. tenta de novo?',
    'erro.conexao': 'sem conexão com o servidor. tenta de novo?',
    'erro.valorForm': 'o valor do presente está inválido.',
    'erro.dataForm': 'confere a data do evento.',
    'erro.nomeForm': 'falta dar um nome pro amigo secreto.',

    // regras de validação (public/regras.js)
    'v.faltaNome': 'falta o nome',
    'v.faltaNomeSorteio': 'dá um nome pro amigo secreto',
    'v.faltaEmail': 'falta o email',
    'v.emailInvalido': 'email inválido',
    'v.emailRepetido': 'email repetido',
    'v.regraDuas': 'escolhe as duas pessoas',
    'v.regraDiferentes': 'escolhe duas pessoas diferentes',
    'v.regraExiste': 'essa regrinha já existe',
    'v.valorInvalido': 'valor inválido',
    'v.valorAlto': 'valor alto demais',
    'v.dataInvalida': 'data inválida',
    'v.dataPassou': 'essa data já passou',
    'v.faltamPessoas': ({ falta, min }) => `${falta === 1 ? 'falta 1 pessoa' : `faltam ${falta} pessoas`} pra completar o mínimo de ${min}.`,
    'v.ajustes': ({ n }) => `${n} ${n === 1 ? 'pessoa precisa' : 'pessoas precisam'} de ajuste na lista.`,
  },

  en: {
    'meta.title': 'mimmo. - secret santa',
    'meta.description': 'free online secret santa generator. draw names in 1 minute, no sign-up: everyone gets their match by email.',
    'nav.home': 'mimmo. home',
    'nav.tag1': 'no sign-up',
    'nav.tag2': 'free',
    'nav.tag3': 'actually secret',
    'nav.autora': 'meet the maker of mimmo. (opens in a new tab)',
    'nav.idioma': 'language',

    'hero.titulo': 'draw, wrap, surprise.',
    'hero.w1': 'draw,',
    'hero.w2': 'wrap,',
    'hero.w3': 'surprise.',
    'hero.eyebrow': 'online secret santa generator',
    'hero.sub': 'run your secret santa in 1 minute: we draw the names and email everyone their match. nobody sees the results — not even you.',
    'hero.cta': 'let’s go ↓',

    'steps.label': 'how it works',
    'steps.1': 'add everyone’s name and email',
    'steps.2': 'set some ground rules, if you want',
    'steps.3': 'draw, and everyone gets their match by email',

    'opcional': 'optional',
    'nome.titulo': 'name your secret santa',
    'nome.placeholder': 'e.g. office holiday party, college besties…',
    'nome.obrigatorio': 'required',
    'organizador.label': 'your name',
    'organizador.placeholder': 'so everyone knows who’s hosting',

    'galera.titulo': 'who’s in',
    'galera.hint': 'at least 3 people. just a name and an email.',
    'galera.add': '+ add person',
    'galera.nome': 'name',
    'galera.email': 'email@example.com',
    'galera.nomeAria': 'name of person {n}',
    'galera.emailAria': 'email of person {n}',
    'galera.remover': 'remove person',
    'galera.contador': ({ n, falta }) => `${n} ${n === 1 ? 'person' : 'people'}${falta > 0 ? ` · ${falta} to go` : ' ✓'}`,

    'regras.titulo': 'ground rules',
    'regras.hint': 'couples, siblings, last year’s match… pick two people who can’t draw each other.',
    'regras.escolhe': 'pick someone',
    'regras.a': 'first person',
    'regras.b': 'second person',
    'regras.add': 'add',
    'regras.item': '<b>{a}</b> can’t draw <b>{b}</b> (and vice versa)',
    'regras.remover': 'remove rule',

    'role.titulo': 'the party',
    'role.onde': 'where',
    'role.ondePlaceholder': 'e.g. grandma’s house, 123 main st',
    'role.dia': 'date',
    'role.hora': 'time',

    'mimo.titulo': 'gift budget',
    'mimo.tipos': 'budget type',
    'mimo.limite': 'max',
    'mimo.minimo': 'min',
    'mimo.aproximado': 'about',
    'mimo.moeda': '$',
    'mimo.valorAria': 'gift budget in dollars',

    'resumo.eyebrow': 'summary',
    'resumo.tituloPadrao': 'your secret santa',
    'resumo.pessoas': 'people in',
    'resumo.organizador': 'host',
    'resumo.regras': 'rules',
    'resumo.quando': 'when',
    'resumo.onde': 'where',
    'resumo.mimo': 'the gift',
    'resumo.pre.limite': 'up to',
    'resumo.pre.minimo': 'from',
    'resumo.pre.aproximado': '~',
    'resumo.sortear': 'draw names',
    'resumo.sorteando': 'drawing',
    'resumo.nota': 'everyone gets an email from <b>mimo.sorteio@gmail.com</b> with their match.',

    'pronto.eyebrow': 'all done',
    'pronto.titulo': 'done, names <span class="accent">drawn.</span>',
    'pronto.msg': ({ titulo, n }) => `${titulo} is done and ${n} ${n === 1 ? 'person got' : 'people got'} an email with their match. now just wait for the big day.`,
    'pronto.tituloPadrao': 'the draw',
    'pronto.falhas': 'we couldn’t send to: {lista}. double-check those emails.',
    'pronto.novo': 'start a new draw',
    'pronto.spamTitulo': 'heads up: tell everyone to check spam!',
    'pronto.spam': 'sometimes the email lands in spam or promotions. if it does, just open it and mark it as “not spam” — that way the next ones go straight to the inbox.',

    'foot.frase': 'secret santa online, no sign-up. made for people who love giving gifts (and getting them too).',

    'erro.servidor': 'something went wrong. try again?',
    'erro.conexao': 'can’t reach the server. try again?',
    'erro.valorForm': 'the gift budget is invalid.',
    'erro.dataForm': 'check the event date.',
    'erro.nomeForm': 'your secret santa needs a name.',

    'v.faltaNome': 'missing name',
    'v.faltaNomeSorteio': 'give your secret santa a name',
    'v.faltaEmail': 'missing email',
    'v.emailInvalido': 'invalid email',
    'v.emailRepetido': 'duplicate email',
    'v.regraDuas': 'pick both people',
    'v.regraDiferentes': 'pick two different people',
    'v.regraExiste': 'that rule already exists',
    'v.valorInvalido': 'invalid amount',
    'v.valorAlto': 'amount too high',
    'v.dataInvalida': 'invalid date',
    'v.dataPassou': 'that date has passed',
    'v.faltamPessoas': ({ falta, min }) => `${falta === 1 ? '1 more person' : `${falta} more people`} needed to reach the minimum of ${min}.`,
    'v.ajustes': ({ n }) => `${n} ${n === 1 ? 'person needs' : 'people need'} fixing in the list.`,
  },
};

export const normalizarIdioma = (i) => (IDIOMAS.includes(i) ? i : PADRAO);

/** idioma de uma página pelo atributo lang do <html> (pt-BR → pt, en-US → en) */
export function idiomaDaPagina(lang) {
  const base = String(lang || '').slice(0, 2).toLowerCase();
  return IDIOMAS.includes(base) ? base : PADRAO;
}

/** traduz uma chave. cai pro português se faltar no idioma pedido */
export function t(idioma, chave, vars = {}) {
  const dic = TEXTOS[normalizarIdioma(idioma)];
  const v = dic[chave] ?? TEXTOS[PADRAO][chave];
  if (v === undefined) return chave;
  if (typeof v === 'function') return v(vars);
  return v.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** formatação de moeda e data no idioma */
export const LOCALE = { pt: 'pt-BR', en: 'en-US' };
export const MOEDA = { pt: 'BRL', en: 'USD' };
