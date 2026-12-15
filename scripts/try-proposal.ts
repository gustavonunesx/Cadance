// Chama a IA de verdade, sem banco: npm run ai:try '--' "título" "descrição"
// Não importa `@/lib/env`, que exigiria o banco e o e-mail.
import OpenAI from 'openai';
import { AI_MAX_RETRIES, AI_TIMEOUT_MS, requestProposal } from '@/lib/ai/request';
import { parseProposal } from '@/lib/ai/schema';

async function main(): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error('Defina OPENAI_API_KEY no .env.local.');
  const [title, description] = process.argv.slice(2);
  if (!title) throw new Error('Informe o título: npm run ai:try \'--\' "título" "descrição"');

  const client = new OpenAI({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: AI_MAX_RETRIES });
  const startedAt = Date.now();
  const reply = await requestProposal(client, { title, description: description ?? null, category: 'estudo' });
  console.log(`Resposta em ${Date.now() - startedAt} ms (${reply.kind}).`);

  if (reply.kind !== 'text') {
    console.log(reply);
    return;
  }
  const proposal = parseProposal(reply.text);
  console.log(proposal === null ? 'Resposta fora do formato.' : JSON.stringify(proposal, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Erro inesperado.');
  process.exitCode = 1;
});
