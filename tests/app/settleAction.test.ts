import { describe, expect, it } from 'vitest';
import { redirect } from 'next/navigation';
import { ACTION_ERROR_MESSAGE, settleAction } from '@/app/settleAction';
import type { ActionResult } from '@/app/settleAction';

const FAILED: ActionResult = { ok: false, message: ACTION_ERROR_MESSAGE };

describe('settleAction (o que a tela faz com a chamada de uma Server Action)', () => {
  it('devolve o que a action respondeu, seja sucesso ou recusa', async () => {
    const refusal: ActionResult = { ok: false, message: 'Informe o título.' };

    expect(await settleAction<ActionResult>(async () => ({ ok: true }), FAILED)).toEqual({ ok: true });
    expect(await settleAction<ActionResult>(async () => refusal, FAILED)).toEqual(refusal);
  });

  it('chamada rejeitada (rede caída): vira o resultado de falha, sem lançar', async () => {
    const offline = () => Promise.reject(new TypeError('Failed to fetch'));

    await expect(settleAction<ActionResult>(offline, FAILED)).resolves.toEqual(FAILED);
  });

  it('redirect do Next (sucesso que muda de tela ou sessão expirada): é relançado para o Next seguir', async () => {
    await expect(settleAction<ActionResult>(async () => redirect('/login'), FAILED)).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;\w+;\/login;/),
    });
  });

  it('chamada que resolve sem resultado (redirect sem a página de destino): vira o resultado de falha', async () => {
    await expect(settleAction<ActionResult>(async () => undefined, FAILED)).resolves.toEqual(FAILED);
  });
});
