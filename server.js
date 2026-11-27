// servidor pra rodar no seu computador (npm start). na vercel quem roda é api/sorteio.js.
import { pathToFileURL } from 'node:url';
import { createApp } from './lib/app.js';

const app = createApp();
export default app;

// só abre a porta quando executado diretamente (node server.js), não quando importado
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.loadEnvFile();
  } catch {
    /* sem .env: usa as variáveis do ambiente */
  }
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`mimmo. rodando em http://localhost:${port}`));
}
