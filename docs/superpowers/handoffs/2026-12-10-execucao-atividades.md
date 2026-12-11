# Handoff de execução — Atividades (2026-12-10)

> **Retome por aqui** o plano
> [`2026-12-07-atividades-e-planejamento-ia.md`](../plans/2026-12-07-atividades-e-planejamento-ia.md).
> Branch `feat/atividades`, empilhada sobre `feat/perfil-de-rotina`, trabalhada na worktree
> `..\Cadance-atividades` (a pasta principal fica para o dono testar o Perfil de rotina).

## Autorização (dono, 2026-12-10: "sim, pode implementar enquanto eu faço a minha parte")

- Tarefas 1–9 do plano, com os defaults de P1–P16, commit e push desta branch.
- Continua valendo: `src/lib/scheduler/` não muda; `CLAUDE.md`/PRD só com aval; nada que
  precise do `.env.local`.

## Processo

Ondas do plano: `[1]` → `[2,3,4]` → `[5,6]` → `[7,8]` → `[9]`. Um implementador
`general-purpose` (sonnet) por tarefa, sem commit. O controlador roda test, lint e typecheck,
commita por tarefa e envia. Revisão independente por onda (um revisor, veredito por tarefa).
`npm` no PowerShell, sempre dentro da worktree.

## Progresso

| Tarefa | Estado | Commit | Testes ao fim | Observações |
| --- | --- | --- | --- | --- |
| T1 domínio puro + SDK | feita (2026-12-10) | `e3e507e` | 250 | V8 ok. `optionalText` exportado de `activities/schema.ts` para o `note` da T5; mensagens pt-BR extras como copy provisória |
| T2 proposta da IA | pendente | | | |
| T3 planejamento puro | pendente | | | |
| T4 banco | pendente | | | |
| T5 registro de execução | pendente | | | |
| T6 lista e cadastro | pendente | | | |
| T7 revisão e aprovação | pendente | | | |
| T8 tela Hoje | pendente | | | |
| T9 registrar no Hoje | pendente | | | |
| T10 preparo e roteiro (ambiente do dono) | pendente | | | |

Baseline na worktree: 233 testes e typecheck verdes.
