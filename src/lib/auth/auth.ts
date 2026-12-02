import { db } from '@/lib/db';
import { sendMagicLinkEmail } from '@/lib/email/sendMagicLinkEmail';
import { env } from '@/lib/env';
import { createAuth } from './createAuth';

export const auth = createAuth({
  db,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  sendMagicLink: sendMagicLinkEmail,
});
