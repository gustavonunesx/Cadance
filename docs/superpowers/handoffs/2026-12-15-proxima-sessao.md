# Handoff — próxima sessão (2026-12-15)

> **Retome por aqui.** Estado do projeto no fim de 2026-12-15, com tudo mergeado na `main`. Os
> handoffs [`2026-11-27-execucao-perfil-de-rotina.md`](2026-11-27-execucao-perfil-de-rotina.md) e
> [`2026-12-10-execucao-atividades.md`](2026-12-10-execucao-atividades.md) ficam como histórico
> (tarefas, revisões, verificações V#, decisões P1–P16); este arquivo prevalece sobre eles e sobre
> `docs/STATUS.md` no que fazer agora.

## Onde paramos

- **`main` = `ef3aa98`** (PR #4 do Perfil de rotina e PR #5 das Atividades, ambos mergeados com
  "Create a merge commit"). `npm run test` = 509 testes em 50 arquivos; lint, typecheck e
  `npm run build` verdes. `src/lib/scheduler/` não mudou desde o scaffold.
- **Telas:** `/login` e `/rotina` (design aprovado pelo dono); `/hoje`, `/atividades` e
  `/atividades/[id]` funcionam, mas com **layout e copy provisórios** (P16: só a Rotina tem
  maquete). Menu "Hoje · Atividades · Rotina"; `/` redireciona. Foco, Cronograma e Projetos (PRD)
  **não existem** e não têm spec.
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
2. **Roteiros manuais do `README.md`** que ainda não foram percorridos: Atividades (aprovar o plano,
   registrar sessão, alerta de inviabilidade, pausar, segundo usuário) e Perfil (janela anônima:
   e-mail inexistente, 4º pedido de link, segundo navegador, link em outro navegador, offline,
   sessão apagada ao salvar, maquete em 3 larguras, renovação do cookie no dia seguinte).
3. **Limpeza (nada foi apagado):** a worktree `..\Cadance-atividades` (tem uma cópia do
   `.env.local` e `node_modules`) e as branches já mergeadas `feat/perfil-de-rotina` e
   `feat/atividades` (local e remota), mais as antigas `docs/*`, `fix/*`, `chore/*` e `scaffold/*`.
   Só apagar com o OK do dono: `git worktree remove ..\Cadance-atividades`, `git branch -d …`,
   `git push origin --delete …`.
4. **Antes de qualquer deploy público**, a lista abaixo.

## Próximo passo recomendado: design (navegação, Hoje e Atividades)

Fatia só de apresentação, no mesmo processo da Rotina: **maquete → aprovação do dono → código**.

1. Branch nova a partir da `main` (ex.: `feat/design-navegacao`); no primeiro commit, nada de código.
2. Ler o `guide` de design do servidor de artefatos (`mcp__claude-artifacts__guide`) antes de criar a
   maquete. Publicar as maquetes como artefatos **privados** (navegação, Hoje, lista de Atividades
   e revisão da atividade), celular primeiro (320–430 px) e depois computador. Referência visual:
   a maquete da Rotina, https://claude.ai/artifact/MD2xshaMnzPknenb9SSxmh.
3. Regras do PRD que a maquete tem de respeitar: o Hoje mostra **só hoje**, a folga do dia fica à
   vista, nunca se enche o dia a 100%, e o alerta de inviabilidade fica sempre no topo e **sem
   botão de fechar**. Textos em pt-BR ("1h30", "40 min").
4. Com a maquete aprovada: trocar só componentes de apresentação (`src/app/hoje/*`,
   `src/app/atividades/*`, `src/components/app-nav.tsx`), tirar as marcas `LAYOUT PROVISÓRIO` e
   `COPY PROVISÓRIA`, sem mexer em lógica nem em `src/lib/`. Testes só onde houver lógica; revisão
   independente antes do PR.

Outras frentes, em ordem de valor: (a) fatia **pré-deploy** (lista abaixo); (b) telas Foco,
Cronograma e Projetos: começar por spec e plano à mão (`docs/superpowers/specs/` e `plans/`; as
skills `superpowers:*` não existem nesta máquina); (c) dois PRs pequenos do scheduler, **só com
aprovação explícita do dono**: `esticarPrazoAte` devolve o próprio prazo quando não há bloco
depois dele (sugestão: `null`, o que muda tipo, spec e `gaps.test.ts`) e piso/validação de
`bufferPct`.

## Antes do deploy público

- **Risco 16:** o limite de 3 links de login ativos não é atômico (25 pedidos simultâneos mandaram
  25 e-mails) e não há teto diário.
- **TLS** com a Railway é criptografado **sem validar o certificado** (decisão do dono de
  2026-11-27; reavaliar no deploy). **Hospedagem:** o `CLAUDE.md` diz Vercel; hospedar o Next na
  Railway resolveria o TLS e a latência. `BETTER_AUTH_URL` em `https` (cookie `Secure`).
- **`maxDuration` ≥ 180 s** no cadastro com IA (a espera chega a uns 3 minutos: 45 s por
  tentativa, com novas tentativas) e anotar a latência real do `ai:try`.
- **Latência** de carregar `/rotina` e de salvar, medida no deploy (do PC ao banco nos EUA não vale).
- Concorrência real com **duas conexões num Postgres real** (`for update`, `unique`) e o gatilho
  append-only fora do PGlite (`pg_trigger_depth()`).
- `crypto.randomUUID()` só existe em `https`/`localhost` (V11): o registro no Hoje quebra se
  aberto por IP da rede em http.
- Erros de página com o banco fora vão ao log do Next com SQL e parâmetros (ids e datas; sem
  texto). Contraste de `text-warning` sobre `bg-warning/15` e leitor de tela ainda não foram vistos.
- `npm audit`: os críticos são o `tinypool` do Vitest (ferramenta de teste); só saem com o Vitest 5
  (mudança grande). Reavaliar `minimatch` e `@typescript-eslint/*` com `npm audit fix --dry-run`.

## Como retomar

1. `git status -sb` e `git log --oneline -5` na pasta principal; `git worktree list` (a worktree
   `..\Cadance-atividades` é resto). Mudanças não commitadas ou agentes que morreram com a sessão
   anterior: rode os gates e revise o diff antes de seguir; subagentes não sobrevivem à sessão.
2. `npm install` se o `package.json` mudou; depois `npm run test`, `npm run lint`,
   `npm run typecheck` (todos exit 0).
3. Confirme com o dono o que fazer (a recomendação acima é o design). O dono **delega as decisões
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
  commit" (nunca squash). Commit e push só com o OK do dono (ele costuma dar).
- **`.env*`:** a ferramenta de leitura não abre (regra de permissão): não ler, não colar. Para
  `.env.local.example` só edição às cegas com `sed`, mostrando só a contagem de linhas.
- **Subagentes:** `code-reviewer` e `frontend-developer` não existem aqui: use `general-purpose`
  (com `model` explícito). A conta tem **limite de uso de 5 horas** (bateu uma vez em
  2026-12-15; os subagentes falham até renovar). Context7 está sem chave: leia a documentação
  pelo agente `web-fetch` ou pelos tipos instalados em `node_modules`.
- `npm run dev` suja o `package-lock.json` (patch do SWC): confira com `git diff --stat
  package-lock.json`. `npm run build` pede as 5 variáveis de ambiente (valores falsos servem:
  `$env:DATABASE_URL=…` no próprio processo) e não pode rodar com o `dev` aberto na mesma pasta.
- Regras que não mudam: `src/lib/scheduler/` só com aprovação explícita; a IA propõe e o
  scheduler distribui; textos visíveis em pt-BR; TypeScript estrito sem `any`; toda Server
  Action começa por `requireUser()`; nunca logar `.message` de erro do Drizzle nem texto do
  usuário; leituras de sessão no servidor sempre com `disableRefresh: true`.
