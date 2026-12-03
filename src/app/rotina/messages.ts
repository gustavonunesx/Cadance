// Copy da maquete aprovada. Fica fora de `actions.ts` porque um arquivo 'use server' só exporta funções assíncronas,
// e a frase serve aos dois lados: a action (o banco falhou) e o formulário (a chamada nem chegou a responder).
export const SAVE_ERROR_MESSAGE =
  'Não foi possível salvar agora. Confira sua conexão e tente de novo. O que você ajustou continua na tela.';
