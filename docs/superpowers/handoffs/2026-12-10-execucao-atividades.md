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
| T2 proposta da IA | feita; revisão em andamento | `8a4d90f` | 306 | V1, V2 ok. V3 (chamada real) é do ambiente do dono: `npm run ai:try`. Título de etapa > 200 caracteres passa na validação (corrigir) |
| T3 planejamento puro | feita; revisão em andamento | `3a01f4d` | 306 | V9 ok. Etapa desaprovada com tempo registrado entra em "aguardam aprovação" (corrigir) |
| T4 banco | feita; revisão em andamento | `b3a0bd3` | 306 | V4–V7 ok no PGlite. `saveActivityPlan` também trava as etapas (corrida com registro). A tela valida o `[id]` com `z.uuid()`. V10 (Railway) é do dono |
| T5 registro de execução | pendente | | | |
| T6 lista e cadastro | pendente | | | |
| T7 revisão e aprovação | pendente | | | |
| T8 tela Hoje | pendente | | | |
| T9 registrar no Hoje | pendente | | | |
| T10 preparo e roteiro (ambiente do dono) | pendente | | | |

Baseline na worktree: 233 testes e typecheck verdes.
