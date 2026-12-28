# Handoff — próxima sessão (2026-12-15)

> **2026-12-28: o app está publicado.** Vale o que está em "Atualização de 2026-12-28", "Como retomar" e "Ambiente e
> armadilhas"; o resto é histórico.
>
> **Retome por aqui.** Estado do projeto em 2026-12-17: **tudo está na `main` (`52e6916`)**: o Perfil de rotina, as
> Atividades, o design de navegação, Hoje e Atividades (PR #7) e a fatia **pré-deploy de código** (PR #8). Restam ao
> dono o roteiro manual, duas decisões e as conferências de deploy (ver "Pendências do dono"). Os
> handoffs [`2026-11-27-execucao-perfil-de-rotina.md`](2026-11-27-execucao-perfil-de-rotina.md) e
> [`2026-12-10-execucao-atividades.md`](2026-12-10-execucao-atividades.md) ficam como histórico
> (tarefas, revisões, verificações V#, decisões P1–P16); este arquivo prevalece sobre eles e sobre
> `docs/STATUS.md` no que fazer agora.

## Atualização de 2026-12-22 (sessão de análise; prevalece sobre "Pendências do dono" no que mudou)

- **Feito:** o PR #9 (docs) foi mergeado (`2e89073`) e a `main` local é igual à `origin/main`. Desde o `52e6916` só `CLAUDE.md`
  e este arquivo mudaram, então o estado testado (602 testes, lint e typecheck) continua valendo; a suíte não foi rodada de novo.
  **Chave da IA:** já está na pasta principal; `npm run ai:try` respondeu em **7176 ms** com proposta válida (pendência 1 fechada).
- **Limpeza (pendência 3): feita em 2026-12-22** (o dono disse "pode prosseguir" depois do roteiro rápido). Conferido antes, por SHA:
  as 8 branches remotas e as 9 locais já estavam na `main`, e a worktree `..\Cadance-atividades` não tinha alteração (só arquivos
  ignorados). A `chore/harness-e-spec-cadence` foi junto: o único commit dela (`3433f10`, peak v2 adiado) já está na `main`, na regra 5
  de `.claude/rules/scheduler.md`. Sobram a `main` e a `scaffold/nextjs-supabase-scheduler`. A cópia da chave que havia na worktree
  se foi: no passo "sem a chave" do roteiro das Atividades, comente a linha com `#` em vez de apagar.
- **Decisões (pendência 4), tomadas pela sessão por delegação do dono, reversíveis:** (a) teto diário de e-mails de login: **aceitar o
  teto atual** (3 links a cada 5 min; e-mail inexistente não envia nada; um teto no app só mudaria quem corta, e o que reduz abuso é
  limite por IP na hospedagem), sem tabela nem migration; (b) hospedagem: **Railway** (app e Postgres no mesmo projeto e região, pela
  rede privada: resolve o TLS sem validação, permite tirar o banco da internet pública e dispensa o `maxDuration` do cadastro com
  IA). O `CLAUDE.md` ("deployed to Vercel") foi trocado na fatia de deploy (2026-12-22), com o OK do dono.
- **Achado:** `.claude/rules/scheduler.md` (linhas 11 a 16) ainda descreve o parser `.md` cancelado e uma IA que "nunca divide
  tarefas"; nas Atividades a IA propõe etapas. A regra é carregada ao mexer em `src/lib/ai/`; atualizar com o OK do dono.
- **Excluir atividade (pedido do dono em 2026-12-22), PR #10, mergeado (`fd94faa`).** Decisões da sessão, reversíveis: exclusão
  definitiva de qualquer atividade (ativa, pausada, concluída ou proposta ainda não aprovada), com as etapas e o tempo registrado, pela
  cascata que o banco já tinha: **sem migration** (o gatilho append-only aceita o DELETE em cascata); confirmação em dois passos na
  seção "Situação", que diz quantas etapas e quanto tempo se perdem, com o foco no "Cancelar"; ao excluir, volta para `/atividades` (`replace`: o Voltar não cai na página apagada);
  sem desfazer nem lixeira; apagar uma etapa com tempo registrado continua proibido (P14). O plano de 2026-12-07 deixara "apagar
  atividade" fora do escopo: isto o supera. O botão não estava nas maquetes aprovadas (conferir o visual). Falta ver no app real: o
  clique, o foco e o redirect não têm teste de DOM (não há jsdom). No deploy, conferir a cascata com o gatilho num Postgres real,
  junto da "Concorrência real".
- **Item 10 (erros de página com SQL e parâmetros no log): deixado para depois do deploy, por decisão da sessão (reversível).** Os
  parâmetros são ids e datas, sem texto do usuário, e na Railway o log é só do dono; vale reavaliar olhando o log real, ou antes se
  o log passar a ir para um serviço de terceiros. A correção, se vier: um helper que captura o erro da leitura nas 4 páginas
  (`hoje`, `atividades`, `atividades/[id]`, `rotina`) e relança só com `describeDbError`.
- **Deploy na Railway (branch `feat/deploy-railway`, 2026-12-22):** o dono mandou começar. Passo a passo no painel em
  [`docs/deploy-railway.md`](../../deploy-railway.md): serviço do GitHub no mesmo projeto do Postgres, `DATABASE_URL` por referência
  (`${{Postgres.DATABASE_URL}}`, URL privada), segredo de login novo, `BETTER_AUTH_URL` com o domínio gerado (dois deploys),
  healthcheck `/api/auth/ok`, `RAILPACK_NODE_VERSION=26` e Serverless desligado. **Sem `railway.json`:** a Railway descontinuou a
  configuração por arquivo (deixa de valer em 2027-01-01). Conferido numa cópia limpa do `HEAD` (Node 26.13.1, npm 11.20): `npm ci`
  em 27 s, build em 33 s, `/login` e `/api/auth/ok` com 200 sem banco, rotas protegidas com 307. O `engines` segue `>=22.13.0`: se o
  log de build da Railway mostrar outro Node, fixe-o ali. **Falta o dono** (conta e segredos dele): criar o serviço, colar as
  variáveis e gerar o domínio. Depois a sessão confere de fora (redirecionamentos, cabeçalhos, TLS) e fecham-se os itens 7 a 9 e 11. O
  `PRD_Cadence.md` ainda diz "Deploy: Vercel" (linha 112); não foi editado, e o `CLAUDE.md` o sobrepõe.

## Atualização de 2026-12-28

- **Deploy no ar na Railway** (commit `6085eb6`), com o domínio gerado, sem domínio próprio por enquanto. Login
  por link conferido pelo dono no endereço publicado. O Node do build é o 22.24.0 (vem do `engines`); os testes rodam no 26.
- **Login passa a valer 90 dias** sem abrir o app (pedido do dono; era 7, o padrão do Better Auth). Não há botão de sair:
  para derrubar todas as sessões (aparelho perdido), trocar o `BETTER_AUTH_SECRET` na Railway, clicar em **Deploy** e tirar o
  aparelho da conta de e-mail (quem o tiver pode pedir um link novo). `DELETE FROM session` apaga de vez as sessões antigas.
- **A sessão que já existe passa a 90 dias** ao abrir o app depois do deploy, se ainda não tiver vencido (7 dias
  contados da última renovação; abrir o app renova).
- **Também nesta branch (`feat/sessao-90-dias`):** cabeçalhos de segurança em `next.config.ts` (HSTS, `nosniff`,
  proibido abrir em iframe, `Referrer-Policy`, sem `X-Powered-By`), favicon (`src/app/icon.svg`; era o único 404) e a
  correção do `SessionRefresh`, que não lia a resposta e deixava o pedido aberto no navegador.

### Conferências em produção (2026-12-28, Playwright com o Edge, dados reais, medidas do PC do dono)

Tudo criado pelo teste foi apagado, a Rotina ficou como estava e a sessão de teste foi encerrada.

- **Fluxo:** Rotina (mudar, salvar, recarregar), atividade com IA, aprovar o plano, iniciar/parar/registrar no Hoje,
  excluir (a cascata com o gatilho append-only funciona no Postgres real).
- **Regras:** alerta de inviabilidade no Hoje, sem botão de fechar; nenhum período passou de 80%; pausar tira do
  Hoje e retomar devolve.
- **Bordas:** 390 e 768 px sem rolagem horizontal; salvar offline mostra erro e não grava; e-mail não cadastrado
  recebe a mesma frase; sem sessão (ou com a sessão encerrada) vai para `/login`, inclusive ao salvar.
- **Acessibilidade (axe, WCAG 2.1 AA):** nenhuma violação em `/login`, `/hoje`, `/atividades`, `/atividades/nova`,
  `/rotina` e na revisão do plano. Falta o leitor de tela, com uma pessoa.
- **Latência:** abrir `/rotina` mediana 463 ms, pior 570 ms (5 vezes); salvar mediana 327 ms, pior 834 ms (6). IA, da
  criação à revisão: mediana 5,4 s, pior 7,0 s (5 cadastros).
- **Concorrência:** "Aprovar plano" em duas abas salva nas duas e não duplica etapa. **10 pedidos de link ao mesmo
  tempo: nenhum e-mail saiu** (o limite recusa a mais de propósito; a tela diz "enviamos um link" mesmo assim); o
  pedido seguinte, sozinho, chegou. Só acontece quando os links ativos mais os pedidos simultâneos passam de 3.
- **Não coberto:** segundo usuário, renovação do cookie no dia seguinte, aviso de etapa que passou do estimado. O
  script ficou só na pasta temporária da sessão (não está no repositório).

### Falta (dono)

1. Mergear a `feat/sessao-90-dias` ("Create a merge commit"); a Railway publica sozinha. Depois,
   `git switch main` e `git pull`.
2. Olhar uma vez os Deploy Logs na Railway (nenhuma sessão tem acesso a eles).
3. Telas novas (Foco, Cronograma, Projetos): começar pela spec e pela maquete.

## Onde paramos

- **`main` = `52e6916`** (PR #4 do Perfil de rotina, PR #5 das Atividades, PR #6 deste handoff, PR #7 do design e
  PR #8 da fatia pré-deploy, todos mergeados com "Create a merge commit"). `npm run test` = 602 testes em 56
  arquivos, lint e typecheck sem erros. `src/lib/scheduler/` não mudou desde o scaffold.
- **PR #7 (`feat/design-navegacao`):** menu, Hoje, Atividades, Nova atividade e revisão do plano no design aprovado,
  5 commits. **PR #8 (`feat/pre-deploy`):** V11 (`newSessionKey`), risco 16 (atomicidade do limite de links),
  `maxDuration` do cadastro com IA e a reavaliação do `npm audit`, 4 commits (detalhes em "Antes do deploy
  público"). Revisão independente do #8: aprovada com ressalvas (4 nits, todos aplicados); o teste dos 25 pedidos
  falha no código antigo ("expected 25 to be less than or equal to 3") e passa no novo. Conferido em 2026-12-17: o #7
  foi mergeado antes do #8, a `main` ganhou 11 commits desde o `e6d532f` (5 do design, 4 da pré-deploy e os 2 merges)
  e a árvore dela é idêntica à da ponta da `feat/pre-deploy`.
- **Telas:** `/login` e `/rotina` (design aprovado pelo dono; a Rotina só ganhou a barra "Salvar" acima
  do menu no celular); `/hoje`, `/atividades`, `/atividades/nova` e `/atividades/[id]` no design
  aprovado (maquetes na seção "Design" abaixo). Menu: abas no rodapé do celular, barra no topo a
  partir de 768 px; `/` redireciona. Foco, Cronograma e Projetos (PRD) **não existem** e não têm spec.
- **IA:** OpenAI `gpt-6.2-sol` pela API Responses (`src/lib/ai/`), saída estruturada estrita,
  `store: false`, só título, categoria e descrição vão no pedido. A IA só propõe; só o scheduler
  distribui tempo; nada entra sem aprovação do dono. Chave `OPENAI_API_KEY` opcional (sem ela, a
  atividade nasce com uma etapa manual). Se o log mostrar `erro da API (HTTP 4xx)`, troque
  `PROPOSAL_MODEL` em `src/lib/ai/request.ts`. O `npm run ai:try` com a chave real passou (V3).
- **Banco:** Postgres na Railway, migrations 0000–0003 aplicadas. O usuário do dono já existe
  (**não rodar `create-user` de novo**).
- **Conferido à mão pelo dono, com banco, e-mail e IA reais:** login pelo link, persistência da
  Rotina por 4 dias, cadastro de atividades com etapas propostas pela IA, telas Hoje e
  Atividades abrindo.

## Pendências do dono

1. **Chave da IA na pasta principal.** O `OPENAI_API_KEY` foi posto no `.env.local` da worktree
   `..\Cadance-atividades`. Para rodar a IA pela pasta principal:
   `Copy-Item ..\Cadance-atividades\.env.local .env.local` (o da worktree é igual ao daqui, mais a chave).
2. **Roteiros manuais do `README.md`** que ainda não foram percorridos: o novo do design (menu,
   Hoje e Atividades, em celular e computador, com banco e IA reais), Atividades (aprovar o plano,
   registrar sessão, alerta de inviabilidade, pausar, segundo usuário) e Perfil (janela anônima:
   e-mail inexistente, 4º pedido de link, segundo navegador, link em outro navegador, offline,
   sessão apagada ao salvar, maquete em 3 larguras, renovação do cookie no dia seguinte).
3. **Limpeza (nada foi apagado):** a worktree `..\Cadance-atividades` (tem uma cópia do
   `.env.local` e `node_modules`) e as branches já mergeadas `feat/perfil-de-rotina`, `feat/atividades`,
   `feat/design-navegacao` e `feat/pre-deploy` (local e remota), mais as antigas `docs/*`, `fix/*`, `chore/*` e
   `scaffold/*`.
   Só apagar com o OK do dono: `git worktree remove ..\Cadance-atividades`, `git branch -d …`,
   `git push origin --delete …`.
4. **Antes de qualquer deploy público**, a lista abaixo. Duas decisões são suas: o teto diário de e-mails de login
   (exige tabela nova e migration na sua Railway) e a hospedagem (Vercel × Railway, que também define o TLS).

## Design (navegação, Hoje e Atividades): implementado, falta o dono ver no app real

Fatia só de apresentação, no processo **maquete → aprovação do dono → código**. As maquetes foram
aprovadas e o código entrou na `main` pelo PR #7 (branch `feat/design-navegacao`); nenhuma lógica nem `src/lib/` mudou.
Regras do PRD respeitadas: o Hoje mostra **só hoje**, a folga do dia fica à vista, o dia nunca enche
a 100% e o alerta de inviabilidade fica no topo do conteúdo e **sem botão de fechar**.

- **Maquetes aprovadas** (canvas privado, 17 artboards em 4 fileiras: Hoje, Atividades e Estados no celular,
  390 px; Computador, 1280 px): https://claude.ai/artifact/8fcjBz5WPfPtijn2pTAZ48 (slug
  `3e14406d-bbba-49e3-9c02-fd3d9a726b5d`). Cada artboard é um `project/*.dc.html`: para mudar,
  `read_file`, edite e `publish_files` (`mode` `patch`, um publish por vez). A da Rotina segue em
  https://claude.ai/artifact/MD2xshaMnzPknenb9SSxmh.
- **O que entrou:**
  1. **Menu** (`src/components/app-nav.tsx`): abas no rodapé do celular (Hoje · Atividades · Rotina, ícone e
     rótulo) e barra no topo a partir de 768 px, com a marca "Cadence". Detalhe e formulário
     (`/atividades/[id]`, `/atividades/nova`) tiram o menu do celular (`mobile="hidden"`) e trazem "‹ Atividades"
     e a ação fixa no rodapé. Utilitários `max-md:pb-tabbar` e `bottom-tabbar` (em `globals.css`) dão a folga
     da barra. A Rotina, já aprovada, só ganhou a barra "Salvar rotina" acima das abas no celular (OK do dono).
  2. **Hoje** (`src/app/hoje/*`): "Folga do dia" no alto (soma dos períodos), folga de cada período num chip, só a
     **próxima** etapa (a primeira do dia) com o "Iniciar" grande (PRD §7), alertas estruturados (`alert-copy.ts`
     devolve título, corpo e saídas; durações em mono), o de prazo inviável expandido e os demais compactos, todos
     sem botão de fechar, e estados vazios com botão. Computador: períodos em 3 colunas.
  3. **Atividades:** lista agrupada por situação com progresso (`activity-progress.ts`), `/atividades/nova` em tela
     própria (categoria em botões, cartão "Gerando a proposta da IA…"), revisão do plano com a faixa de situação por
     etapa (só depois de o plano ser salvo), cartão de progresso e resumo fixo "N de M etapas aprovadas · X entram no
     cronograma" (`summarizeDraft`). Computador: lista em linhas; revisão em duas colunas.
  4. **Peças compartilhadas** em `src/components/`: `icons`, `duration`, `chip`, `progress-bar`.
- **Decisões da sessão** (o dono delega; todas reversíveis):
  - O `<h1>` "Hoje" e a data vêm **antes** dos alertas (como na maquete); os alertas seguem acima de todo o plano. O
    teste que exigia os alertas antes do `<h1>` foi ajustado.
  - O cronômetro continua `mm:ss` (a maquete mostrava `hh:mm:ss`; o formato é de `record-draft.ts`, fora desta fatia).
  - "Aprovar" não fica desabilitado em etapa sem minutos (a maquete mostrava desabilitado): isso mudaria comportamento,
    e a regra A14 supõe a caixa livre.
  - Atividade concluída não mostra barra de progresso (o selo "Concluída" basta). Na revisão, no computador, a coluna
    da esquerda tem 340 px e a etapa vira uma linha só a partir de 1280 px.
  - Em `new-activity-form.tsx` os botões de rádio da categoria têm `name` (o teclado agrupa) e o botão de envio recebe
    o foco antes de o `fieldset` ser desabilitado na espera. Rolagem por foco: `scroll-padding-bottom` no celular.
  - **`rounded-xl` vale 19,6 px neste tema** (`--radius-xl`): UI nova usa `rounded-[12px]` (botões), `[10px]` (campos)
    e `[14px]` (cartões). Ver `.claude/memory/radius-xl-tem-19-6px.md`.
  - Contraste medido: `text-destructive` (#EF4444) sobre `bg-destructive/10` dá 4,74:1 no fundo da página e 4,35:1
    dentro de cartão (mínimo 4,5); o código novo usa `text-red-300` (cerca de 9:1). `text-warning` sobre
    `bg-warning/15` passa (7,1:1 e 6,5:1).
- **Verificação:** typecheck, lint e `npm run test` verdes; as telas reais foram renderizadas (HTML estático com o
  CSS real do Tailwind, Edge sem cabeça em 390 e 1280 px) e comparadas com as maquetes; duas revisões de código
  independentes, sem item bloqueante. **Ainda não vistas pelo dono no app real** (banco e IA): percorrer o roteiro do
  design no `README.md`.
- **Fora das maquetes, de propósito** (não existe ou não tem spec): Foco (o "iniciar" fixo da PRD fica para ele,
  porque o cronômetro vive dentro de cada bloco), Cronograma, Projetos, blocos externos do Google Calendar (a spec
  pede espaço reservado), saídas do alerta como botões, horário nos blocos.
- **Pontos soltos** (baixo risco): o conteúdo da Rotina no computador fica 8 px mais à esquerda que o das outras telas
  (`px-4` contra `px-6`; é a tela aprovada, uma linha se o dono quiser alinhar); não há "Pular para o conteúdo"; o
  `FOCUS_CLASS`, os botões e o cartão de estado vazio se repetem entre `hoje/`, `atividades/` e `rotina/`
  (candidatos a `src/components/`); em `atividades/` o link "‹ Atividades", o plural de "etapa(s)" e a frase de
  progresso também se repetem (um `BackLink`, um `formatStepCount` e um `ProgressSummary` evitam que a lista e o
  cartão de Progresso divirjam); `NewActivityForm`, `PlanReview` e `StepFields` têm funções com mais de 50 linhas.

Outras frentes, em ordem de valor: (a) o que resta da **pré-deploy** (a parte de código saiu no PR #8; faltam as
decisões do dono e as conferências de deploy, na lista abaixo); (b) telas Foco,
Cronograma e Projetos: começar por spec e plano à mão (`docs/superpowers/specs/` e `plans/`; as
skills `superpowers:*` não existem nesta máquina); (c) dois PRs pequenos do scheduler, **só com
aprovação explícita do dono**: `esticarPrazoAte` devolve o próprio prazo quando não há bloco
depois dele (sugestão: `null`, o que muda tipo, spec e `gaps.test.ts`) e piso/validação de
`bufferPct`.

## Antes do deploy público

_Publicado: o que se conferia no deploy está em "Conferências em produção", acima. A lista abaixo é histórico._

- **Risco 16, atomicidade: feito** (2026-12-17, `feat/pre-deploy`). `requestMagicLink` agora **reserva a vaga** (linha
  `magic-link:reservation:<uuid>` em `verification`, validade de 60 s) **antes** de contar os links ativos e só então envia;
  apaga a reserva no `finally`. Sem trava nem transação (o pool tem 2 conexões e a biblioteca precisa de outra durante o
  envio: deadlock). Sob corrida recusa a mais, nunca envia a mais (25 pedidos de uma vez em PGlite: nenhum passa de 3;
  150 rodadas de 20 pedidos escalonados: sempre 3 envios). O PGlite enfileira as consultas, então a prova com duas
  conexões reais continua no item "Concorrência real" abaixo. O texto de "limite macio" no plano
  `2026-11-27-perfil-de-rotina.md` (linhas ~95, 1901 e 3221) está superado por isto. **Decisão do dono, pendente:** teto
  diário de e-mails. Um contador exige tabela nova e migration na Railway dele; hoje o teto é 3 links por janela de
  5 min (no máximo cerca de 860 e-mails por dia contra a cota da Resend), e o dono pode também só aceitar isso.
- **TLS** com a Railway é criptografado **sem validar o certificado** (decisão do dono de
  2026-11-27; reavaliar no deploy). **Hospedagem:** o `CLAUDE.md` diz Vercel; hospedar o Next na
  Railway resolveria o TLS e a latência. `BETTER_AUTH_URL` em `https` (cookie `Secure`).
- **`maxDuration`: feito** (2026-12-17, `feat/pre-deploy`): `export const maxDuration = 240` em
  `src/app/atividades/nova/page.tsx`. Pior caso da IA = 2 respostas fora do formato × 2 chamadas do SDK × 45 s = 180 s.
  Pela doc da Vercel, com Fluid Compute (ligado por padrão em projetos novos desde 23/04/2025) o padrão e o teto do
  Hobby já são 300 s: a linha é uma garantia explícita, não um aumento. Sem Fluid Compute a doc lida não traz os
  números (o teto pode ser menor: **conferir no deploy**). O valor vale no nível da **página** para as Server Actions
  dela; o Next exige literal. Se `AI_TIMEOUT_MS` ou as tentativas mudarem, ajuste o número. Falta anotar a latência
  real do `ai:try`.
- **Latência** de carregar `/rotina` e de salvar, medida no deploy (do PC ao banco nos EUA não vale).
- Concorrência real com **duas conexões num Postgres real** (`for update`, `unique`), o limite de links de login do
  `requestMagicLink` com pedidos simultâneos de verdade (esperado: no máximo 3 links) e o gatilho append-only fora do
  PGlite (`pg_trigger_depth()`). Isso grava em `verification` no banco, então só com o OK do dono (ou num banco à parte).
- **V11: feito** (2026-12-17): `newSessionKey()` (`src/lib/execution/sessionKey.ts`) usa `crypto.randomUUID` quando
  existe e, em http pelo IP da rede, monta o UUID v4 com `getRandomValues`; o registro no Hoje abre também no
  celular em `npm run dev`.
- Erros de página com o banco fora vão ao log do Next com SQL e parâmetros (ids e datas; sem
  texto). Contraste de `text-warning` sobre `bg-warning/15` e leitor de tela ainda não foram vistos.
- **`npm audit` reavaliado em 2026-12-17:** nada alcança o código em produção. Críticos: `vitest` →
  `tinypool` (só a ferramenta de teste; sai com o Vitest 5). Alto/moderado de `next@15.5.29`: só o `postcss`
  embutido nele (cadeia de CSS do build; o app não processa CSS de terceiros); a correção é o Next 16. Moderados de
  `drizzle-kit` → `esbuild` antigo (só o servidor de dev do esbuild) e `semver` nos plugins do ESLint (só dev;
  `npm audit fix` resolveria, sem mudança de major, mas mexe no `package-lock.json`: deixado de fora). Nenhuma ação
  antes do deploy; reavaliar ao subir para o Next 16 / Vitest 5. (`npm audit --omit=dev` não filtrou nada nesta
  versão do npm: confira o `package.json` para saber o que é dev.)

## Como retomar

1. `git status -sb` e `git log --oneline -5` na pasta principal; `git worktree list` (a worktree
   `..\Cadance-atividades` é resto). Mudanças não commitadas ou agentes que morreram com a sessão
   anterior: rode os gates e revise o diff antes de seguir; subagentes não sobrevivem à sessão.
2. `npm install` se o `package.json` mudou; depois `npm run test`, `npm run lint`,
   `npm run typecheck` (todos exit 0).
3. Confirme com o dono o que fazer (a recomendação atual está em "Atualização de 2026-12-28"). O dono **delega as decisões
   técnicas e de processo** à sessão; peça só o que é dele (chaves, `.env.local`, ações no
   navegador, `CLAUDE.md`/PRD/scheduler, migration na Railway dele) e feche cada etapa com uma
   recomendação e, no máximo, uma pergunta.

## Ambiente e armadilhas

- **Windows, 8 GB.** `npm`/`npx` pelo **PowerShell** (um hook reescreve comandos do Bash); no
  Bash só `git`. Passar opção a script: `npm run x '--' --opcao`.
- **Testes e memória:** o `vitest.config.ts` usa 1 worker e prazos de 30 s. Um programa pesado
  aberto (um jogo chegou a 15 GB de memória comprometida) deixa menos de 2 GB e a suíte morre
  com `Zone allocation failed` — sintoma: "out of memory" **sem nenhum teste vermelho**. Rode
  uma suíte por vez; um hook de fim de turno também roda `npm run test` (não deixe subagente
  testando ao mesmo tempo). Com memória sobrando: `npm run test '--' --maxWorkers=4`.
- **Git:** sem identidade global; commite com `git -c user.name=… -c user.email=…` copiados de
  `git log -1 --format='%an %ae'`. O `gh` **não está instalado**: PRs pelo link
  `https://github.com/gustavonunesx/Cadance/pull/new/<branch>`, mergeados com "Create a merge
  commit" (nunca squash). Commit e push só com o OK do dono (ele costuma dar). Mensagem de commit com acento:
  escreva-a num arquivo UTF-8 e use `git commit -F` (um `.ps1` sem BOM é lido como ANSI e estraga os acentos). O
  `NativeCommandError` que a PowerShell mostra com a saída do `git` é só stderr: confira o código de saída.
- **Hook `guard-main-branch`** (`.claude/hooks/guard-main-branch.mjs`): nega `git commit` e `git push` quando a branch atual é `main` ou
  `master` e, no push, também quando o texto do comando tem a palavra `main` ou `master` em qualquer lugar (um `echo` ou uma
  verificação já bastam: falso positivo). Faça a verificação num comando e o `git push` noutro, sem essas palavras.
- **`.env*`:** a ferramenta de leitura não abre (regra de permissão): não ler, não colar. Para
  `.env.local.example` só edição às cegas com `sed`, mostrando só a contagem de linhas.
- **Subagentes:** `code-reviewer` e `frontend-developer` não existem aqui: use `general-purpose`
  (com `model` explícito). A conta tem **limite de uso de 5 horas** (bateu uma vez em
  2026-12-15; os subagentes falham até renovar). Context7 está sem chave: leia a documentação
  pelo agente `web-fetch` ou pelos tipos instalados em `node_modules`.
- **Ver a UI real sem banco nem login:** renderize as páginas com `renderToStaticMarkup` num teste Vitest que troca
  `@/lib/auth`, `@/lib/db` e as consultas por dados em memória, compile o CSS com `@tailwindcss/postcss` a partir de
  `src/app/globals.css` e capture com o Edge sem cabeça. No Windows ele não monta página com menos de ~492 px de
  largura: ponha a página num `<iframe>` do tamanho que quiser. (O harness desta sessão ficou só na pasta temporária.)
- `npm run dev` suja o `package-lock.json` (patch do SWC): confira com `git diff --stat
  package-lock.json`. `npm run build` pede as 5 variáveis de ambiente (valores falsos servem:
  `$env:DATABASE_URL=…` no próprio processo) e não pode rodar com o `dev` aberto na mesma pasta.
- Regras que não mudam: `src/lib/scheduler/` só com aprovação explícita; a IA propõe e o
  scheduler distribui; textos visíveis em pt-BR; TypeScript estrito sem `any`; toda Server
  Action começa por `requireUser()`; nunca logar `.message` de erro do Drizzle nem texto do
  usuário; leituras de sessão no servidor sempre com `disableRefresh: true`.
