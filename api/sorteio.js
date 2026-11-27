// função da vercel: a vercel chama o app express com (req, res) em /api/sorteio.
// as variáveis (GMAIL_USER, GMAIL_APP_PASSWORD) vêm das configurações do projeto na vercel.
import { createApp } from '../lib/app.js';

export default createApp();
