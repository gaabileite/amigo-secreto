// textos do servidor (erros da api e email) em português e inglês
import { normalizarIdioma, LOCALE, MOEDA } from '../public/i18n.js';

export { normalizarIdioma, LOCALE, MOEDA };

export const MENSAGENS = {
  pt: {
    minimo: 'precisa de pelo menos 3 pessoas pro sorteio.',
    faltaNomeSorteio: 'falta dar um nome pro amigo secreto.',
    maximo: (max) => `no máximo ${max} pessoas por sorteio.`,
    faltaNome: (i) => `falta o nome da pessoa ${i}.`,
    faltaEmail: (quem) => `falta o email de ${quem}.`,
    emailInvalido: (quem) => `email inválido: ${quem}.`,
    emailRepetido: (email) => `email repetido: ${email}.`,
    pessoaN: (i) => `pessoa ${i}`,
    regraFora: 'tem uma regrinha apontando pra alguém que não está na lista.',
    regraIgual: 'uma regrinha precisa de duas pessoas diferentes.',
    valorInvalido: 'valor do presente inválido.',
    dataInvalida: 'data inválida.',
    impossivel: 'com essas regrinhas não dá pra sortear todo mundo. tira alguma restrição ou chama mais gente.',
    semEmail: 'o envio de email não está configurado no servidor.',
    falhaTotal: 'não conseguimos enviar os emails agora. tenta de novo daqui a pouco.',
    pedidoInvalido: 'pedido inválido.',
    pedidoGrande: 'pedido grande demais.',
    naoEncontrado: 'não encontrado.',
    erroInterno: 'algo deu errado do nosso lado.',
  },
  en: {
    minimo: 'you need at least 3 people for the draw.',
    faltaNomeSorteio: 'your secret santa needs a name.',
    maximo: (max) => `at most ${max} people per draw.`,
    faltaNome: (i) => `person ${i} is missing a name.`,
    faltaEmail: (quem) => `${quem} is missing an email.`,
    emailInvalido: (quem) => `invalid email: ${quem}.`,
    emailRepetido: (email) => `duplicate email: ${email}.`,
    pessoaN: (i) => `person ${i}`,
    regraFora: 'a rule points to someone who isn’t on the list.',
    regraIgual: 'a rule needs two different people.',
    valorInvalido: 'invalid gift budget.',
    dataInvalida: 'invalid date.',
    impossivel: 'with these rules there’s no way to match everyone. remove a rule or invite more people.',
    semEmail: 'email sending isn’t set up on the server.',
    falhaTotal: 'we couldn’t send the emails right now. try again in a bit.',
    pedidoInvalido: 'invalid request.',
    pedidoGrande: 'request too large.',
    naoEncontrado: 'not found.',
    erroInterno: 'something went wrong on our end.',
  },
};

export const EMAIL = {
  pt: {
    tituloPadrao: 'amigo secreto',
    assunto: (titulo) => `🎁 ${titulo}: seu amigo secreto chegou`,
    saudacao: (nome) => `oi, ${nome}! o sorteio rolou e você tirou…`,
    textoTirou: (nome, amigo) => `oi, ${nome}! o sorteio rolou e você tirou: ${amigo}`,
    segredo: 'guarda segredo, hein? só você sabe disso.',
    segredoCurto: 'guarda segredo, hein?',
    organizador: 'quem organizou',
    quando: 'quando',
    onde: 'onde',
    mimo: 'o mimo',
    valor: { limite: 'até', minimo: 'a partir de', aproximado: 'por volta de' },
    as: 'às',
    rodape1: 'enviado por mimmo. — sorteio de amigo secreto sem cadastro.',
    rodape2: 'ninguém (nem quem organizou) viu o resultado.',
  },
  en: {
    tituloPadrao: 'secret santa',
    assunto: (titulo) => `🎁 ${titulo}: your secret santa match is here`,
    saudacao: (nome) => `hi, ${nome}! the names are drawn and you got…`,
    textoTirou: (nome, amigo) => `hi, ${nome}! the names are drawn and you got: ${amigo}`,
    segredo: 'keep it a secret, ok? only you know this.',
    segredoCurto: 'keep it a secret, ok?',
    organizador: 'hosted by',
    quando: 'when',
    onde: 'where',
    mimo: 'the gift',
    valor: { limite: 'up to', minimo: 'at least', aproximado: 'around' },
    as: 'at',
    rodape1: 'sent by mimmo. — secret santa with no sign-up.',
    rodape2: 'nobody (not even the organizer) saw the results.',
  },
};

export const msg = (idioma) => MENSAGENS[normalizarIdioma(idioma)];
export const txtEmail = (idioma) => EMAIL[normalizarIdioma(idioma)];
