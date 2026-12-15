# Handoff de execução — Atividades (2026-12-10 → 2026-12-11)

> **Retome por aqui** o plano
> [`2026-12-07-atividades-e-planejamento-ia.md`](../plans/2026-12-07-atividades-e-planejamento-ia.md).
> Branch `feat/atividades`, empilhada sobre `feat/perfil-de-rotina`, trabalhada na worktree
> `..\Cadance-atividades` (a pasta principal fica para o dono testar o Perfil de rotina).

## Onde paramos (2026-12-11)

- **Tarefas 1–9 feitas, revisadas e corrigidas.** `npm run test` = 462; lint, typecheck e build
  (com valores falsos) verdes; `db:generate` sem nada a migrar; `src/lib/scheduler/` intocado.
- **Falta só o que depende do dono** (T10, Steps 2 e 3): `npm run db:migrate` (0001–0003),
  `npm run ai:try` com a chave, e o "Roteiro manual das Atividades" do `README.md`.
  Nesta worktree o `.env.local` não existe (o git o ignora): copie o da pasta principal
  (`Copy-Item ..\Cadance\.env.local .env.local`) e pare o `npm run dev` de lá (porta 3000). A
  chave da IA é opcional (`ANTHROPIC_API_KEY`); sem ela a atividade nasce com uma etapa manual.
- **Decisão do dono (2026-12-15):** P1–P16 do plano ficam com os defaults, todos já
  implementados. Não perguntar de novo.
- Depois: PR `feat/atividades` → `main`, **depois** do PR do Perfil de rotina (mergeado com
  "Create a merge commit", não squash).

## Autorização (dono, 2026-12-10: "sim, pode implementar enquanto eu faço a minha parte")

- Tarefas 1–9 do plano, com os defaults de P1–P16, commit e push desta branch.
- Continua valendo: `src/lib/scheduler/` não muda; `CLAUDE.md`/PRD só com aval; nada que
  precise do `.env.local`.

## Progresso

| Tarefa | Commit | Observações |
| --- | --- | --- |
| T1 domínio puro + SDK | `e3e507e` | V8 ok |
| T2 proposta da IA | `8a4d90f` | V1, V2 ok. V3 (chamada real) é do ambiente do dono |
| T3 planejamento puro | `3a01f4d` | V9 ok |
| T4 banco | `b3a0bd3` | V4–V7 ok no PGlite. V10 (Railway) é do dono |
| Revisão T1–T4 | `507bb72` | sem crítico/alto |
| T5 registro de execução | `c824827` | |
| T6 lista e cadastro | `1de1d0d` | |
| T7 revisão e aprovação | `dac576d`, `445f396` (divisão em arquivos < 350 linhas) | |
| T8 tela Hoje | `3a4aaaf` | |
| T9 registrar no Hoje | `8e5d4cf` | V11: `crypto.randomUUID` exige localhost ou https |
| Revisão T5–T9 | `a43fdc7`, `087c9e0` | 2 altos e 3 médios corrigidos |
| T10 README (Step 1) | `2c77154` | Steps 2 e 3 esperam o ambiente do dono |

## O que as revisões mudaram em relação ao plano

- O formulário de revisão manda `loadedStepIds`; gravar sobre um plano mudado em outro lugar
  devolve `plan_outdated` em vez de apagar etapas.
- "Concluir etapa" na tela da atividade (uma etapa que chegava à estimativa sumia do Hoje e não
  tinha como ser concluída).
- "Aprovar plano" não é mais `submit` (Enter aprovava o plano inteiro).
- `activities.plan_saved_at` (migration 0003): plano salvo não volta marcado.
- Reenviar um registro alterado avisa que já estava gravado, em vez de fingir que salvou.
- Alerta sem "estender o prazo" quando a data sugerida não é posterior ao prazo.
- Login sem `next` cai em `/hoje`.

## Abertos (aceitos por ora)

- Formulário desatualizado ainda sobrescreve edições de outro aparelho nas etapas que já
  existiam, na prioridade e no prazo (mesmo risco aceito na Rotina).
- P12: depois de uma sessão, o "Hoje" volta com a capacidade cheia do dia.
- O cronômetro vive no bloco: um replanejamento que mova a etapa o perde.
- Reenvio que muda só motivo ou nota (ou desmarca "Concluí") ainda responde sucesso.
- Falha do banco nas páginas (não nas actions) vai ao log do Next com SQL e parâmetros (ids e
  datas, sem texto), como na Rotina: tratar junto com o risco 17.
- No deploy: a espera da IA pode passar de 90 s; conferir o limite da função (`maxDuration`).
