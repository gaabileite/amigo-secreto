import { createApp } from './lib/app.js';

try {
  process.loadEnvFile();
} catch {
  /* sem .env: usa as variáveis do ambiente */
}

const port = Number(process.env.PORT) || 3000;
createApp().listen(port, () => console.log(`mimo. rodando em http://localhost:${port}`));
