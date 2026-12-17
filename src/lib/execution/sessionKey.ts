// O que `newSessionKey` usa da API de criptografia do ambiente (`globalThis.crypto`).
interface CryptoApi {
  randomUUID?: () => string;
  getRandomValues: (array: Uint8Array) => Uint8Array;
}

/**
 * Chave de idempotência do registro de uma sessão (P7): um UUID v4 novo a cada abertura do formulário.
 *
 * `crypto.randomUUID` só existe em contexto seguro (https ou localhost). Aberto pelo IP da rede em http (o celular no
 * `npm run dev`, V11), ele não existe e o formulário quebrava ao abrir. `getRandomValues` existe em qualquer contexto,
 * então, sem `randomUUID`, o UUID é montado com 16 bytes dele. O servidor confere a chave com `z.uuid()`, que exige a
 * versão e a variante marcadas abaixo.
 */
export function newSessionKey(cryptoApi: CryptoApi = globalThis.crypto): string {
  if (cryptoApi.randomUUID) return cryptoApi.randomUUID();

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // versão 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122 (o 17º dígito vira 8, 9, a ou b)
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
