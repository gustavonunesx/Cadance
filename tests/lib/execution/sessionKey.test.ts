import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { newSessionKey } from '@/lib/execution/sessionKey';

// UUID v4 em minúsculas: versão 4 no 13º dígito e variante RFC 4122 (8, 9, a ou b) no 17º. O `z.uuid()` sozinho não
// prova a máscara: ele também aceita o UUID nulo e o máximo (tudo 0 e tudo f), que é o que sairia sem ela nos extremos.
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const acceptedByServer = (key: string) => z.uuid().safeParse(key).success;

// Contexto não seguro (V11): `getRandomValues` existe, `randomUUID` não.
const insecureContext = { getRandomValues: (array: Uint8Array) => globalThis.crypto.getRandomValues(array) };
// Um `getRandomValues` falso que enche o array inteiro com o mesmo byte.
const filledWith = (byte: number) => ({ getRandomValues: (array: Uint8Array) => array.fill(byte) });

describe('newSessionKey', () => {
  it('devolve o que o randomUUID devolve quando ele existe', () => {
    const native = '11111111-1111-4111-8111-111111111111';

    expect(newSessionKey({ ...insecureContext, randomUUID: () => native })).toBe(native);
  });

  it('sem randomUUID (http pelo IP da rede), monta um UUID v4 que o servidor aceita', () => {
    const keys = Array.from({ length: 100 }, () => newSessionKey(insecureContext));

    for (const key of keys) {
      expect(key).toMatch(UUID_V4);
      expect(acceptedByServer(key)).toBe(true);
    }
  });

  it.each([
    ['0x00', 0x00, '00000000-0000-4000-8000-000000000000'],
    ['0xFF', 0xff, 'ffffffff-ffff-4fff-bfff-ffffffffffff'],
  ])('com todos os bytes sorteados em %s, ainda marca a versão 4 e a variante RFC 4122', (_label, byte, expected) => {
    const key = newSessionKey(filledWith(byte));

    expect(key).toBe(expected);
    expect(acceptedByServer(key)).toBe(true);
  });

  it('sem randomUUID, duas chamadas dão chaves diferentes', () => {
    expect(newSessionKey(insecureContext)).not.toBe(newSessionKey(insecureContext));
  });

  it('sem argumentos, usa o crypto do ambiente e devolve um UUID v4', () => {
    expect(newSessionKey()).toMatch(UUID_V4);
  });
});
