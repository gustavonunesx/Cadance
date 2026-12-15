import { z } from 'zod';

// COPY PROVISÓRIA — confirmar com o dono (A10).
const INVALID_EMAIL_MESSAGE = 'Informe um e-mail válido.';

/** O e-mail como o app o trata em todo lugar: sem espaços nas pontas e em minúsculas (a biblioteca também guarda assim). */
export const emailSchema = z
  .string({ error: INVALID_EMAIL_MESSAGE })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: INVALID_EMAIL_MESSAGE }));
