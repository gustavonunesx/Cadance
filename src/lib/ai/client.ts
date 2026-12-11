import Anthropic from '@anthropic-ai/sdk';
import { env } from '@/lib/env';
import type { ProposalRequester } from './proposeActivityPlan';
import { AI_MAX_RETRIES, AI_TIMEOUT_MS, requestProposal } from './request';

/** Só no servidor. `null` sem `ANTHROPIC_API_KEY`: o cadastro segue com a proposta manual (P2, A4). */
export function getProposalRequester(): ProposalRequester | null {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (apiKey === undefined) return null;
  const client = new Anthropic({ apiKey, timeout: AI_TIMEOUT_MS, maxRetries: AI_MAX_RETRIES });
  return (input) => requestProposal(client, input);
}
