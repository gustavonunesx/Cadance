/**
 * O que de um erro do banco pode ir para o log: só o nome do erro e o código do driver ou da rede, quando houver. A
 * mensagem do Drizzle traz o SQL e os parâmetros, e o `cause` do `pg` pode trazer host, porta ou usuário do banco.
 * Módulo sem imports: o barrel `@/lib/db` lê o ambiente e cria o pool ao ser carregado.
 */
export function describeDbError(error: unknown): string {
  if (!(error instanceof Error)) return 'erro desconhecido';
  const { cause } = error;
  const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : undefined;
  return typeof code === 'string' ? `${error.name} (${code})` : error.name;
}
