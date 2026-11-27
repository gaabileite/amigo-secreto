# mimo.

sorteio de amigo secreto sem cadastro. adiciona nome e email da galera, a gente sorteia e cada pessoa recebe no email quem tirou. ninguém vê o resultado, nem quem organizou.

## o que dá pra fazer

- sortear com no mínimo 3 pessoas, só com nome e email
- dar um nome pro sorteio
- criar regrinhas: duas pessoas que não podem se tirar (vale nos dois sentidos)
- definir local, dia e hora do evento
- definir o valor do presente: no máximo, no mínimo ou mais ou menos
- o rascunho fica salvo no navegador até o sorteio ser feito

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

## como funciona

- `public/`: front em html/css/js puro, com os tokens do design system em `tokens.css`
- `public/regras.js`: validação dos campos no navegador ("email inválido", "falta o nome", "email repetido"…)
- `server.js`: sobe o servidor
- `lib/app.js`: api `POST /api/sorteio` que valida, sorteia e envia os emails
- `lib/validacao.js`: validação no servidor
- `lib/sorteio.js`: sorteio com aleatoriedade criptográfica e backtracking pra respeitar as regrinhas (se for impossível, avisa)
- `lib/email.js`: template do email

o sorteio acontece no servidor e o resultado nunca volta pro navegador, por isso nem quem organiza consegue ver.

## testes

```bash
npm test
```

- **unitários**: sorteio (restrições, casos impossíveis, distribuição justa), validação, template do email e regras do formulário
- **integração**: a api de ponta a ponta com um envio de email falso (sucesso, erros, falha parcial ou total de envio)
- **interface**: navegador de verdade com playwright (mensagens dos campos, regrinhas, fluxo completo). são pulados se o playwright não estiver instalado. para rodar:

```bash
npm i -D playwright && npx playwright install chromium
```
