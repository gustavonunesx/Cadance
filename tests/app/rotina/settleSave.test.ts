import { describe, expect, it } from 'vitest';
import { redirect } from 'next/navigation';
import { settleSave } from '@/app/rotina/settleSave';

// Copy da maquete aprovada, repetida aqui de propósito: o teste fixa a frase que a pessoa lê.
const FAILED = {
  ok: false,
  message: 'Não foi possível salvar agora. Confira sua conexão e tente de novo. O que você ajustou continua na tela.',
};

describe('settleSave (o que a tela faz com a chamada de salvar)', () => {
  it('devolve o que a action respondeu, seja sucesso ou recusa', async () => {
    const refusal = { ok: false, message: 'Rotina inválida.' } as const;

    expect(await settleSave(async () => ({ ok: true }))).toEqual({ ok: true });
    expect(await settleSave(async () => refusal)).toEqual(refusal);
  });

  it('chamada rejeitada (rede caída): vira a mensagem de erro da maquete, sem lançar', async () => {
    const offline = () => Promise.reject(new TypeError('Failed to fetch'));

    await expect(settleSave(offline)).resolves.toEqual(FAILED);
  });

  it('redirect do Next (sessão expirada): é relançado para o Next levar ao /login', async () => {
    await expect(settleSave(async () => redirect('/login'))).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;\w+;\/login;/),
    });
  });

  it('chamada que resolve sem resultado (redirect sem a página de destino): vira a mensagem de erro', async () => {
    await expect(settleSave(async () => undefined)).resolves.toEqual(FAILED);
  });
});
