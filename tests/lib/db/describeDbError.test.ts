import { describe, expect, it } from 'vitest';
import { describeDbError } from '@/lib/db/describeDbError';

/** Como o Drizzle embrulha o driver: a consulta e os parâmetros na mensagem, o motivo em `cause`. */
function queryError(cause?: Error): Error {
  return new Error('Failed query: select "id" from "user" where "email" = $1\nparams: dono@exemplo.com', { cause });
}

function driverError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

describe('describeDbError (o que de um erro do banco vai para o log)', () => {
  it('banco inacessível: traz o código, mesmo com a causa sem mensagem (AggregateError)', () => {
    const refused = Object.assign(new AggregateError([], ''), { code: 'ECONNREFUSED' });

    expect(describeDbError(queryError(refused))).toBe('Error (ECONNREFUSED)');
  });

  // `db.transaction()` com o banco fora: o `pg` lança direto, com o código no próprio erro e sem `cause`.
  it('erro do driver sem causa: traz o código do próprio erro, sem o endereço do banco', () => {
    const refused = driverError('connect ECONNREFUSED 10.0.0.5:5432', 'ECONNREFUSED');

    const described = describeDbError(refused);

    expect(described).toBe('Error (ECONNREFUSED)');
    expect(described).not.toContain('10.0.0.5');
  });

  it('nunca repete a mensagem do erro nem a da causa', () => {
    const wrongPassword = driverError('password authentication failed for user "postgres"', '28P01');

    expect(describeDbError(queryError(wrongPassword))).toBe('Error (28P01)');
    expect(describeDbError(queryError(new Error('timeout em db.exemplo.com:5432')))).toBe('Error');
    expect(describeDbError(queryError())).toBe('Error');
  });

  it('valor lançado que não é um Error', () => {
    expect(describeDbError('falhou em db.exemplo.com')).toBe('erro desconhecido');
  });
});
