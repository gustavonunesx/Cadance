# Handoff de execução — Atividades (2026-12-10 → 2026-12-11)

> **Retome por aqui** o plano
> [`2026-12-07-atividades-e-planejamento-ia.md`](../plans/2026-12-07-atividades-e-planejamento-ia.md).
> Branch `feat/atividades`, empilhada sobre `feat/perfil-de-rotina`, trabalhada na worktree
> `..\Cadance-atividades` (a pasta principal fica para o dono testar o Perfil de rotina).

## Onde paramos (2026-12-11)

- **Tarefas 1–9 feitas, revisadas e corrigidas.** `npm run test` = 495 (2026-12-15, já com a
  `feat/perfil-de-rotina` juntada; eram 485 antes); lint e typecheck verdes; build (com valores falsos) verde em 2026-12-11, não rodado de novo;
  `db:generate` sem nada a migrar; `src/lib/scheduler/` intocado.
- **Memória:** a máquina tem 8 GB, e com um programa pesado aberto (um jogo chegou a 15 GB de
  memória comprometida) sobram menos de 2 GB: a suíte morre com `Zone allocation failed`.
  Nesta worktree rode `npm run test '--' --maxWorkers=1 --testTimeout=30000 --hookTimeout=30000`
  (esses limites estão no `vitest.config.ts` da `feat/perfil-de-rotina` e chegam aqui com o
  merge) e uma suíte por vez; com memória sobrando, `--maxWorkers=4`.
- **Falta só o que depende do dono** (T10, Steps 2 e 3): `npm run db:migrate` (0001–0003),
  `npm run ai:try` com a chave, e o "Roteiro manual das Atividades" do `README.md`.
  Nesta worktree o `.env.local` não existe (o git o ignora): copie o da pasta principal
  (`Copy-Item ..\Cadance\.env.local .env.local`) e pare o `npm run dev` de lá (porta 3000). A
  chave da IA é opcional (`ANTHROPIC_API_KEY`); sem ela a atividade nasce com uma etapa manual.
- **Decisão do dono (2026-12-15):** P1–P16 do plano ficam com os defaults, todos já
  implementados. Não perguntar de novo.
- **Decisão do dono (2026-12-15): trocar a IA da Anthropic pela OpenAI** (`openai` 7.74.1, API
  Responses, `gpt-6.2-sol`, `OPENAI_API_KEY`; commit `61fb18b`, 503 testes). **V3 passou:** o
  `npm run ai:try` com a chave real devolveu etapas com estimativa, dificuldade e confiança (o
  dono colou o fim da saída; a latência não foi anotada), então a conta tem o modelo e a OpenAI
  aceitou o schema estrito. Se um dia aparecer `erro da API (HTTP 4xx)` no log, troque
  `PROPOSAL_MODEL`. Falta a revisão independente da troca, antes do PR.
- As 3 correções da "Revisão da branch inteira (2026-12-15)" (fim deste arquivo) estão feitas
  em `0291be7`. O PR #4 do Perfil de rotina foi mergeado na `main` (`7d5bf1f`, com "Create a
  merge commit") e a `main` já foi juntada aqui (`914b926`, só histórico: a árvore não
  mudou, 495 testes). Falta só o PR `feat/atividades` → `main` (e, nele, atualizar o
  `CLAUDE.md`, que ainda diz "PR do Perfil a seguir"), depois do teste do dono.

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

## Revisão da branch inteira (2026-12-15)

Dois revisores independentes, só leitura (segurança e isolamento; correção e regras do
produto). Veredito dos dois: **aprova com ajustes**, sem crítico nem alto. Confirmado: toda
ação e toda consulta filtram por usuário; `actual_minutes` só sobe por `+ N` na mesma transação
do log; as migrations 0001–0003 só criam objetos novos; `src/lib/scheduler/` está intocado e
nada que não foi aprovado chega ao scheduler.

**Corrigidos em `0291be7`** (o 1 era médio; os outros, baixos, mas visíveis ou de integridade;
485 testes):

1. Cobertura da tela Hoje. Nenhum teste monta `src/app/hoje/page.tsx`, `alerts-panel.tsx` nem
   `today-view.tsx`; o "hoje" em America/Sao_Paulo só é garantido por um comentário (trocar por
   `toISOString().slice(0, 10)` deixaria a suíte verde e, depois das 21 h, o Hoje mostraria o
   dia seguinte). O mesmo vale para "alerta no topo e sem fechar" e para a cola do rascunho em
   `plan-review.tsx` (sem ela, o 2º "Aprovar plano" volta `plan_outdated`). Extrair
   `todayInAppZone(now)` e testar com `vi.setSystemTime('2026-12-08T02:30:00Z')` (esperado
   `2026-12-07`); cobrir `AlertsPanel`, `TodayView` e a cola com `renderToStaticMarkup`, como em
   `tests/app/atividades/reviewScreen.test.ts`.
2. O aviso "A IA não conseguiu propor etapas agora" (`plan-review.tsx`) trata
   `aiJustification === null` como falha da IA, mas `src/lib/ai/schema.ts` também grava `null`
   quando a IA propõe etapas sem justificativa; e, depois de o dono dividir, estimar e aprovar o
   plano manual, o aviso não some. Mostrar só enquanto `planSavedAt === null` e rotular a etapa
   sem estimativa.
3. `logExecution` ignora o status da atividade: com o Hoje aberto em outro aparelho, dá para
   registrar tempo (e concluir a etapa) de uma atividade pausada ou concluída. Recusar, com
   texto em pt-BR, quando o status não for `ativo`. Anotar também no teste do toque duplo que
   ele cobre a idempotência, não a concorrência (o PGlite tem uma conexão só).

**Aceitos por ora** (só com requisição forjada, borda rara ou informativos):

- `session_key` repetida com outra etapa do mesmo usuário devolve "duplicado" sem gravar.
- Texto com U+0000 passa na validação do usuário e o Postgres o recusa (só requisição forjada).
- `createActivity` sem idempotência: reenvio depois de queda de rede gera 2 atividades e 2
  chamadas pagas à IA.
- `TRUNCATE` e `DROP TRIGGER` direto no banco passam pelo gatilho append-only (o app não usa).
- `crypto.randomUUID()` só existe em contexto seguro (V11): aberto por IP da rede em http, o
  formulário de registro quebra.
- Componentes exportados com hooks, sem tipo de retorno nem `'use client'` (mesmo padrão do
  Perfil de rotina).
- `src/lib/ai/request.ts` não neutraliza `</atividade>` no texto (impacto nulo: um usuário, e o
  dono aprova tudo).

**Não verificado** (precisa do ambiente real): concorrência com duas conexões num Postgres real
(`for update`, `unique`), migrations na Railway e `pg_trigger_depth()` fora do PGlite, chamada
real da IA (V1/V3), `maxDuration` no deploy, leitor de tela e contraste.
