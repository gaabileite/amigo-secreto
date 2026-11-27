# mimmo.

sorteio de amigo secreto sem cadastro. adiciona nome e email da galera, a gente sorteia e cada pessoa recebe no email quem tirou. ninguém vê o resultado, nem quem organizou.

## o que dá pra fazer

- sortear com no mínimo 3 pessoas, só com nome e email
- dar um nome pro sorteio
- criar regrinhas: duas pessoas que não podem se tirar (vale nos dois sentidos)
- definir local, dia e hora do evento
- definir o valor do presente: no máximo, no mínimo ou mais ou menos
- o rascunho fica salvo no navegador até o sorteio ser feito
- português e inglês: o app abre sempre em português; o inglês é ativado no botão **pt / en** do topo (a escolha fica salva) e o email sai no idioma de quem organizou (com r$ ou $)

## rodando

```bash
npm install
cp .env.example .env   # e preenche GMAIL_APP_PASSWORD
npm start              # http://localhost:3000
```

### envio de email (gmail)

os emails saem de `mimo.sorteio@gmail.com` por smtp. o google **não aceita a senha normal da conta** por smtp, então:

1. ative a verificação em duas etapas na conta
2. gere uma senha de app em https://myaccount.google.com/apppasswords
3. coloque essa senha em `GMAIL_APP_PASSWORD` no `.env` (ou nas variáveis de ambiente da hospedagem)

nunca commite o `.env`: ele já está no `.gitignore`.

pra testar sem mandar email de verdade: `MAIL_DRY_RUN=1 npm start` (os resultados aparecem no terminal).

## hospedando na vercel

o projeto já vem pronto pra vercel: os arquivos de `public/` são servidos direto pela cdn e a api vira uma função (`api/sorteio.js`). não precisa de build.

1. crie uma conta em https://vercel.com entrando com o github
2. clique em **add new → project** e importe o repositório `amigo-secreto`
3. em **framework preset**, deixe **other**. não mexa em build command nem output directory (o `vercel.json` já cuida disso)
4. em **environment variables**, adicione:
   - `GMAIL_USER` = `mimo.sorteio@gmail.com`
   - `GMAIL_APP_PASSWORD` = a senha de app do google
5. clique em **deploy**. em ~1 minuto o site fica no ar num endereço tipo `amigo-secreto.vercel.app`

a cada push na `main`, a vercel publica a nova versão sozinha. se mudar as variáveis depois, faça um **redeploy** pra elas valerem.

limites bons de saber:
- cada sorteio tem até 60s pra terminar. os emails saem 4 por vez, então grupos grandes cabem com folga
- uma conta gratuita do gmail envia ~500 emails por dia
- o plano hobby (grátis) da vercel é só pra uso pessoal, sem fins comerciais

## como funciona

- `public/`: front em html/css/js puro, com os tokens do design system em `tokens.css`
- `public/i18n.js`: textos da interface em português e inglês
- `lib/mensagens.js`: textos do servidor e do email nos dois idiomas
- `public/regras.js`: validação dos campos no navegador ("email inválido", "falta o nome", "email repetido"…)
- `server.js`: sobe o servidor no seu computador (`npm start`)
- `api/sorteio.js`: a mesma api como função da vercel
- `vercel.json`: configuração do deploy
- `lib/app.js`: api `POST /api/sorteio` que valida, sorteia e envia os emails
- `lib/validacao.js`: validação no servidor
- `lib/sorteio.js`: sorteio com aleatoriedade criptográfica e backtracking pra respeitar as regrinhas (se for impossível, avisa)
- `lib/email.js`: template do email

o sorteio acontece no servidor e o resultado nunca volta pro navegador, por isso nem quem organiza consegue ver.

## testes

```bash
npm test
```

- **unitários**: dicionários de idioma (mesmas chaves nos dois, nada em português sobrando no inglês), sorteio (restrições, casos impossíveis, distribuição justa), validação, template do email e regras do formulário
- **integração**: a api de ponta a ponta com um envio de email falso (sucesso, erros, falha parcial ou total de envio), inclusive simulando o jeito que a vercel entrega as requisições
- **interface**: navegador de verdade com playwright (mensagens dos campos, regrinhas, fluxo completo). são pulados se o playwright não estiver instalado. para rodar:

```bash
npm i -D playwright && npx playwright install chromium
```
