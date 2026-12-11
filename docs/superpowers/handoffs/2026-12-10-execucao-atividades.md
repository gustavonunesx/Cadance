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
| T2 proposta da IA | feita; revisada | `8a4d90f` | 306 | V1, V2 ok. V3 (chamada real) é do ambiente do dono: `npm run ai:try` |
| T3 planejamento puro | feita; revisada | `3a01f4d` | 306 | V9 ok |
| T4 banco | feita; revisada | `b3a0bd3` | 306 | V4–V7 ok no PGlite. `saveActivityPlan` também trava as etapas. A tela valida o `[id]` com `z.uuid()`. V10 (Railway) é do dono |
| Correções da revisão T1–T4 | feitas (sem crítico/alto) | `507bb72` | | Ver "Notas" |
| T5 registro de execução | feita; revisão pendente | `c824827` | 349 | `reason` e `note` obrigatórios no payload (nulos quando vazios); `sessionKey` nova a cada abertura do formulário; erro do banco é lançado |
| T6 lista e cadastro | feita; revisão pendente | `1de1d0d` | 349 | build ok. Espera da IA pode passar de 90 s (conferir `maxDuration` no deploy) |
| T7 revisão e aprovação | feita; revisão pendente (o subagente caiu no limite depois de escrever o código, sem relatório: conferir o plano item a item) | `dac576d` | 390 | build ok |
| T8 tela Hoje | feita; revisão pendente | `3a4aaaf` | 390 | build ok. A corrigir: com a rotina vazia o alerta oferece "estender o prazo" para a mesma data; login sem `next` cai na Rotina, não no Hoje |
| T9 registrar no Hoje | feita; revisão pendente | `feat: registrar execução no Hoje…` | 420 | build ok. Cronômetro vive no bloco (um replanejamento que mova a etapa o perde); `crypto.randomUUID` exige localhost ou https (V11) |
| T10 preparo e roteiro (ambiente do dono) | pendente | | | |

Baseline na worktree: 233 testes e typecheck verdes.

## Notas

- Revisão T1–T4 (2026-12-10): corrigidos o formulário desatualizado que apagava etapas (o
  plano agora manda `loadedStepIds` e recusa com `plan_outdated`), U+0000 e título longo vindos
  da IA, prazo antes de 2000, alertas só de atividades ativas e "aguardam aprovação" sem as
  etapas tiradas de propósito.
- **Aberto:** formulário desatualizado ainda sobrescreve edições feitas em outro aparelho nas
  etapas que já existiam, na prioridade e no prazo (mesmo risco aceito na Rotina).
