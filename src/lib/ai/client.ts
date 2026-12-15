import OpenAI from 'openai';
import { env } from '@/lib/env';
import type { ProposalRequester } from './proposeActivityPlan';
import { AI_MAX_RETRIES, AI_TIMEOUT_MS, requestProposal } from './request';

/** Só no servidor. `null` sem `OPENAI_API_KEY`: o cadastro segue com a proposta manual (P2, A4). */
export function getProposalRequester(): ProposalRequester | null {
  const apiKey = env.OPENAI_API_KEY;
  if (apiKey === undefined) return null;
  const client = new OpenAI({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: AI_MAX_RETRIES });
  return (input) => requestProposal(client, input);
}
