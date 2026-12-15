// Config só para o CLI do Better Auth gerar o schema do login (`npm run auth:schema`).
// O CLI lê plugins e opções daqui e não consulta o banco, por isso o `db` é um objeto vazio.
import { createAuth } from '@/lib/auth/createAuth';

export const auth = createAuth({
  db: {},
  secret: 'segredo-so-para-o-cli-gerar-o-schema',
  baseURL: 'http://localhost:3000',
  sendMagicLink: async () => {},
});

// A documentação não diz se o CLI procura o export `auth` ou o padrão: valem os dois.
export default auth;
