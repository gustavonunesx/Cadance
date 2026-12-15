import { parseEnv } from './envSchema';

/** Ambiente do servidor, validado ao carregar o módulo. Nunca importar em código de navegador nem no middleware. */
export const env = parseEnv(process.env);
