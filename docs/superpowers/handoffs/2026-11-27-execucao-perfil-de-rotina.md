# Handoff de execução — Perfil de rotina (2026-11-27)

> **Histórico: o Perfil de rotina está mergeado na `main` (PR #4, `7d5bf1f`).** Para o estado atual
> e o que fazer agora, leia [`2026-12-15-proxima-sessao.md`](2026-12-15-proxima-sessao.md). Este
> arquivo guarda a execução do plano
> [`docs/superpowers/plans/2026-11-27-perfil-de-rotina.md`](../plans/2026-11-27-perfil-de-rotina.md)
> (tarefas, verificações V#, revisões e as decisões de 2026-12-15).

## Onde paramos (2026-12-15)

- T1 a T5 feitas e enviadas; na T6 faltam só os Steps 2 e 3. A branch inteira foi revisada e
  os achados corrigidos. `npm run test` = 243, lint e typecheck verdes (2026-12-15); build
  verde em 2026-12-11 (não rodado de novo depois das correções de 2026-12-15).
- **Ambiente pronto:** `.env.local` preenchido pelo dono; `db:migrate` aplicado (TLS 1.3;
  V9 e V13 ok); usuário do dono criado (**não rodar `create-user` de novo**); contra o banco
  real, os redirecionamentos sem cookie e com cookie inválido conferem (resto do V7).
- **Conferido pelo dono em 2026-12-15 (login real):** o e-mail com o link chegou (V15) e o
  link abriu direto na Rotina, com os valores salvos em 2026-12-11: a entrada pelo link e a
  persistência no banco da Railway funcionam, quatro dias depois. A Rotina é a única tela
  desta branch (além de `/login`); Hoje e Atividades só existem em `feat/atividades`.
- **Atividades:** implementada e revisada em 2026-12-11 (tarefas 1–9, com os defaults de
  P1–P16 do [plano](../plans/2026-12-07-atividades-e-planejamento-ia.md)) na branch
  `feat/atividades`, numa worktree ao lado desta pasta (`..\Cadance-atividades`). Falta o que
  depende do dono; ver `docs/superpowers/handoffs/2026-12-10-execucao-atividades.md`
  **naquela** branch. O PR dela vem depois do desta.
- **Revisão independente dos 2 últimos commits de código (2026-12-15):** aprova com ajustes,
  sem crítico nem alto. Corrigido em `4be2ed8`: o log da biblioteca de login não traz mais o
  token, a consulta nem o endereço do banco (risco 17 fechado); o código do erro do banco sai
  também sem `cause`; e há teste ligando o `SessionRefresh` à rota e ao layout. Aceito: aba
  visível por mais de 7 dias sem recarregar não renova a sessão.
- **Decisão delegada (2026-12-15):** o dono pediu que a sessão decidisse o resto; ver
  "Decisões de 2026-12-15". Resumo: abrir já o PR `feat/perfil-de-rotina` → `main` (o que
  sobrou do roteiro vira checklist pré-deploy); testar as Atividades na worktree; riscos 16 e
  17, TLS, hospedagem e latência ficam para o pré-deploy.

## Decisões de 2026-12-15

O dono pediu que a sessão analisasse e decidisse o resto ("o que é melhor pra gente poder
prosseguir"). Tudo abaixo é reversível; `CLAUDE.md`, `PRD_Cadence.md` e `src/lib/scheduler/`
continuam só com aprovação explícita dele.

1. **O PR do Perfil de rotina já pode abrir.** Mergear na `main` não dispara deploy pelo
   repositório (não há `vercel.json` nem workflow). Conferido com banco e e-mail reais:
   entrada pelo link e persistência (4 dias), mais `/rotina` sem cookie e com cookie
   inválido. O resto do roteiro do `README.md` (janela anônima, segundo navegador, link em
   outro navegador, offline, sessão apagada ao salvar, maquete em 3 larguras, renovação no
   dia seguinte) vira **checklist pré-deploy**: e-mail inexistente e 4º pedido já têm teste
   automático. O corpo do PR diz o que foi e o que não foi conferido à mão.
2. **Defaults P1–P16 das Atividades aceitos**, todos (já estão implementados). Só P6 e P7
   custariam uma migration para trocar; ficam, porque protegem os dados entre usuários e
   evitam registro duplicado.
3. **Copy provisória** (login, e-mail, erro, Hoje, Atividades) fica como está, marcada
   `COPY PROVISÓRIA`; uma revisão de texto única quando as telas existirem.
4. **Risco 16, TLS sem validar o certificado, hospedagem e `maxDuration` da IA** ficam para
   uma fatia "pré-deploy", antes de qualquer publicação (o risco 17 foi corrigido no mesmo
   dia, em `4be2ed8`). A latência medida no PC (Brasil) contra o banco (EUA) não representa o
   deploy: o Step 3 da T6 vira medida no deploy.
5. **Atividades:** testar na worktree `..\Cadance-atividades`. As migrations 0001–0003 só
   rodam na Railway com o OK do dono.

## Estado do repositório

- Branch de trabalho: `feat/perfil-de-rotina` = `main` (`eec15c6`) + specs, handoff
  e STATUS (`136699f`..`0cd1e7f`) + plano (`1a90eab`) + merge de
  `docs/railway-no-lugar-do-supabase` (Supabase → Railway em CLAUDE.md/PRD).
- Nenhuma dessas branches de docs foi mergeada na `main` ainda. Quando o Perfil
  de rotina fechar: PR `feat/perfil-de-rotina` → `main` (o `gh` não está
  instalado nesta máquina: abra o PR pelo link
  https://github.com/gustavonunesx/Cadance/pull/new/feat/perfil-de-rotina e mergeie com
  "Create a merge commit", não squash, para a `feat/atividades` empilhar sem conflito).

## Autorização (dada pelo dono em 2026-11-27, "APROVO E PROSSIGA")

- **Implementação liberada:** instalar dependências, escrever código, usar
  subagentes implementadores — **em série, uma tarefa por vez**.
- **Propostas técnicas aprovadas:** Better Auth 1.7.28 (exato), Drizzle 0.45 /
  drizzle-kit 0.31, PGlite nos testes, Resend, estrutura de arquivos do plano.
- **Defaults do plano aceitos** (são decisão do dono): TLS com a Railway
  criptografado **sem validar o certificado do servidor** (reavaliar no deploy;
  hospedar o Next na Railway resolve); limite global de 3 links de login ativos;
  copy provisória do login/e-mail (constantes `COPY PROVISÓRIA`); sem botão
  "Sair"; sem role de banco restrita.
- **Commit e push:** o dono pediu que, se o limite da sessão estiver para
  acabar, o estado seja documentado, commitado e enviado. Prática adotada:
  commit local ao fim de cada tarefa concluída e push da branch nesse ponto.
- **Continua valendo:** `src/lib/scheduler/` não muda sem aprovação explícita;
  `CLAUDE.md` e `PRD_Cadence.md` só mudam com aval do dono (o bloco "Current
  state" do `CLAUDE.md` foi pedido por ele em 2026-11-27).

## Como retomar

1. `git fetch` (se for outra máquina) e `git switch feat/perfil-de-rotina`; `git log --oneline -8`.
2. `git status --short`. Mudanças não commitadas = tarefa que estava em andamento
   quando a sessão caiu (ver "Se a sessão caiu").
3. A próxima tarefa é a primeira que não está "feita" na tabela abaixo.
4. No PowerShell: `npm run test`, `npm run lint`, `npm run typecheck`. Os testes
   devem bater com a coluna "Testes" da última tarefa feita.
5. Execute a próxima tarefa como em "Processo por tarefa".

## Progresso

| Tarefa | Estado | Commit | Testes ao fim | Observações / V# |
| --- | --- | --- | --- | --- |
| T1 deps, shadcn, env | feita | `542aee7` (+ `8869f39` next 15.5.29) | 88 | V11 passou. `env.ts` lança sem variáveis: não importar em build/middleware antes do `.env.local` |
| T2 módulos puros (`availability`, `safeRedirectPath`) | feita; revisão independente: conformidade PASS, qualidade PASS com ajustes (0 bloqueio, 0 maior); endurecimento aplicado | `92ebc0d` + `cbff918` (endurecimento) | 148 (164 com o endurecimento) | +2 testes em `safeRedirectPath` (ramo `catch`, caractere de controle). Endurecimento: `safeRedirectPath` recusa protocolo que não seja http(s), entrada não string e mais de 2048 caracteres; teste do `userId` em `slotsToRows` deixou de ser vazio; teste de `userId` removido pelo Zod; `NaN`/`Infinity` em horas |
| T3 Drizzle, migration, queries | feita; revisão independente: conformidade PASS, qualidade PASS com ajustes (1 maior + menores corrigidos) | `5c7013a` | 154 (170 com o endurecimento da T2) | V1, V2, V6, V8, V10, V12 passaram; V9 e a metade real do V13 passaram em 2026-12-11 com o ambiente real (ver "Resultados" e "Notas de execução (T3)") |
| T4 login (Better Auth, middleware, `requireUser`) | feita; revisões independentes: conformidade PASS, qualidade PASS com ajustes (0 bloqueio, 0 maior), segurança APROVA com ajustes (0 crítico/alto); endurecimento aplicado (2026-12-03) | `aa306e2` + `f4b227f` (lançador do Vitest) + `9395691` (endurecimento) | 188 (208 com o endurecimento) | V1, V3, V4, V5 (automática), V7 (com ressalva), V14 e V16 passaram; o Step 11 (login real) foi cumprido pelo dono em 2026-12-15 (e-mail e entrada pelo link). Ver "Notas de execução (T4)" |
| T5 tela Rotina | feita; revisão independente: PASS com ajustes (0 bloqueio, 1 maior corrigido, menores corrigidos) (2026-12-03) | `f3757fa` + `17c3fbc` (correções) | 225 | Step 6 (verificação manual) passou para o roteiro do README. Ver "Notas de execução (T5)" |
| T6 README (preparo + roteiro manual) | **parcial:** Steps 1 (README), 4 (`npm audit`) e 5 (`CLAUDE.md`, aprovado em 2026-12-07) feitos; Step 2: entrada pelo link e persistência conferidas pelo dono em 2026-12-15, o resto do roteiro vira checklist pré-deploy; Step 3 (latência): medir no deploy | — | 225 | já dá para abrir o PR para a `main` (ver "Decisões de 2026-12-15") |
| Revisão da branch inteira (antes do PR) | feita; achados corrigidos (2026-12-08) | `3604901` + `8c7ffc7` | 233 | ver "Revisão da branch inteira" |
| Revisão dos 2 commits pós-revisão | feita; aprova com ajustes (0 crítico/alto, 1 médio, 3 baixos): 3 corrigidos, 1 aceito (2026-12-15) | `4be2ed8` + `fca0472` (Vitest) | 243 | ver "Revisão dos commits pós-revisão (2026-12-15)" |

## Processo por tarefa (série)

1. **Implementador** (`general-purpose`, sonnet): recebe a seção `## Task N` do
   plano + linhas 1–170 (contexto). Regras: só os arquivos de `Files:`; **não
   commita**; npm no PowerShell; sem segredos; executa e registra os V# da
   tarefa; relatório ≤ 40 linhas.
2. **Controlador** (sessão principal): roda `test`, `lint`, `typecheck` (e
   `build` quando o plano pede) e confere `git status` contra `Files:`.
3. **Revisor independente** (somente leitura; dois veredictos: conformidade com
   plano/spec + qualidade/segurança) em T2–T5. T1 e T6: gates + conferência do
   diff. Correções por novo implementador; o controlador recommita.
4. **Commit** (mensagem sugerida no plano + trailer Co-Authored-By), atualização
   desta tabela e push.

## Pendências do dono

**Feitas** (ambiente real, 2026-12-11): Postgres na Railway, conta e chave do Resend,
`BETTER_AUTH_SECRET` e `BETTER_AUTH_URL`, `.env.local`. Nada disso se repete.

**Em aberto** (nada bloqueia o PR do Perfil de rotina; ver "Decisões de 2026-12-15"):

1. Aprovar a copy provisória (login, e-mail, `src/app/error.tsx`, Hoje e Atividades) numa
   única passada, quando as telas das Atividades existirem.
2. **Antes do deploy público** (achado das revisões da T4; plano, "Riscos" 16): o limite de 3
   links não é atômico (25 pedidos simultâneos mandaram 25 e-mails) e não há teto diário.
   Também: hospedagem, TLS sem validar o certificado e a latência (T6, Step 3). O risco 17
   (token no log com o banco fora) foi fechado em `4be2ed8`.
3. O que sobrou do roteiro manual do `README.md` (checklist pré-deploy).
4. Atividades: ver o handoff daquela branch (migrations 0001–0003, chave da IA e roteiro).

## Ambiente e armadilhas

- `npm`/`npx` **pelo PowerShell** (um hook reescreve comandos do Bash).
- Testes: use `npm run test`. Com o terminal em `c:\` (minúsculo, comum no VS Code) os
  `vi.mock` de `@/...` deixam de casar; o `scripts/vitest.mjs` corrige reabrindo o Vitest no
  caminho canônico. `npx vitest run <arquivo>` direto num terminal `c:` continua falhando nos
  testes com `vi.mock`.
- Esta máquina não tem identidade git configurada: use
  `git -c user.name=<nome> -c user.email=<email> commit …`, copiando de
  `git log -1 --format='%an %ae'`. Não altere a config global sem o dono.
- `.env.local.example` não pode ser lido pela ferramenta (regra de permissão); o
  plano o sobrescreve por inteiro.
- Agentes `code-reviewer`/`frontend-developer` e skills `superpowers:*` não
  existem nesta sessão: use `general-purpose` e siga o plano à mão. O Context7
  pode estar sem chave.
- `npm run dev` suja o `package-lock.json` (patch do SWC): confira com
  `git diff --stat package-lock.json` e restaure se for só ruído.
- `npm run build` sem `.env.local` compila e falha em "Collecting page data" (o `env.ts`
  lança). Para só validar o build, defina valores falsos para as 5 variáveis no próprio
  processo do PowerShell (`$env:DATABASE_URL=…`).
- **Memória:** a máquina tem 8 GB (cerca de 1 GB livre). O que estoura é a memória comprometida
  do Windows (RAM + arquivo de paginação): com um programa pesado aberto (um jogo chegou a
  15 GB) sobram menos de 2 GB e a suíte morre com `Zone allocation failed`; duas suítes ao
  mesmo tempo (inclusive o hook de verificação rodando enquanto um subagente testa) também.
  O `vitest.config.ts` usa 1 worker (cerca de 90 s) e prazos de 30 s; rode uma suíte por vez
  e, com memória sobrando, `npm run test '--' --maxWorkers=4`. Sintoma: "out of memory" sem
  nenhum teste vermelho.
- Superados por este arquivo: PRD §4/§8, pipeline design §3, parte do STATUS, e
  o "nada de plano, código ou instalação" do handoff de 2026-11-17.

## Se a sessão caiu no meio de uma tarefa

`git status --short` com arquivos da tarefa N não commitados: rode os gates.
Passando → revise o diff contra o plano e commite. Falhando ou duvidoso →
`git restore` e remova os arquivos novos **só da tarefa N** (lista em `Files:`
no plano) e reexecute a tarefa. Subagentes em segundo plano morrem com a sessão:
não confie em relatório que não chegou.

## Resultados das verificações V1–V16

(Preencher conforme as tarefas fecham: passou / falhou / plano B aplicado.)

- **V11 (T1): passou.** `typecheck` e `build` com exit 0 sem `tw-animate-css` nem `shadcn/tailwind.css`; plano B não aplicado.
- **V1 (T3): passou.** `uuid("id")` com `pg_catalog.gen_random_uuid()` em user/session/account/verification; FKs `uuid`.
- **V2 (T3): passou.** `numeric('hours', { mode: 'number' })` volta como `number`; o teste fixa o `typeof`.
- **V6 (T3): passou.** Spike: sem `--> statement-breakpoint` entre statements a migration falha (erro embrulhado "Failed query: …"); com o marcador, e na migration real, aplica.
- **V8 (T3): passou.** `npx auth@1.7.28 generate` com `scripts/auth-cli.ts` gera `auth-schema.ts` sem banco; reexecutar não muda o arquivo e `db:generate` depois diz "No schema changes".
- **V10 (T3): passou** para PGlite e `pg` (ambos atribuíveis a `Database`).
- **V12 (T3): passou.** `drizzle-kit generate` funciona sem `allowScripts` do esbuild; SQL conferido (FK cascade, UNIQUE, 3 CHECKs, sem RLS, breakpoints).
- **V9 e V13 (T3): passaram em 2026-12-11**, com o ambiente real (`db:migrate` aplicado, TLS 1.3). Offline já tinham passado: o `--env-file` repassa a flag e, sem variáveis, o script falha antes de conectar.
- **V1, V3, V4, V14, V16 (T4): passaram.** Ids uuid e sessão apontando para o usuário; e-mail desconhecido recebe link, mas a verificação recusa sem criar usuário nem sessão; 3 links ativos bloqueiam e o `POST /api/auth/sign-in/magic-link` responde 404; o adaptador achou as tabelas sem schema explícito; build sem erro de `pg`.
- **V5 (T4): passou na parte automática** (criar usuário, link, sessão). A parte real (Railway e e-mail) e o **V15** (Step 11 da T4) passaram em 2026-12-15: o e-mail chegou e o link abriu a Rotina logada (relato do dono; o remetente não foi anotado).
- **V7 (T4): passou com ressalva.** O build lista o Middleware, com 2 avisos do `jose` (`CompressionStream`) vindos de `better-auth/cookies`, benignos. Sem cookie, `/rotina` dá 307 para `/login?next=%2Frotina`; `/login` com cookie inválido dá 200 (sem laço). Fechado em 2026-12-11 contra o banco real: sem cookie e com cookie inválido os redirecionamentos conferem.

## Notas de execução (T1)

- **`next` 15.5.25 → 15.5.29** (só o lock, commit `8869f39`, fora do plano): corrige os
  advisories crítico (otimizador de imagem com SVG) e alto (DoS em Server Actions) e os
  moderados de cache poisoning e de cookie HttpOnly no runtime Edge. Sobra no `npm audit` só
  o `postcss` aninhado do `next`, que a 16.x corrige (major; fora do escopo).
- `npm audit` completo foi de 14 para 18: as 4 novas são moderadas e só de dev
  (`drizzle-kit` → `@esbuild-kit/esm-loader` → `esbuild@0.18.20`); o `npm audit fix --force`
  faria downgrade do `drizzle-kit`: não aplicar. O `--omit=dev` sobe por artefato: o
  `better-auth` declara `vitest` e `drizzle-kit` como `peerOptional`, e o npm passou a
  contá-los como produção.
- `npm` 11.20 avisa que os `postinstall` de `esbuild` (3 cópias) e `unrs-resolver` não estão
  em `allowScripts`. Não foram aprovados nem negados: testes e lint funcionam sem eles;
  conferir com `drizzle-kit generate` na T3.
- `drizzle-kit@0.31.11` traz dependências marcadas como deprecated (`@esbuild-kit/*`,
  "merged into tsx"); sem ação.
- `.env.local` não existe e uma regra de permissão bloqueia até um `Test-Path` nele: o
  preparo do dono é o que o cria.

## Notas de execução (T2)

- Código idêntico aos blocos do plano; sem desvios. RED visto antes do GREEN em cada arquivo
  de teste; a prova de mutação do `//` em `safeRedirectPath` passou (só `/.//evil.com` fica
  vermelho sem a linha).
- O controlador acrescentou 2 testes em `safeRedirectPath` (ramo `catch` do `new URL` e
  caractere de controle no meio do caminho): sem eles, remover `hasForbiddenCharacter` ou
  trocar o retorno do `catch` não quebrava nada. Cada um falha sob a mutação que cobre.
- **Para a T3:** `AvailabilityRow` usa `isPeak` (propriedade Drizzle); o schema deve declarar
  `isPeak: boolean('is_peak')`.
- **Para a T5:** o Zod descarta chaves extras (`user_id` não atravessa o schema): vale um teste
  na Server Action. `findCell` e `isDirty` indexam por posição na ordem canônica de 21
  células (sem `noUncheckedIndexedAccess`): a entrada tem de vir de `rowsToSlots`.

## Notas de execução (T3)

- Código idêntico aos blocos do plano, salvo as correções da revisão independente: `client.ts` (listener `'error'` no pool, `connectionTimeoutMillis` de 10 s, remoção de todo parâmetro `ssl*` da URL), `migrate.ts` (checagem de TLS antes do DDL; mostra `error.cause`), `package.json` (`npx -y auth@…`) e `queries.test.ts` (horas únicas por slot, picos movidos no segundo salvamento, violação fixada em `availability_hours_range`).
- `drizzle/0000_perfil-de-rotina.sql` foi tornada idempotente a pedido do hook do harness (`IF NOT EXISTS`; FKs em bloco `DO $$ … EXCEPTION WHEN duplicate_object`); aplicada 2x em PGlite sem erro. O Drizzle roda cada migration uma vez, então os guards são só seguro extra e podem mascarar divergência de schema; o hook vai pedir o mesmo nas próximas migrations.
- O PowerShell 5.1 engole o `--` do npm: `npm run db:generate -- --name=x` não repassa a flag. Use `npm run db:generate '--' --name=x` (ou `npx drizzle-kit generate --name=x`). Vale também para `npm run create-user -- email "Nome"` (T4) e para o README (T6).
- **Para a T4:** (1) nunca logar o `.message` de um erro do Drizzle: `DrizzleQueryError` embute o SQL e os parâmetros, inclusive o token do link mágico em `verification`; logar só nome/código. (2) o barrel `@/lib/db` roda `parseEnv` e cria o Pool: os testes importam `@/lib/db/schema`. (3) `POST /sign-in/magic-link` por HTTP devolve 404 nesta versão; o pedido do link vai pelo servidor (`auth.api.signInMagicLink`). (4) com e-mail desconhecido a biblioteca envia mesmo assim; quem protege é o guard do app (usuário existente). (5) o token fica em texto puro em `verification` (`magic-link:<token>`; `storeToken: 'hashed'` está fora do plano).
- **Para a T5:** o contrato dos 21 slots vive só em `availabilitySchema`. A Server Action deve chamar `availabilitySchema.parse` antes de `saveAvailability` (com `[]` o Drizzle lança erro cru; 20 slots seriam aceitos e o slot que faltou manteria a linha antiga) e ter teste disso.
- **Para a T6/deploy:** o cookie só ganha `Secure` e o prefixo `__Secure-` se `BETTER_AUTH_URL` for https.
- Lacuna conhecida da T2, baixa prioridade: um mutante de `rowsToSlots` que devolve a própria linha ainda passa nos testes do mapping (as linhas do fixture só têm 4 chaves).

## Notas de execução (T4)

- Código igual aos blocos do plano, salvo `scripts/create-user.ts`: imprime a causa do erro,
  não o `.message` do Drizzle (que traz SQL e parâmetros).
- Endurecimento pós-revisão: `storeToken: 'hashed'` (o plano o deixava fora; a revisão de
  segurança mostrou que o log da biblioteca imprime o token quando o banco falha);
  `safeRedirectPath` recusa `%2F`/`%5C` no caminho; log próprio quando o provedor recusa o
  e-mail (`[email] envio recusado pelo provedor: <nome>`); testes da Server Action de login,
  das bordas do guard, da ida e volta com a biblioteca real e da validade de 5 min.
- Não mudado de propósito (informativo): o matcher do middleware exclui por prefixo (`/login-x`,
  `/api/authx` escapam do redirecionamento; nada fica exposto, quem protege é `requireUser`);
  `create-user` aceita um segundo usuário; os testes de integração rodam com `NODE_ENV=test`,
  que desliga a checagem de origem da biblioteca (a revisão a exercitou à parte).
- **Para a T5:** (1) no cliente, `await saveRoutine(...)` precisa de `try/catch` com
  `unstable_rethrow(error)` (de `next/navigation`) antes de mostrar a mensagem de erro: offline
  a chamada rejeita (sem `catch`, a tela vira a página de erro e perde os ajustes, e o item 6
  do roteiro da T5 falha), e o redirect de sessão expirada também chega como rejeição (Next
  15.5.29, `server-action-reducer.js`). O código do plano não tem o `try/catch`. (2) testar a
  Server Action, no padrão de `tests/app/login/actions.test.ts` (o plano diz "sem teste novo";
  vale a nota da T3). (3) toda Server Action chama `requireUser()` primeiro: dá para postá-la
  em qualquer página, inclusive `/login`, que o middleware não cobre.

## Notas de execução (T5)

- Difere do plano: `try/catch` com `unstable_rethrow` isolado em `settleSave.ts` (testado:
  rede caída, redirect, resposta vazia); teste da Server Action; `messages.ts`; breakpoints
  `min-[640px]` no lugar de `sm:` e variantes `dark:` (o CSS compilado contrariava a maquete:
  2 colunas no desktop e estouro entre 640 e 710 px).
- Correções da revisão: o **middleware** (arquivo da T4) deixa a chamada de Server Action
  passar sem cookie (antes a sessão expirada mostrava "confira sua conexão" para sempre);
  contorno de foco sólido; botão que desabilita mantém o foco (`focusableWhenDisabled`, então
  os desabilitados entram na ordem do Tab); só a faixa transparente do rodapé deixa o toque
  passar; log do banco só com nome e código do erro; "Rotina inválida." para payload fora do
  formato; `src/app/error.tsx` em pt-BR (copy provisória).
- Layout conferido em Chrome headless, com o componente real e a action trocada por stub (1
  coluna até 639 px, 2 a partir de 640, 7 a partir de 1100; sem rolagem lateral de 320 a 1280).
  Visto contra o app com banco: login real e persistência (2026-12-15) e `/rotina` com cookie
  inválido (2026-12-11). Ainda não visto: navegação final ao `/login` com a sessão expirada e
  comparação lado a lado com a maquete (entram no checklist pré-deploy).

## Notas de execução (T6, parcial)

- `npm audit --omit=dev` (2026-12-03): 11 (2 críticas, 3 altas, 6 moderadas). `vitest`,
  `tinypool`, `vite`, `@vitest/mocker`, `drizzle-kit` e `esbuild` entram só porque o
  `better-auth` os declara `peerOptional` (são de desenvolvimento). Da árvore do `next`:
  `postcss` aninhado (alta; só a 16.x corrige) e `source-map-js` (alta; `npm audit fix`
  resolve). São ferramentas de build. Nada corrigido naquele dia (o plano manda só reportar).
- 2026-12-07, com o aval do dono: `npm update source-map-js cross-spawn vite` (só o lock; a
  árvore completa foi de 18 para 15 alertas). De fora de propósito: `minimatch` e
  `@typescript-eslint/*` (moderados, só do lint; as versões corrigidas tinham sido publicadas
  no mesmo dia — rever em alguns dias com `npm audit fix --dry-run`) e o que exige major
  (`vitest` 5, `next` 16, `drizzle-kit`).

## Revisão da branch inteira (2026-12-08)

Revisor independente sobre `main...HEAD`: sem bloqueio de segurança. Corrigido em `3604901` e
`8c7ffc7`:

- A sessão não se renovava no navegador: a renderização gravava a renovação do dia só no banco
  e o cookie venceria em 7 dias, mesmo com uso diário. Agora o servidor lê com
  `disableRefresh: true` e o `SessionRefresh` (layout raiz) renova por `/api/auth/get-session`,
  ao carregar e quando a aba volta. **Toda leitura de sessão no servidor usa
  `disableRefresh: true`** (memória do projeto).
- O log do login e o `db:migrate` passam a mostrar o código do erro do banco.
- README: o que fazer se o link não chegar, passos do roteiro que não funcionavam e um passo
  novo para conferir a renovação (só se vê com banco real, no dia seguinte).
- Node mínimo 22.13.
- Com o banco fora, a chamada do `SessionRefresh` somava o token ao log (risco 17); fechado em
  2026-12-15 (abaixo).

## Revisão dos commits pós-revisão (2026-12-15)

Revisor independente sobre `8ea2469..HEAD` (os commits `3604901` e `8c7ffc7`): **aprova com
ajustes**, sem crítico nem alto. Conferem: só 2 leituras de sessão no servidor, ambas com
`disableRefresh: true`; o `SessionRefresh` sem laço, com cleanup, com 2 abas, sem rede e com
cookie `Secure` e prefixo em https; os logs do `db:migrate`.

1. [médio] Com o banco fora, o log padrão da biblioteca imprimia o erro inteiro do Drizzle
   (SQL, `params` com o token cru da sessão, host e porta), a cada carga de página e volta à
   aba (não "uma linha"). Corrigido: `logger.log` próprio em `createAuth` (erro vira nome e
   código, objeto vira "[objeto omitido]"), com teste de banco morto e cookie válido.
2. [baixo] `describeDbError` só lia o código do `cause`, e `db.transaction()` com o banco fora
   lança sem `cause`. Corrigido (`codeOf(error.cause) ?? codeOf(error)`).
3. [baixo] Nenhum teste ligava o `SessionRefresh` à rota nem ao layout: o bug original (cookie
   morre no 7º dia) voltaria sem aviso. Corrigido: `SESSION_REFRESH_PATH` compartilhada com o
   teste da rota, testes do componente e do layout.
4. [baixo, aceito] Aba visível por mais de 7 dias sem recarregar nem sair de vista não renova;
   no 8º dia o Salvar manda ao login.

## Depois do Perfil de rotina

Atividades: plano e implementação prontos em `feat/atividades` (falta o ambiente do dono;
PR depois do PR do Perfil); PRs pequenos do scheduler (contrato de `esticarPrazoAte`, piso de
`bufferPct`; precisam de aprovação explícita); triagem do `npm audit`; as telas que ainda não
têm spec (Foco, Cronograma, Projetos).
