/** O `code` (string) de um valor lançado, quando há: erro do driver (`pg`) ou da rede. */
function codeOf(thrown: unknown): string | undefined {
  if (typeof thrown !== 'object' || thrown === null || !('code' in thrown)) return undefined;
  return typeof thrown.code === 'string' ? thrown.code : undefined;
}

/**
 * O que de um erro do banco pode ir para o log: só o nome do erro e o código do driver ou da rede, quando houver. O
 * código vem do `cause` (o Drizzle embrulha o erro do driver numa consulta que falhou) ou, sem ele, do próprio erro (o
 * `pg` lança direto, por exemplo em `db.transaction()` com o banco fora). A mensagem do Drizzle traz o SQL e os
 * parâmetros, e a do `pg` pode trazer host, porta ou usuário do banco: nenhuma `message` sai daqui.
 * Módulo sem imports: o barrel `@/lib/db` lê o ambiente e cria o pool ao ser carregado.
 */
export function describeDbError(error: unknown): string {
  if (!(error instanceof Error)) return 'erro desconhecido';
  const code = codeOf(error.cause) ?? codeOf(error);
  return code === undefined ? error.name : `${error.name} (${code})`;
}
