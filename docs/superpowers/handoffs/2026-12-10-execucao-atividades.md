# Handoff de execução — Atividades (2026-12-10 → 2026-12-11)

> **Histórico: as Atividades estão mergeadas na `main` (PR #5, `ef3aa98`).** Para o estado atual e
> o que fazer agora, leia [`2026-12-15-proxima-sessao.md`](2026-12-15-proxima-sessao.md). Este
> arquivo guarda as tarefas, as revisões e as decisões do plano
> [`2026-12-07-atividades-e-planejamento-ia.md`](../plans/2026-12-07-atividades-e-planejamento-ia.md);
> a branch `feat/atividades` foi trabalhada na worktree `..\Cadance-atividades`.

## Onde paramos (2026-12-15)

- **Tarefas 1–9 feitas, revisadas e corrigidas; IA trocada para a OpenAI.** Testes, lint e
  typecheck verdes (contagem em "Revisão final (2026-12-15)", no fim); `db:generate` sem nada a
  migrar; `src/lib/scheduler/` intocado; `npm run build` (valores falsos) verde em 2026-12-15,
  depois da troca da IA e das correções (28 s, todas as rotas compilam).
- **Memória:** a máquina tem 8 GB, e com um programa pesado aberto (um jogo chegou a 15 GB de
  memória comprometida) sobram menos de 2 GB: a suíte morre com `Zone allocation failed`.
  Aqui o `npm run test` já usa 1 worker e prazos de 30 s (`vitest.config.ts`, vindo do Perfil);
  rode uma suíte por vez e, com memória sobrando, `npm run test '--' --maxWorkers=4`.
- **Conferido pelo dono (2026-12-15), com banco, e-mail e IA reais:** `db:migrate` aplicado
  (0001–0003); `npm run ai:try` com a chave da OpenAI (V3: devolveu etapas com estimativa,
  dificuldade e confiança; a latência não foi anotada); cadastro de atividades com as etapas
  propostas pela IA; telas Hoje e Atividades abrindo. Falta o resto do "Roteiro manual das
  Atividades" do `README.md` (aprovar o plano, registrar sessão, alerta de inviabilidade,
  pausar, segundo usuário): vai para o checklist pré-deploy.
- **Layout e textos provisórios** (P16): só a Rotina tem maquete aprovada. A navegação e o
  design de Hoje e Atividades são a próxima etapa (maquete → aprovação → código).
- **Decisões do dono (2026-12-15):** P1–P16 do plano ficam com os defaults, todos já
  implementados (não perguntar de novo). A IA da Anthropic foi trocada pela OpenAI (`openai`
  7.74.1, API Responses, `gpt-6.2-sol`, `OPENAI_API_KEY`; constante `PROPOSAL_MODEL` em
  `src/lib/ai/request.ts`: se o log mostrar `erro da API (HTTP 4xx)`, troque o modelo).
- **Git:** o PR #4 do Perfil de rotina foi mergeado na `main` (`7d5bf1f`, com "Create a merge
  commit") e a `main` já foi juntada aqui (`914b926`). O PR #5 (`feat/atividades` → `main`)
  foi mergeado em 2026-12-15 (`ef3aa98`, com "Create a merge commit"). A revisão final (troca
  da IA e 3 correções) está no fim deste arquivo.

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

## Revisão final (2026-12-15)

Revisor independente sobre `0291be7` (3 correções) e `61fb18b` (troca da IA para a OpenAI):
**aprova com ajustes**, sem crítico nem alto, 6 achados baixos. Os params do pedido batem com os
tipos do SDK `openai` 7.74.1 e com a documentação; o schema estrito está conforme; não sobrou
resíduo da Anthropic; `logExecution` não tem `undefined` nem deadlock. Resultado: 509 testes,
lint e typecheck verdes.

- **Corrigidos:** (1) `failed` da OpenAI vira erro com o código curto (`falha do modelo
  (<código>)`), nunca a `message`; (2) `cancelled`, `queued` e `in_progress` viram `status
  inesperado (...)`, em vez de cair como "completo" e gastar uma 2ª chamada; (3) a frase de
  espera do cadastro não promete mais "até um minuto" (o pior caso é de uns 3 minutos); (4)
  teste que liga os nomes do JSON Schema ao que `parseProposal` lê (renomear só de um lado
  zerava as estimativas sem erro); (5) teste dos alertas comparado com o texto escapado; (6)
  docs (variável da chave e `needs_clarification`).
- **Aceitos por ora:** repetir sozinho quando a OpenAI devolve `failed` com código transitório
  (cai na proposta manual); `maxDuration` (a espera da IA chega a uns 3 minutos: definir no
  deploy, >= 180 s, e anotar a latência real do `ai:try`; os 45 s por tentativa vieram do
  Sonnet).
- **Verificado depois da revisão:** `npm run build` verde em 2026-12-15 (valores falsos, 28 s).
- **Não verificado:** latência real da API; contraste de `text-warning` sobre `bg-warning/15` e
  leitor de tela.
