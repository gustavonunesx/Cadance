# Perfil de rotina — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O dono informa quantas horas livres tem em cada período (manhã, tarde, noite) de cada dia da semana, com marca de pico, numa tela **Rotina** protegida por login de e-mail com link; o app grava no Postgres da Railway e `getAvailability` devolve 21 `AvailabilitySlot` que `generateSchedule` aceita sem adaptação.

**Architecture:** Next.js 15.5 (App Router). Lógica pura e testável em `src/lib/availability/` (mapeamento linhas ↔ slots, validação Zod, regras da grade em minutos, formatação "1h30") e `src/lib/auth/safeRedirectPath.ts`. Acesso a dados por Drizzle (`queries.ts` recebe `db` e `userId`, nunca lê sessão); as consultas são testadas contra Postgres em memória (PGlite) com a migration real. Login por link mágico com Better Auth (fábrica `createAuth`, cadastro desligado); a autorização é do app: `requireUser()` é a única origem do `userId`. A tela lê num Server Component e grava numa Server Action; a grade é um Client Component fino sobre funções puras.

**Tech Stack:** TypeScript (strict), Next.js 15.5, React 19, Tailwind 4, shadcn (`base-nova`, copiado da branch antiga), Drizzle ORM 0.45 + `pg`, Better Auth 1.7, Zod 4, Resend, Vitest 3 + PGlite. Versões confirmadas com `npm view` em 2026-11-27 (tabela em "Versões").

**Spec:** `docs/superpowers/specs/2026-11-05-perfil-de-rotina-design.md` (SPEC-ROT, com a atualização de 2026-11-23 para a Railway). Onde `CLAUDE.md`, `PRD_Cadence.md` ou `docs/STATUS.md` falam em Supabase ou `.md`, valem o handoff (`docs/superpowers/handoffs/2026-11-17-cadence-handoff.md`) e os specs. Maquete aprovada da tela: https://claude.ai/artifact/MD2xshaMnzPknenb9SSxmh (privada; lida na íntegra ao planejar — "copy/layout exatos: ver maquete").

**Baseline (verificado ao planejar, 2026-11-27):** `npm run test` 84/84 em 6 arquivos (Vitest 3.2.7); `npm run lint` e `npm run typecheck` com exit 0; `git status` limpo. Instalado: Next 15.5.25, React 19.3.0, Tailwind 4.3.3, TypeScript 5.9.3, ESLint 9.39.5; Node local v26.13.1. Contagem de testes ao fim de cada tarefa: 88 (T1) → 146 (T2) → 152 (T3) → 170 (T4) → 170 (T5, T6).

**Branch de trabalho:** criar `feat/perfil-de-rotina` a partir de `main` (ou da branch dos docs, se os specs e este plano ainda não tiverem sido mesclados). Esta branch (`docs/plano-perfil-de-rotina`) só carrega o plano.

## Decisões herdadas

- Comportamento aprovado pelo dono em 2026-11-05 (SPEC-ROT §3): login por e-mail com link, **só para usuário já existente**, sem tela de cadastro; tela Rotina com um cartão por dia (1 coluna no celular, 2 a partir de 640 px, 7 a partir de 1100 px); passos de 30 min, máximo 12 h por período e 24 h por dia; estrela de pico guardada mas sem efeito (v2); margem fica no `DEFAULT_SCHEDULER_CONFIG` (20%); primeiro acesso tudo zerado; dias de segunda a domingo na tela com `weekday` 0 = domingo no banco.
- Troca do Supabase pela Railway (decisão do dono, 2026-11-23): Postgres na Railway, login por biblioteca no app, autorização no app (sem RLS), Drizzle. **As escolhas técnicas dessa troca são propostas, ainda sem aprovação** (bloco seguinte).
- O parser de `.md` está cancelado (handoff). Nada de `src/lib/md/`, IA, `projects`, `tasks`, `schedule_blocks`, `activities` aqui (SPEC-ROT §4).
- `src/lib/scheduler/` não é tocado. Os 84 testes continuam como estão e continuam verdes; só entram testes novos.

## Pendente de aprovação do dono

O plano **não assume** estas propostas como decididas: cada uma está isolada atrás de uma fronteira, e a coluna da direita diz o que muda se for trocada.

| Proposta (SPEC-ROT §3/§5) | Onde vive neste plano | O que muda se for trocada |
| --- | --- | --- |
| **Better Auth** (link mágico, `disableSignUp`, `nextCookies`) | T3 (`createAuth.ts`, tabelas geradas pelo CLI), T4 (`auth.ts`, `session.ts`, rota `/api/auth/[...all]`, `middleware.ts`, `create-user`, testes de integração) | Reescrever T3/T4 (config, nome do cookie no middleware, `requireUser`, script do usuário, testes de integração). **Não muda:** T2 inteira, `queries.ts`, a tela (T5), o contrato `requireUser(): { userId: string }`. Só o tipo da coluna `user_id` pode mudar (uuid ↔ text). |
| **Drizzle ORM** (+ `pg`, `drizzle-kit`) | T3 (`schema.ts`, migration, `queries.ts`, `testDb.ts`), T4 (`requestMagicLink`, `createUser`) | Reescrever a implementação de `queries.ts`, o schema/migration e o helper de teste. **Não muda:** `mapping`, `schema` Zod, `grid`, `format`, a tela — `queries.ts` expõe só `(db, userId, …)`. |
| **PGlite nos testes** | `tests/helpers/testDb.ts`, devDependency `@electric-sql/pglite` | Trocar só o helper (`createTestDb`) e a devDependency (por exemplo `pg-mem` ou Postgres local); os testes chamam `createTestDb()` e não mudam. O Docker foi vetado pelo dono. |
| **Provedor de e-mail (Resend)** | `src/lib/email/sendMagicLinkEmail.ts`, `.env.local.example`, `env.ts` (`RESEND_API_KEY`, `EMAIL_FROM`) | Reescrever só `sendMagicLinkEmail.ts` (assinatura `{ email, url } => Promise<void>` fica), as duas variáveis e a dependência (SMTP/Nodemailer pediria `SMTP_*`). |
| **Estrutura de arquivos do §5** | "File Structure" (marca os arquivos que **diferem** do §5, com o motivo) | Mover/renomear é mecânico: tudo importa por `@/lib/...`. Os caminhos "de contrato" são `@/lib/availability`, `@/lib/auth` (`requireUser`) e `@/lib/db`. |

**Preparação do §10 que depende do dono** (nada disso bloqueia T1–T3 nem os testes automáticos de T4; bloqueia os passos marcados "(precisa do preparo do dono)" e a T6):

1. Serviço PostgreSQL na Railway (US East) com *Public Access* ligado → `DATABASE_PUBLIC_URL`.
2. Conta no provedor de e-mail e chave de API (Resend: ver V15 sobre o remetente de teste).
3. Segredo do login (≥ 32 caracteres): `node -p "require('node:crypto').randomBytes(32).toString('base64')"`.
4. `.env.local` preenchido (nomes exatos na T1: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY`, `EMAIL_FROM`).
5. Aprovar a copy provisória do login e do e-mail (A10) e decidir os pontos da seção "Riscos e pontos abertos" marcados "decisão do dono".

## Global Constraints

- **Regra de ouro:** este plano não adiciona IA nem lógica de distribuição. Nada em `src/lib/scheduler/` muda (nenhum arquivo, nenhum teste).
- **TypeScript strict, sem `any`, sem `!` não nulo.** Só um cast de tipo, documentado: o `globalThis` do pool em `client.ts`. Funções públicas com tipo de retorno explícito (exceção documentada: `createAuth`, cujo retorno é inferido de propósito — um `Auth` genérico perderia `api.signInMagicLink`).
- **Strings visíveis em pt-BR** (telas, mensagens, e-mail, saída dos scripts). Identificadores em inglês; comentários em pt-BR.
- **Autorização no app:** `requireUser()` é a única origem do `userId`; toda query recebe `(db, userId, …)` e filtra por ele; `user_id` nunca vem de formulário; toda Server Action chama `requireUser()` antes de qualquer outra coisa — **exceção única e deliberada:** `requestLoginLink` (login), que é pública por natureza e carrega o guard próprio (usuário existente + limite).
- **Segredos só no servidor** (`.env.local`, fora do git). Nenhuma variável com `NEXT_PUBLIC_`. Nunca logar e-mail, token, URL do link mágico, `DATABASE_URL` ou chaves; os logs levam só o código do motivo.
- **Testes:** rubrica `.claude/rules/05-testing.md` — só o que pode quebrar; determinísticos; nada de teste de aparência, de middleware ou de componente. Nenhum teste automático usa a Railway nem o Resend (só PGlite e funções injetadas).
- **Cada tarefa fecha** com `npm run test`, `npm run lint` e `npm run typecheck` (exit 0, sem erros nem avisos). Sem `any`/lint pendente herdado: se algo quebrar, corrige-se (regra do `CLAUDE.md`).
- **Ambiente Windows:** `npm`/`npx` sempre pelo **PowerShell** (um hook reescreve comandos do Bash). Colchetes em caminhos (`[...all]`) exigem `-LiteralPath` no PowerShell; prefira criar esse arquivo pela ferramenta de escrita.
- **`package-lock.json`:** `npm install` das tarefas pode mexer nele (legítimo); `npm run dev` também (patch do SWC) — depois de rodar o dev, `git diff --stat package-lock.json` e `git restore package-lock.json` se só houver ruído.
- **Commits:** implementadores não commitam (regra 08); o controlador roda o commit sugerido de cada tarefa.
- **Node:** o CLI `auth` (Better Auth) exige Node ≥ 22.12; o `engines` do repo (≥ 20.9) vale para o app. A máquina local tem Node 26.

## Versões (confirmadas com `npm view`, 2026-11-27)

| Pacote | Versão | Nota |
| --- | --- | --- |
| `better-auth` | **1.7.28 (exata)** | `latest`; aceita Next 14–16, React 18–19, `drizzle-orm ^0.45.2 \|\| >=1.0.0-rc.1` (peer). Comportamento lido no código dessa versão: fixar exata e rodar de novo os testes de integração a cada atualização. |
| `@better-auth/drizzle-adapter` | **1.7.28 (exata)** | A doc atual importa daqui; `better-auth` já o traz como dependência (mesma versão). |
| `drizzle-orm` / `drizzle-kit` | 0.45.4 / 0.31.11 | `latest` estável. O 1.0 está em RC (`rc`); o site de docs do Drizzle já descreve o 1.0 (pastas de migration com timestamp, `migrate(db)` sem pasta). **Este plano usa o layout 0.x** (`drizzle/0000_*.sql` + `meta/_journal.json`, `migrate(db, { migrationsFolder })`). |
| `pg` / `@types/pg` | 8.23.1 / 8.23.1 | |
| `zod` | 4.6.7 | O Better Auth depende de `^4.5.4` (deduplica). API v4: `error` em vez de `message`, `z.email()`, `z.url()`. |
| `resend` | 6.41.0 | `emails.send` devolve `{ data, error }` (não lança). |
| `@electric-sql/pglite` | 0.6.1 (dev) | Peer do Drizzle: `>=0.2.0`. Ver V6. |
| `tsx` | 4.23.15 (dev) | Roda `scripts/*.ts` com o alias `@/`. |
| `@base-ui/react` | 1.9.0 | Peers React 17–19. Base do `base-nova` do shadcn. |
| `class-variance-authority` `clsx` `tailwind-merge` | 0.7.1 / 2.1.1 / 3.7.1 | Utilitários do shadcn. |
| `shadcn` (CLI) | 4.23.1 | **Não instalado no projeto**: os arquivos vêm da branch antiga por cópia (A12). |
| `auth` (CLI do Better Auth, via `npx auth@1.7.28`) | 1.7.28 | É o CLI atual (a doc manda `npx auth@latest`; o plano fixa a versão da biblioteca); o `@better-auth/cli` ficou em 1.4.x. Node ≥ 22.12. |

## Review Focus

Falhas que um usuário (ou um atacante) mais provavelmente encontra, a mais provável primeiro. Cada uma é fixada por teste na tarefa que a possui:

1. **Pedido de link para e-mail inexistente.** A biblioteca **não** recusa: com `disableSignUp: true` ela manda o e-mail do mesmo jeito e só recusa na verificação (lido no código v1.7.28). Sem o guard do app, qualquer pessoa faz o app escrever para terceiros. — T4 (`requestMagicLink`, teste de integração)
2. **Usuário B lendo ou sobrescrevendo a rotina do usuário A.** — T3 (testes de isolamento, leitura e gravação)
3. **Domingo ↔ segunda trocados** (`weekday` 0 = domingo vs. ordem da tela). A rotina inteira cairia no dia errado do scheduler. — T2 (`weekdayAtPosition`, teste de contrato com `generateSchedule`)
4. **Redirecionamento aberto pelo `next`** (`/\evil.com`, `/\/evil.com`, TAB, e `/.//evil.com`, que o `new URL` resolve na mesma origem com `pathname` `//evil.com`). — T2 (`safeRedirectPath`)
5. **Laço de redirecionamento com cookie velho** (middleware manda `/login` → `/rotina` por existir o cookie; `requireUser` manda de volta). — T4 (middleware só redireciona *sem* cookie; a página `/login` valida a sessão de verdade; matriz de `curl`)
6. **A grade deixa montar um valor que o servidor recusa** (ou o contrário). — T2 (teste de consistência grade × schema)
7. **`numeric` voltando como texto** do driver. — T3 (teste de tipo), T6 (fumaça na Railway)

## Assumptions

Decisões tomadas sem perguntar (o pedido não admitia perguntas). Marcadas "decisão do dono" quando mudam algo além da implementação.

- **A1 Versões.** Drizzle na linha estável 0.45/0.31 (não o RC 1.0); `better-auth` e o adaptador fixados em 1.7.28 exatos; resto por `^`. Motivo: o comportamento de segurança foi conferido nessa versão.
- **A2 Fonte do comportamento da biblioteca.** Leitura da documentação oficial e do código-fonte da tag `v1.7.28` (GitHub); **nada foi executado** (instalar estava vetado). Tudo que depende de execução está em "Pontos a confirmar".
- **A3 `safeRedirectPath` mora em `src/lib/auth/`**, não em `src/lib/availability/` (o §12 lista a função na tarefa 2 sem dizer a pasta; é lógica de login). A função é pura e não importa a biblioteca. Além do algoritmo do §7 (resolver contra a origem e comparar), a versão do plano rejeita resultado com `pathname` começando em `//` — o §7 sozinho deixaria `/.//evil.com` passar.
- **A4 `createAuth.ts` nasce na T3**, não na T4: as tabelas do login vêm do CLI do Better Auth, que precisa da configuração, e o §12 põe o schema antes do login. A T4 só liga (`auth.ts`) e testa. `scripts/auth-cli.ts` existe só para o CLI.
- **A5 Pedido de link (decisão do dono).** `requestMagicLink` (app) exige usuário existente e limita a **3 links ativos** (não usados e não expirados, contados em `verification`); o endpoint HTTP `POST /api/auth/sign-in/magic-link` fica **desabilitado** (`disabledPaths`), porque o limite da biblioteca não vale para `auth.api` e o caminho HTTP só serviria para contornar o guard. Limite global (app de uma pessoa só): quem souber o e-mail do dono consegue travar novos pedidos por ~5 min (a sessão persiste 7 dias; ver Riscos).
- **A6 Middleware só redireciona *sem* cookie** (decisão do dono, corrige o §5). O §5 manda "com cookie, `/login` vai para `/rotina`" **e** "o matcher exclui `/login`": são incompatíveis, e a primeira metade cria laço com cookie velho. A página `/login` consulta a sessão real e redireciona.
- **A7 Migrations aplicadas por `scripts/migrate.ts`** (mesmo migrator do Drizzle usado nos testes; `.env.local` carregado por `tsx --env-file`) em vez de `drizzle-kit migrate` (que exigiria `dbCredentials` e carregar o `.env.local` por conta própria). O script também confirma que a conexão usa TLS. `drizzle-kit` só gera.
- **A8 TLS (decisão do dono).** O SPEC pede `sslmode=require`, mas no `pg` 8.x isso vira `ssl: true` (validação completa), a Railway serve certificado próprio e parâmetros SSL da URL podem sobrescrever o `ssl` do código (relatos de comunidade; V9). O plano remove `sslmode` da URL e impõe `ssl: { rejectUnauthorized: false }` no `Pool`: **criptografa, mas não autentica o servidor** — mais fraco que o desejado; ver Riscos.
- **A9 "Primeiro acesso"** é derivado dos slots (tudo zerado e sem pico), porque `getAvailability` sempre devolve 21 slots. Uma rotina salva toda zerada reaparece como "nada salvo" depois do recarregamento — aceitável (nada seria agendado de qualquer forma).
- **A10 Copy provisória (decisão do dono).** Além das frases fornecidas (título, subtítulo, nota do pico, botões, toast, erro, estado de primeiro acesso, aria-labels, "Se esse e-mail estiver cadastrado, enviamos um link", "Link inválido ou expirado"), o login e o e-mail precisam de textos que nenhum spec define: título "Entrar", rótulo "E-mail", botão "Enviar link", "Informe um e-mail válido.", assunto e corpo do e-mail. Ficam em constantes marcadas `COPY PROVISÓRIA` até o dono aprovar.
- **A11 `env` dividido em dois arquivos:** `envSchema.ts` (puro, `parseEnv`, testado) e `env.ts` (`export const env = parseEnv(process.env)`). Um único arquivo avaliaria `process.env` ao ser importado e quebraria o teste.
- **A12 shadcn por cópia** (`git restore --source=origin/scaffold/nextjs-supabase-scheduler`): `components.json`, `utils.ts`, `button.tsx`; `input.tsx` vem do registro oficial `base-nova`. Ficam fora `tw-animate-css`, `shadcn/tailwind.css` e `lucide-react` (só componentes com animação/ícone os usam; ver V11). Arquivos copiados mantêm o estilo do gerador (aspas duplas, sem ponto e vírgula).
- **A13 Tipo `Database`** em `src/lib/db/types.ts` (`PgDatabase<PgQueryResultHKT, typeof schema>`), para `queries` e testes aceitarem tanto o `db` do `pg` quanto o do PGlite (V10).
- **A14 Imports no cliente.** O Client Component importa as funções puras por caminho direto (`@/lib/availability/grid`, `.../format`, `.../constants`), **nunca** do `index.ts` (que reexporta `queries.ts` e arrastaria Drizzle para o navegador).
- **A15 Sem logout** (não está no SPEC e não consta do §4): a sessão dura 7 dias com renovação. Se o dono quiser "Sair", é um botão + Server Action `auth.api.signOut` (o `nextCookies()` já está na configuração por isso).
- **A16 Execução.** A fumaça do login na Railway e o roteiro manual dependem do preparo do dono; tudo o mais roda sem ele.

## Out of scope

SPEC-ROT §4 vale por inteiro: importar `.md` e IA; `projects`, `tasks`, `schedule_blocks`, `activities`, `focus_sessions`; tela Hoje; margem configurável; totais da semana; copiar um dia para outros; PWA/offline; cadastro de novos usuários; manter valores não salvos quando a sessão expira; edição simultânea em dois aparelhos (a última gravação vence). Além disso, **não entram aqui:** logout (A15); `storeToken: 'hashed'` e `after()` para igualar tempos de resposta (Riscos); RLS e a role de aplicação sem superusuário (avaliada nos Riscos; opção futura, SPEC §11); deploy na Vercel; criação de ambiente de produção separado; atualização de `CLAUDE.md`/`PRD_Cadence.md`/`docs/STATUS.md` (listada como passo opcional na T6, só depois da aprovação do dono).

## Pontos a confirmar na execução ("VERIFICAR NA EXECUÇÃO")

Nenhum destes foi executado ao planejar. Cada um tem um passo explícito, critério objetivo e plano B; "(§)" indica o item que o SPEC-ROT delegou ao plano.

| ID | O que confirmar | Onde | Critério de aceite | Se falhar |
| --- | --- | --- | --- | --- |
| V1 (§a) | Ids `uuid` do Better Auth compatíveis com `user_id uuid` | T3 passos 3–4; T4 passos 2 e 4 | `Select-String` mostra `uuid(` no `id` das 4 tabelas e nas FKs `user_id`; `createUser` devolve id no formato uuid; `session.userId` = id do usuário | Se o CLI gerar `text`: `availability.userId` vira `text`; nada mais muda (o `userId` é `string` nos dois casos) |
| V2 (§b) | `numeric` em modo número (`mapFromDriverValue` = `Number(value)`, **lido** no código 0.45.4) | T3 passo 9; T6 passo 2 | Teste: `typeof hours === 'number'` e `toBe(1.5)` após ler do banco; na Railway a tela recarrega mostrando "1h30" | Converter com `Number()` em `rowsToSlots` |
| V3 (§c) | `signInMagicLink` com `disableSignUp` e e-mail desconhecido (**lido:** envia mesmo assim e responde `{ status: true }`; recusa só na verificação, `new_user_signup_disabled`) | T4 passo 4 (teste de integração) | O teste fixa: link enviado para e-mail desconhecido **e** verificação redireciona a `/login?error=new_user_signup_disabled`, sem criar usuário nem sessão | Se a biblioteca passar a recusar no pedido, inverter a expectativa do teste; o guard do app continua valendo |
| V4 (§d) | Limite próprio + endpoint HTTP | T4 passos 3–4 | `requestMagicLink`: 3 ativos bloqueia, expirados não contam; `POST /api/auth/sign-in/magic-link` responde 404 e nada é enviado; `auth.api.signInMagicLink` segue funcionando | Se o 404 não ocorrer (caminho normalizado diferente): embrulhar o `POST` da rota (plano B no passo 6 da T4) |
| V5 (§e) | Criar o usuário único sem senha e logar com ele | T4 passos 2, 4 e 11 | Teste de integração cria o usuário com `createUser` e conclui o login completo (link → sessão); na Railway o link do e-mail entra | Ajustar `createUser` (`emailVerified`, e-mail em minúsculas) |
| V6 (§f) | PGlite 0.6.1 + migrator do Drizzle 0.45.4 com a migration real; `--> statement-breakpoint` em migration customizada | T3 passos 6 e 9 | `queries.test.ts` passa; o spike descartável mostra "sem-breakpoint FALHOU" e "com-breakpoint OK" | Fixar o PGlite na menor versão compatível; se o spike divergir, registrar para o plano de Atividades (não bloqueia este) |
| V7 (§g) | `src/middleware.ts` no Next 15.5 lendo o cookie do Better Auth | T4 passo 10 | `next build` lista o Middleware sem erro de Edge; `curl.exe` sem cookie → 307 para `/login?next=%2Frotina`; com cookie inválido em `/rotina` → 307 para `/login`; `/login` com o mesmo cookie → 200 (sem laço) | Trocar `getSessionCookie` por checagem direta do cookie (`request.cookies.has(...)` nos dois nomes) |
| V8 | CLI `npx auth@1.7.28 generate`: flags, `--dialect`, carregar `scripts/auth-cli.ts` | T3 passo 3 | `--help` lista as flags; o arquivo é gerado com `pgTable("user"`… | Usar `--adapter drizzle --dialect <valor do --help>` (documentado como forma de ignorar o adaptador) ou um `auth.ts` temporário na raiz |
| V9 | TLS com o Postgres da Railway (A8) | T3 passo 11 (precisa do preparo do dono) | `npm run db:migrate` imprime "TLS ativo" (consulta `pg_stat_ssl`) | Se falhar por certificado: conferir que a URL não força `ssl: true`; decisão do dono sobre hospedar na rede privada da Railway |
| V10 | `Database` aceita o `db` do `pg` e o do PGlite | T3 passo 9 | `npm run typecheck` exit 0 | Trocar `Database` por união `NodePgDatabase<…> \| PgliteDatabase<…>`; em último caso um cast documentado em `testDb.ts` |
| V11 | Button/Input compilam sem `tw-animate-css` e `shadcn/tailwind.css`; `@base-ui/react@1.9.0` com o `button.tsx` copiado | T1 passo 9 | `npm run typecheck` e `npm run build` com exit 0 | Instalar `tw-animate-css` e `shadcn` e reaplicar os `@import` do `globals.css` antigo |
| V12 | `drizzle.config.ts` sem `dbCredentials`; flag `--name` do `generate` | T3 passo 5 | `npm run typecheck` exit 0; `drizzle/0000_perfil-de-rotina.sql` criado | Adicionar `dbCredentials: { url: process.env.DATABASE_URL ?? '' }`; sem `--name`, aceitar o nome gerado |
| V13 | `tsx --env-file=.env.local` | T3 passo 11 | O script lê o `.env.local` (sem ele, falha com a mensagem do `parseEnv`) | `node --env-file=.env.local --import tsx scripts/migrate.ts` |
| V14 | `createAuth` com o adaptador sobre PGlite (schema descoberto por `db._.fullSchema`) e `nextCookies` fora do Next | T4 passo 4 | O teste de integração roda | Passar `schema` explícito ao `drizzleAdapter` |
| V15 | Resend: remetente de teste `onboarding@resend.dev` só entrega ao e-mail da própria conta (a doc consultada não diz; relato da busca) | T4 passo 11; T6 passo 2 | O e-mail do link chega à caixa do dono | Verificar um domínio no Resend (SPF/DKIM) e usar um remetente dele |
| V16 | `pg` empacotado pelo Next (`pg-native` opcional) | T4 passo 10 | `next build` sem erro de módulo | `serverExternalPackages: ['pg']` em `next.config.ts` |

## File Structure

"Δ §5" marca onde o plano difere do SPEC-ROT §5 (e por quê).

| Arquivo | Tarefa | Mudança |
| --- | --- | --- |
| `package.json`, `package-lock.json` | 1, 3, 4 | Dependências (T1); scripts `db:generate`, `db:migrate`, `auth:schema` (T3); `create-user` (T4) |
| `components.json`, `src/lib/utils.ts`, `src/components/ui/button.tsx` | 1 | Cópia da branch antiga |
| `src/components/ui/input.tsx` | 1 | Do registro `base-nova` (usado no login) |
| `src/app/globals.css`, `src/app/layout.tsx` | 1 | Tokens do PRD mapeados para os nomes do shadcn (escuro fixo), fontes Inter e JetBrains Mono |
| `src/lib/envSchema.ts`, `src/lib/env.ts`, `tests/lib/envSchema.test.ts` | 1 | Δ §5: `env` dividido em dois (A11) |
| `.env.local.example` | 1 | Sobrescrito por inteiro (a regra de permissão impede lê-lo) |
| `src/lib/availability/constants.ts` | 2 | Δ §5: `PERIODS`, `WEEKDAYS` e as regras em minutos num só lugar |
| `src/lib/availability/mapping.ts`, `schema.ts`, `format.ts`, `grid.ts` | 2 | `format.ts` e `grid.ts`: Δ §5 (formatação e lógica de passo/limite da grade, puras) |
| `src/lib/auth/safeRedirectPath.ts` | 2 | Δ §5/§12: em `auth/`, não em `availability/` (A3) |
| `tests/lib/availability/{mapping,schema,format,grid}.test.ts`, `tests/lib/auth/safeRedirectPath.test.ts` | 2 | |
| `src/lib/auth/createAuth.ts`, `scripts/auth-cli.ts` | 3 | Δ §5: fábrica e config só do CLI (A4) |
| `src/lib/db/auth-schema.ts` | 3 | Δ §5: **gerado** pelo CLI (`npm run auth:schema`), reexportado por `schema.ts` |
| `src/lib/db/schema.ts`, `types.ts`, `client.ts`, `index.ts` | 3 | `types.ts`: Δ §5 (A13) |
| `drizzle.config.ts`, `drizzle/**` | 3 | Config do `drizzle-kit` (só gera) e a migration |
| `scripts/migrate.ts` | 3 | Δ §5 (A7) |
| `src/lib/availability/queries.ts`, `index.ts` | 3 | |
| `tests/helpers/testDb.ts`, `tests/lib/availability/queries.test.ts` | 3 | |
| `src/lib/auth/emailSchema.ts`, `createUser.ts`, `requestMagicLink.ts` | 4 | Δ §5: normalização do e-mail, criação do usuário e o guard do pedido de link |
| `src/lib/auth/auth.ts`, `session.ts`, `index.ts` | 4 | `auth.ts` liga a fábrica a `env`/`db`/e-mail; `session.ts` tem `requireUser()` |
| `src/lib/email/sendMagicLinkEmail.ts` | 4 | |
| `src/middleware.ts`, `src/app/api/auth/[...all]/route.ts` | 4 | |
| `src/app/login/page.tsx`, `login-form.tsx`, `actions.ts` | 4 | `login-form.tsx`: Δ §5 (`useActionState` pede Client Component) |
| `scripts/create-user.ts` | 4 | |
| `tests/lib/auth/{emailSchema,createUser,requestMagicLink,auth.integration}.test.ts` | 4 | |
| `src/app/rotina/page.tsx`, `routine-form.tsx`, `actions.ts` | 5 | |
| `src/app/page.tsx` | 5 | Redireciona para `/rotina` |
| `README.md` | 6 | Preparação (§10) e roteiro manual |

---

## Task 1: Dependências, shadcn base e validação de ambiente

**Files:**
- Modify: `package.json`, `package-lock.json`
- Create: `components.json`, `src/lib/utils.ts`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`
- Modify: `src/app/globals.css`, `src/app/layout.tsx`
- Create: `src/lib/envSchema.ts`, `src/lib/env.ts`
- Test: `tests/lib/envSchema.test.ts`
- Overwrite: `.env.local.example`

**Depends-on:** none

**Interfaces:**
- Produces: dependências instaladas (todas as tarefas seguintes as usam); `Button`, `Input` e `cn`; `parseEnv(source): Env` e `env: Env` com `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY`, `EMAIL_FROM`.

**Context:** O repo só tem o scaffold Next e o scheduler. `src/app/globals.css` hoje define cinco variáveis soltas; o shadcn espera os nomes `--background`, `--primary`, `--border`… e o PRD fixa a paleta escura (`#0C0D12`, `#15161D`, `#4F46E5`, `#F5F5F5`/`#9CA3AF`, `#22C55E`, `#F59E0B`, `#EF4444`) e as fontes (Inter bold/medium, JetBrains Mono para durações). A maquete acrescenta a linha `#262833` para bordas. `env.ts` substitui os `process.env.X!` da branch antiga e falha cedo, listando tudo que falta de uma vez (A11).

- [ ] **Step 1: Preflight**

```powershell
git status --short
git switch -c feat/perfil-de-rotina
node --version
npm run test
npm run lint
npm run typecheck
```

Expected: `git status` sem saída; `node` ≥ v20.9; `Test Files  6 passed (6)`, `Tests  84 passed (84)`; lint e typecheck com exit 0. Se algo estiver diferente, pare e investigue antes de instalar.

- [ ] **Step 2: Instalar as dependências de execução**

```powershell
npm install --save-exact better-auth@1.7.28 @better-auth/drizzle-adapter@1.7.28
npm install drizzle-orm@0.45.4 pg@8.23.1 zod@4.6.7 resend@6.41.0 @base-ui/react@1.9.0 class-variance-authority@0.7.1 clsx@2.1.1 tailwind-merge@3.7.1
```

Expected: exit 0. `package.json` ganha em `dependencies`: `"@base-ui/react": "^1.9.0"`, `"@better-auth/drizzle-adapter": "1.7.28"`, `"better-auth": "1.7.28"`, `"class-variance-authority": "^0.7.1"`, `"clsx": "^2.1.1"`, `"drizzle-orm": "^0.45.4"`, `"pg": "^8.23.1"`, `"resend": "^6.41.0"`, `"tailwind-merge": "^3.7.1"`, `"zod": "^4.6.7"`.

- [ ] **Step 3: Instalar as de desenvolvimento e conferir duplicatas**

```powershell
npm install --save-dev drizzle-kit@0.31.11 @types/pg@8.23.1 @electric-sql/pglite@0.6.1 tsx@4.23.15
npm ls zod
npm ls @better-auth/core
npm audit --omit=dev
```

Expected: exit 0; `npm ls zod` mostra uma única `zod@4.6.7` (a do Better Auth deduplica); `npm ls @better-auth/core` mostra só `1.7.28`. Anote o resultado do `npm audit --omit=dev` (é a pendência do `docs/STATUS.md` sobre as 14 vulnerabilidades): **não corrija nada além do que for causado pelos pacotes novos**; se um pacote novo trouxer vulnerabilidade alta ou crítica de produção, reporte antes de seguir.

- [ ] **Step 4: Copiar a base do shadcn e criar o `Input`**

```powershell
git restore --source=origin/scaffold/nextjs-supabase-scheduler --worktree -- components.json src/lib/utils.ts src/components/ui/button.tsx
git status --short
```

Expected: três caminhos novos, sem alteração em arquivos já versionados. Se o `git restore` recusar caminhos que não existem no working tree, use `git archive origin/scaffold/nextjs-supabase-scheduler components.json src/lib/utils.ts src/components/ui/button.tsx | tar -x`. Não mexa na estilização desses arquivos (estilo do gerador, A12) e **não faça merge** da branch antiga.

Crie `src/components/ui/input.tsx` (registro oficial `base-nova`, com o import de `cn` apontando para o alias do projeto):

```tsx
import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
```

- [ ] **Step 5: Tokens do PRD e fontes**

Substitua `src/app/globals.css` por inteiro. Os nomes seguem o shadcn; os valores são a paleta do PRD (+ `--border` da maquete). O app é escuro por design: `<html class="dark">` fixa as variantes `dark:` dos componentes. `tw-animate-css` e `shadcn/tailwind.css` ficam de fora (A12, V11).

```css
@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-success: var(--success);
  --color-warning: var(--warning);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Consolas, monospace;
}

:root {
  color-scheme: dark;
  --background: #0c0d12;
  --foreground: #f5f5f5;
  --card: #15161d;
  --card-foreground: #f5f5f5;
  --popover: #15161d;
  --popover-foreground: #f5f5f5;
  --primary: #4f46e5;
  --primary-foreground: #ffffff;
  --secondary: #15161d;
  --secondary-foreground: #f5f5f5;
  --muted: #15161d;
  --muted-foreground: #9ca3af;
  --accent: #15161d;
  --accent-foreground: #f5f5f5;
  --destructive: #ef4444;
  --border: #262833;
  --input: #262833;
  --ring: #4f46e5;
  --success: #22c55e;
  --warning: #f59e0b;
  --radius: 0.875rem;
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-sans font-medium;
  }
}
```

Substitua `src/app/layout.tsx` (mesma estrutura de hoje, mais fontes e a classe `dark`):

```tsx
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cadence',
  description: 'Seu cronograma diário realista',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`dark ${inter.variable} ${jetBrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 6: Escrever o teste do ambiente (RED)**

Crie `tests/lib/envSchema.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { parseEnv } from '@/lib/envSchema';

const VALID_ENV = {
  DATABASE_URL: 'postgresql://postgres:senha@exemplo.proxy.rlwy.net:5432/railway',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  RESEND_API_KEY: 're_chave_de_teste',
  EMAIL_FROM: 'Cadence <onboarding@resend.dev>',
};

/** Mensagem do erro lançado por `parseEnv`, ou '' se não lançou. */
function messageOf(source: Record<string, string | undefined>): string {
  try {
    parseEnv(source);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return '';
}

describe('parseEnv', () => {
  it('aceita um ambiente completo e devolve os valores', () => {
    expect(parseEnv(VALID_ENV)).toEqual(VALID_ENV);
  });

  it('lista todas as variáveis que faltam numa só mensagem', () => {
    const message = messageOf({});
    for (const name of Object.keys(VALID_ENV)) expect(message).toContain(name);
  });

  it('recusa segredo com menos de 32 caracteres', () => {
    expect(messageOf({ ...VALID_ENV, BETTER_AUTH_SECRET: 'curto' })).toContain('pelo menos 32 caracteres');
  });

  it('recusa DATABASE_URL que não é uma URL do Postgres', () => {
    expect(messageOf({ ...VALID_ENV, DATABASE_URL: 'mysql://usuario:senha@host:3306/banco' })).toContain('postgres');
  });
});
```

Run: `npx vitest run tests/lib/envSchema.test.ts`
Expected: FAIL por falha de resolução de `@/lib/envSchema` (o módulo ainda não existe). Se falhar por outro motivo, leia a saída antes de seguir.

- [ ] **Step 7: Implementar `envSchema.ts` e `env.ts` (GREEN)**

Crie `src/lib/envSchema.ts` (API do Zod 4: `error` em string ou função; `z.url()` de topo):

```ts
import { z } from 'zod';

const MIN_SECRET_LENGTH = 32;

function requiredString(name: string) {
  return z
    .string({
      error: (issue) => (issue.input === undefined ? `${name} não está definida.` : `${name} é inválida.`),
    })
    .min(1, { error: `${name} está vazia.` });
}

function isPostgresUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'postgres:' || protocol === 'postgresql:';
  } catch {
    return false;
  }
}

const envSchema = z.object({
  DATABASE_URL: requiredString('DATABASE_URL').refine(isPostgresUrl, {
    error: 'DATABASE_URL deve ser uma URL postgres:// ou postgresql://.',
  }),
  BETTER_AUTH_SECRET: requiredString('BETTER_AUTH_SECRET').min(MIN_SECRET_LENGTH, {
    error: `BETTER_AUTH_SECRET precisa ter pelo menos ${MIN_SECRET_LENGTH} caracteres.`,
  }),
  BETTER_AUTH_URL: z.url({ error: 'BETTER_AUTH_URL deve ser uma URL (ex.: http://localhost:3000).' }),
  RESEND_API_KEY: requiredString('RESEND_API_KEY'),
  EMAIL_FROM: requiredString('EMAIL_FROM'),
});

export type Env = z.infer<typeof envSchema>;

/** Valida as variáveis de ambiente; falha cedo, listando todos os problemas de uma vez. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => `- ${issue.message}`).join('\n');
  throw new Error(`Variáveis de ambiente inválidas (veja .env.local.example):\n${problems}`);
}
```

Crie `src/lib/env.ts`:

```ts
import { parseEnv } from './envSchema';

/** Ambiente do servidor, validado ao carregar o módulo. Nunca importar em código de navegador nem no middleware. */
export const env = parseEnv(process.env);
```

Run: `npx vitest run tests/lib/envSchema.test.ts`
Expected: `Tests  4 passed (4)`.

- [ ] **Step 8: Sobrescrever `.env.local.example`**

A regra de permissão do repo impede **ler** este arquivo (o `docs/STATUS.md` já avisa); o conteúdo abaixo o substitui por inteiro, então não é preciso lê-lo (nem contornar a regra). A ferramenta de escrita exige ler antes de sobrescrever, então grave pelo PowerShell, sem BOM: guarde o bloco numa variável (`$conteudo = @'...'@`, com o fecho `'@` na coluna 0) e rode `[System.IO.File]::WriteAllText("$PWD\.env.local.example", $conteudo, (New-Object System.Text.UTF8Encoding($false)))`. Se a escrita também for bloqueada, entregue o bloco ao dono para colar.

```bash
# Banco: Postgres na Railway (serviço -> Variables -> DATABASE_PUBLIC_URL; exige Public Access ligado).
# O app impõe o TLS sozinho: se a URL trouxer ?sslmode=..., ele é removido antes de conectar.
DATABASE_URL=

# Login (Better Auth). Segredo com pelo menos 32 caracteres:
#   node -p "require('node:crypto').randomBytes(32).toString('base64')"
BETTER_AUTH_SECRET=
# Endereço onde o app abre; o link do e-mail aponta para ele.
BETTER_AUTH_URL=http://localhost:3000

# E-mail do link de login (Resend).
RESEND_API_KEY=
# Ex.: Cadence <onboarding@resend.dev> (teste: costuma entregar só ao e-mail da conta Resend)
EMAIL_FROM=

# Claude API — ainda não usada (entra no passo da IA). Só no servidor.
ANTHROPIC_API_KEY=
```

- [ ] **Step 9: Gates e build — VERIFICAR NA EXECUÇÃO (V11)**

```powershell
npm run test
npm run lint
npm run typecheck
npm run build
```

Expected: `Test Files  7 passed (7)`, `Tests  88 passed (88)`; lint e typecheck com exit 0; `npm run build` termina com "Compiled successfully" (precisa de rede para baixar as fontes; sem rede, o erro é de fonte, não de código: refaça com rede). **V11:** se `typecheck`/`build` reclamar do `button.tsx` copiado (tipos do `@base-ui/react`) ou de utilitários de animação ausentes, siga o plano B da tabela (instalar `tw-animate-css` e `shadcn` e reaplicar os `@import` do `globals.css` antigo). `git status --short` não deve listar `package-lock.json` por motivo além das instalações.

- [ ] **Step 10: Commit (controlador)**

```powershell
git add package.json package-lock.json components.json src/lib/utils.ts src/lib/envSchema.ts src/lib/env.ts src/components/ui/button.tsx src/components/ui/input.tsx src/app/globals.css src/app/layout.tsx tests/lib/envSchema.test.ts .env.local.example
git commit -m "chore: dependências do Perfil de rotina, shadcn base, tokens do PRD e validação de ambiente"
```

---

## Task 2: Módulos puros da rotina e `safeRedirectPath` (TDD)

**Files:**
- Create: `src/lib/availability/constants.ts`, `src/lib/availability/mapping.ts`, `src/lib/availability/schema.ts`, `src/lib/availability/format.ts`, `src/lib/availability/grid.ts`
- Create: `src/lib/auth/safeRedirectPath.ts`
- Test: `tests/lib/availability/mapping.test.ts`, `tests/lib/availability/schema.test.ts`, `tests/lib/availability/format.test.ts`, `tests/lib/availability/grid.test.ts`, `tests/lib/auth/safeRedirectPath.test.ts`

**Depends-on:** 1 (precisa do `zod` instalado)

**Interfaces:**
- Consumes: `AvailabilitySlot`, `Period`, `generateSchedule`, `DEFAULT_SCHEDULER_CONFIG` de `@/lib/scheduler` (só usados; nada é alterado lá).
- Produces:
  - `constants.ts`: `PERIODS` (`readonly ['manha','tarde','noite']`), `WEEKDAYS` (`readonly [0..6]`), `STEP_MINUTES` (30), `MAX_PERIOD_MINUTES` (720), `MAX_DAY_MINUTES` (1440).
  - `mapping.ts`: `AvailabilityRow`, `rowsToSlots(rows)`, `slotsToRows(slots)`.
  - `schema.ts`: `availabilitySchema`, `AvailabilityInput`.
  - `format.ts`: `formatDuration(minutes)`.
  - `grid.ts`: `RoutineCell`, `RoutineCells`, `slotsToCells`, `cellsToSlots`, `findCell`, `dayMinutes`, `canStepUp`, `canStepDown`, `stepCell`, `togglePeak`, `isDirty`, `isRoutineEmpty`, `weekdayAtPosition`.
  - `auth/safeRedirectPath.ts`: `safeRedirectPath(next, siteOrigin)`.

**Context:** Tudo aqui é puro (dados entram, dados saem): sem banco, sem rede, sem relógio, sem importar a biblioteca de login. As regras da rotina (passo de 30 min, 12 h por período, 24 h por dia) vivem **uma vez só**, em minutos (a unidade da tela), em `constants.ts`; o schema Zod as converte para horas, e um teste prova que a grade nunca monta um estado que o schema recuse. As horas multiplicadas de 0,5 são exatas em ponto flutuante (`k/2`), então a checagem de passo não sofre arredondamento. Os módulos desta tarefa não importam nada de `src/lib/db` nem de `src/lib/availability/queries.ts` (que chega na T3).

- [ ] **Step 1: Teste do `mapping` (RED)**

Crie `tests/lib/availability/mapping.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { DEFAULT_SCHEDULER_CONFIG, generateSchedule } from '@/lib/scheduler';
import { rowsToSlots, slotsToRows } from '@/lib/availability/mapping';
import type { AvailabilityRow } from '@/lib/availability/mapping';

function row(weekday: number, period: AvailabilityRow['period'], hours: number, isPeak = false): AvailabilityRow {
  return { weekday, period, hours, isPeak };
}

// Ordem do contrato: dia 0 (domingo) a 6 (sábado); em cada dia, manhã, tarde, noite.
const EXPECTED_ORDER = [
  '0-manha', '0-tarde', '0-noite',
  '1-manha', '1-tarde', '1-noite',
  '2-manha', '2-tarde', '2-noite',
  '3-manha', '3-tarde', '3-noite',
  '4-manha', '4-tarde', '4-noite',
  '5-manha', '5-tarde', '5-noite',
  '6-manha', '6-tarde', '6-noite',
];

describe('rowsToSlots', () => {
  it('sem linhas: devolve 21 slots zerados, de domingo a sábado e de manhã a noite', () => {
    const slots = rowsToSlots([]);

    expect(slots.map((slot) => `${slot.weekday}-${slot.period}`)).toEqual(EXPECTED_ORDER);
    expect(slots.every((slot) => slot.hours === 0 && slot.isPeak === false)).toBe(true);
  });

  it('ordena manhã, tarde e noite mesmo quando o banco devolve em ordem alfabética', () => {
    // `order by period` alfabético daria manha, noite, tarde.
    const slots = rowsToSlots([row(1, 'manha', 1), row(1, 'noite', 3), row(1, 'tarde', 2)]);

    const monday = slots.filter((slot) => slot.weekday === 1).map((slot) => [slot.period, slot.hours]);
    expect(monday).toEqual([['manha', 1], ['tarde', 2], ['noite', 3]]);
  });

  it('ordena por dia da semana, de domingo (0) a sábado (6), qualquer que seja a ordem de entrada', () => {
    const slots = rowsToSlots([row(6, 'manha', 6), row(0, 'manha', 0.5), row(3, 'manha', 3)]);

    expect(slots.filter((slot) => slot.period === 'manha').map((slot) => slot.hours)).toEqual([0.5, 0, 0, 3, 0, 0, 6]);
  });

  it('linha ausente vira horas 0 e sem pico, sem afetar as linhas presentes', () => {
    const slots = rowsToSlots([row(3, 'tarde', 2, true)]);

    expect(slots.find((slot) => slot.weekday === 3 && slot.period === 'tarde')).toEqual({
      weekday: 3,
      period: 'tarde',
      hours: 2,
      isPeak: true,
    });
    const others = slots.filter((slot) => !(slot.weekday === 3 && slot.period === 'tarde'));
    expect(others).toHaveLength(20);
    expect(others.every((slot) => slot.hours === 0 && slot.isPeak === false)).toBe(true);
  });

  it('mantém horas fracionadas e a marca de pico', () => {
    const slots = rowsToSlots([row(2, 'manha', 0.5), row(2, 'noite', 1.5, true)]);

    expect(slots.find((slot) => slot.weekday === 2 && slot.period === 'manha')?.hours).toBe(0.5);
    expect(slots.find((slot) => slot.weekday === 2 && slot.period === 'noite')).toEqual({
      weekday: 2,
      period: 'noite',
      hours: 1.5,
      isPeak: true,
    });
  });

  it('os slots são aceitos pelo scheduler: quinta (weekday 4) vira bloco numa quinta', () => {
    // 2026-08-19 é quarta; 2026-08-20 é quinta (weekday 4, com 0 = domingo).
    const availability = rowsToSlots([row(4, 'manha', 2)]);

    const result = generateSchedule({
      today: '2026-08-19',
      projects: [
        {
          id: 'P',
          deadline: null,
          priority: 'media',
          createdAt: '2026-08-01',
          tasks: [
            {
              id: 'T',
              projectId: 'P',
              orderIndex: 0,
              estimatedMinutes: 60,
              actualMinutes: 0,
              difficulty: 'media',
              done: false,
            },
          ],
        },
      ],
      availability,
      config: DEFAULT_SCHEDULER_CONFIG,
    });

    expect(availability).toHaveLength(21);
    expect(result.feasible).toBe(true);
    expect(result.blocks).toEqual([{ taskId: 'T', date: '2026-08-20', period: 'manha', minutes: 60 }]);
  });
});

describe('slotsToRows', () => {
  it('é o inverso: rowsToSlots(slotsToRows(slots)) devolve os mesmos 21 slots', () => {
    const slots = rowsToSlots([row(1, 'manha', 1), row(1, 'tarde', 2.5, true), row(6, 'noite', 12)]);

    expect(rowsToSlots(slotsToRows(slots))).toEqual(slots);
  });

  it('devolve só weekday, period, hours e isPeak (nunca user_id)', () => {
    const rows = slotsToRows(rowsToSlots([]));

    expect(rows).toHaveLength(21);
    for (const item of rows) expect(Object.keys(item).sort()).toEqual(['hours', 'isPeak', 'period', 'weekday']);
  });
});
```

Run: `npx vitest run tests/lib/availability/mapping.test.ts`
Expected: FAIL por falha de resolução de `@/lib/availability/mapping`.

- [ ] **Step 2: Implementar `constants.ts` e `mapping.ts` (GREEN)**

Crie `src/lib/availability/constants.ts`:

```ts
import type { Period } from '@/lib/scheduler';

/** Períodos do dia em ordem cronológica — a mesma ordem de preenchimento do scheduler. */
export const PERIODS = ['manha', 'tarde', 'noite'] as const satisfies readonly Period[];

/** `weekday` do contrato do scheduler: 0 = domingo ... 6 = sábado. */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

// Regras da rotina em minutos (a unidade da tela). `schema.ts` as converte para horas.
/** Passo dos botões + e −. */
export const STEP_MINUTES = 30;
/** Máximo por período: 12 h. */
export const MAX_PERIOD_MINUTES = 720;
/** Máximo por dia: 24 h. */
export const MAX_DAY_MINUTES = 1440;
```

Crie `src/lib/availability/mapping.ts`:

```ts
import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { PERIODS, WEEKDAYS } from './constants';

/** Linha da tabela `availability`, sem `id` nem `user_id` (esse vem da sessão, nunca do formulário). */
export interface AvailabilityRow {
  weekday: number;
  period: Period;
  hours: number;
  isPeak: boolean;
}

function keyOf(weekday: number, period: Period): string {
  return `${weekday}|${period}`;
}

/**
 * Sempre devolve os 21 slots, de domingo (0) a sábado (6) e de manhã a noite, sem depender da ordem
 * das linhas (um `order by period` alfabético daria manhã, noite, tarde). Linha ausente vira 0 h, sem pico.
 */
export function rowsToSlots(rows: readonly AvailabilityRow[]): AvailabilitySlot[] {
  const byKey = new Map(rows.map((row) => [keyOf(row.weekday, row.period), row] as const));
  return WEEKDAYS.flatMap((weekday) =>
    PERIODS.map((period) => {
      const row = byKey.get(keyOf(weekday, period));
      return { weekday, period, hours: row?.hours ?? 0, isPeak: row?.isPeak ?? false };
    }),
  );
}

/** O inverso de `rowsToSlots`, sem `user_id`. */
export function slotsToRows(slots: readonly AvailabilitySlot[]): AvailabilityRow[] {
  return slots.map(({ weekday, period, hours, isPeak }) => ({ weekday, period, hours, isPeak }));
}
```

Run: `npx vitest run tests/lib/availability/mapping.test.ts`
Expected: `Tests  8 passed (8)`.

- [ ] **Step 3: Teste do `schema` (RED)**

Crie `tests/lib/availability/schema.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { rowsToSlots } from '@/lib/availability/mapping';
import { availabilitySchema } from '@/lib/availability/schema';
import type { AvailabilitySlot } from '@/lib/scheduler';

const zeroWeek = (): AvailabilitySlot[] => rowsToSlots([]);

function withSlot(
  slots: AvailabilitySlot[],
  weekday: number,
  period: AvailabilitySlot['period'],
  patch: Partial<AvailabilitySlot>,
): AvailabilitySlot[] {
  return slots.map((slot) => (slot.weekday === weekday && slot.period === period ? { ...slot, ...patch } : slot));
}

/** Primeira mensagem de erro, ou null se o valor é válido. */
function firstMessage(input: unknown): string | null {
  const result = availabilitySchema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

describe('availabilitySchema', () => {
  it('aceita 21 períodos únicos com horas válidas', () => {
    const slots = zeroWeek().map((slot) => ({
      ...slot,
      hours: slot.period === 'manha' ? 1 : slot.period === 'tarde' ? 2 : 3,
    }));

    const result = availabilitySchema.safeParse(slots);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toHaveLength(21);
  });

  it('aceita a rotina toda zerada (primeira gravação)', () => {
    expect(firstMessage(zeroWeek())).toBeNull();
  });

  it.each([
    { hours: 0.25, message: 'Use passos de 30 minutos.' },
    { hours: -0.5, message: 'As horas não podem ser negativas.' },
    { hours: 12.5, message: 'Cada período aceita no máximo 12 horas.' },
    { hours: 13, message: 'Cada período aceita no máximo 12 horas.' },
  ])('recusa $hours h num período: $message', ({ hours, message }) => {
    expect(firstMessage(withSlot(zeroWeek(), 1, 'manha', { hours }))).toBe(message);
  });

  it('aceita os limites: 12 h num período e o menor passo, 0,5 h', () => {
    const slots = withSlot(withSlot(zeroWeek(), 1, 'manha', { hours: 12 }), 1, 'tarde', { hours: 0.5 });

    expect(firstMessage(slots)).toBeNull();
  });

  it('recusa um dia com mais de 24 h somadas', () => {
    const slots = withSlot(
      withSlot(withSlot(zeroWeek(), 1, 'manha', { hours: 12 }), 1, 'tarde', { hours: 12 }),
      1,
      'noite',
      { hours: 0.5 },
    );

    expect(firstMessage(slots)).toBe('Um dia não pode passar de 24 horas.');
  });

  it('aceita um dia com exatamente 24 h', () => {
    const slots = withSlot(withSlot(zeroWeek(), 1, 'manha', { hours: 12 }), 1, 'tarde', { hours: 12 });

    expect(firstMessage(slots)).toBeNull();
  });

  it('recusa menos de 21 períodos', () => {
    expect(firstMessage(zeroWeek().slice(0, 20))).toBe('A rotina precisa ter 21 períodos (7 dias × 3).');
  });

  it('recusa mais de 21 períodos', () => {
    expect(firstMessage([...zeroWeek(), zeroWeek()[0]])).toBe('A rotina precisa ter 21 períodos (7 dias × 3).');
  });

  it('recusa o mesmo (dia, período) repetido mesmo com 21 itens', () => {
    const slots = zeroWeek();
    slots[20] = { ...slots[0] };

    expect(firstMessage(slots)).toBe('Há períodos repetidos na rotina.');
  });

  it('recusa dia da semana fora de 0 a 6', () => {
    expect(firstMessage(withSlot(zeroWeek(), 0, 'manha', { weekday: 7 }))).toBe('Dia da semana inválido.');
  });

  it('recusa período desconhecido', () => {
    const slots: unknown[] = zeroWeek();
    slots[0] = { ...zeroWeek()[0], period: 'madrugada' };

    expect(firstMessage(slots)).toBe('Período inválido.');
  });

  it('recusa marca de pico que não é booleana', () => {
    const slots: unknown[] = zeroWeek();
    slots[0] = { ...zeroWeek()[0], isPeak: 'sim' };

    expect(firstMessage(slots)).toBe('Marca de pico inválida.');
  });
});
```

Run: `npx vitest run tests/lib/availability/schema.test.ts`
Expected: FAIL por falha de resolução de `@/lib/availability/schema`.

- [ ] **Step 4: Implementar `schema.ts` (GREEN)**

Crie `src/lib/availability/schema.ts` (Zod 4: `error` nas construções e nas checagens; o passo é checado por `refine` porque os múltiplos de 0,5 são exatos):

```ts
import { z } from 'zod';
import { MAX_DAY_MINUTES, MAX_PERIOD_MINUTES, PERIODS, STEP_MINUTES } from './constants';

const MINUTES_PER_HOUR = 60;
const STEP_HOURS = STEP_MINUTES / MINUTES_PER_HOUR;
const MAX_PERIOD_HOURS = MAX_PERIOD_MINUTES / MINUTES_PER_HOUR;
const MAX_DAY_HOURS = MAX_DAY_MINUTES / MINUTES_PER_HOUR;
/** 7 dias × 3 períodos. */
const SLOT_COUNT = 21;

const slotSchema = z.object({
  weekday: z
    .int({ error: 'Dia da semana inválido.' })
    .min(0, { error: 'Dia da semana inválido.' })
    .max(6, { error: 'Dia da semana inválido.' }),
  period: z.enum(PERIODS, { error: 'Período inválido.' }),
  hours: z
    .number({ error: 'Horas inválidas.' })
    .min(0, { error: 'As horas não podem ser negativas.' })
    .max(MAX_PERIOD_HOURS, { error: `Cada período aceita no máximo ${MAX_PERIOD_HOURS} horas.` })
    .refine((hours) => Number.isInteger(hours / STEP_HOURS), {
      error: `Use passos de ${STEP_MINUTES} minutos.`,
    }),
  isPeak: z.boolean({ error: 'Marca de pico inválida.' }),
});

type Slot = z.infer<typeof slotSchema>;

function hasUniquePairs(slots: readonly Slot[]): boolean {
  return new Set(slots.map((slot) => `${slot.weekday}|${slot.period}`)).size === slots.length;
}

function daysWithinLimit(slots: readonly Slot[]): boolean {
  const hoursByDay = new Map<number, number>();
  for (const slot of slots) hoursByDay.set(slot.weekday, (hoursByDay.get(slot.weekday) ?? 0) + slot.hours);
  return [...hoursByDay.values()].every((hours) => hours <= MAX_DAY_HOURS);
}

/**
 * Valida o que a Server Action recebe do navegador: exatamente 21 pares (dia, período) únicos,
 * horas em passos de 30 min entre 0 e 12 por período e no máximo 24 por dia. A saída é um `AvailabilitySlot[]`.
 */
export const availabilitySchema = z
  .array(slotSchema)
  .length(SLOT_COUNT, { error: `A rotina precisa ter ${SLOT_COUNT} períodos (7 dias × 3).` })
  .refine(hasUniquePairs, { error: 'Há períodos repetidos na rotina.' })
  .refine(daysWithinLimit, { error: `Um dia não pode passar de ${MAX_DAY_HOURS} horas.` });

export type AvailabilityInput = z.infer<typeof availabilitySchema>;
```

Run: `npx vitest run tests/lib/availability/schema.test.ts`
Expected: `Tests  15 passed (15)`. Se um teste de mensagem falhar por causa da ordem dos issues do Zod 4, ajuste a **construção do dado do teste** para violar uma regra só — não relaxe o teste nem mude a mensagem.

- [ ] **Step 5: `formatDuration` (teste + implementação)**

Crie `tests/lib/availability/format.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { formatDuration } from '@/lib/availability/format';

describe('formatDuration', () => {
  it.each([
    { minutes: 0, text: '—' },
    { minutes: 30, text: '30 min' },
    { minutes: 40, text: '40 min' },
    { minutes: 45, text: '45 min' },
    { minutes: 60, text: '1h' },
    { minutes: 65, text: '1h05' },
    { minutes: 90, text: '1h30' },
    { minutes: 120, text: '2h' },
    { minutes: 720, text: '12h' },
    { minutes: 1440, text: '24h' },
  ])('$minutes min => $text', ({ minutes, text }) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});
```

Run: `npx vitest run tests/lib/availability/format.test.ts` → FAIL (módulo inexistente). Crie `src/lib/availability/format.ts`:

```ts
const MINUTES_PER_HOUR = 60;

/** Duração no formato brasileiro do PRD: 0 -> "—", 30 -> "30 min", 60 -> "1h", 90 -> "1h30". */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '—';
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h${String(rest).padStart(2, '0')}`;
}
```

Run: `npx vitest run tests/lib/availability/format.test.ts`
Expected: `Tests  10 passed (10)`.

- [ ] **Step 6: Teste da grade (RED)**

Crie `tests/lib/availability/grid.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { PERIODS, WEEKDAYS } from '@/lib/availability/constants';
import {
  canStepDown,
  canStepUp,
  cellsToSlots,
  dayMinutes,
  findCell,
  isDirty,
  isRoutineEmpty,
  slotsToCells,
  stepCell,
  togglePeak,
  weekdayAtPosition,
} from '@/lib/availability/grid';
import type { RoutineCells } from '@/lib/availability/grid';
import { rowsToSlots } from '@/lib/availability/mapping';
import { availabilitySchema } from '@/lib/availability/schema';
import type { Period } from '@/lib/scheduler';

const emptyCells = (): RoutineCells => slotsToCells(rowsToSlots([]));

/** Aperta o + `times` vezes na célula pedida (para sozinho na trava). */
function raise(cells: RoutineCells, weekday: number, period: Period, times: number): RoutineCells {
  let current = cells;
  for (let press = 0; press < times; press++) current = stepCell(current, weekday, period, 'up');
  return current;
}

describe('grade da rotina (minutos)', () => {
  it('findCell acha a célula de cada (dia, período)', () => {
    const cells = emptyCells();
    for (const weekday of WEEKDAYS) {
      for (const period of PERIODS) {
        const cell = findCell(cells, weekday, period);
        expect([cell.weekday, cell.period]).toEqual([weekday, period]);
      }
    }
  });

  it('canStepDown só quando há minutos para tirar', () => {
    const cells = emptyCells();

    expect(canStepDown(cells, 1, 'manha')).toBe(false);
    expect(canStepDown(raise(cells, 1, 'manha', 1), 1, 'manha')).toBe(true);
  });

  it('canStepUp trava quando o período chega a 12 h (720 min)', () => {
    const cells = emptyCells();

    expect(canStepUp(raise(cells, 1, 'manha', 23), 1, 'manha')).toBe(true); // 690 min
    expect(canStepUp(raise(cells, 1, 'manha', 24), 1, 'manha')).toBe(false); // 720 min
  });

  it('canStepUp trava quando o dia chega a 24 h, mesmo com o período abaixo de 12 h', () => {
    const full = raise(raise(emptyCells(), 1, 'manha', 24), 1, 'tarde', 24); // 720 + 720

    expect(dayMinutes(full, 1)).toBe(1440);
    expect(canStepUp(full, 1, 'noite')).toBe(false);
    expect(canStepUp(full, 2, 'noite')).toBe(true); // outro dia não é afetado
  });

  it('stepCell sobe 30 min só na célula pedida e não altera a entrada', () => {
    const cells = emptyCells();

    const next = stepCell(cells, 2, 'tarde', 'up');

    expect(findCell(next, 2, 'tarde').minutes).toBe(30);
    expect(next.filter((cell) => cell.minutes !== 0)).toHaveLength(1);
    expect(findCell(cells, 2, 'tarde').minutes).toBe(0);
  });

  it('stepCell desce 30 min', () => {
    const cells = raise(emptyCells(), 4, 'noite', 3); // 90 min

    expect(findCell(stepCell(cells, 4, 'noite', 'down'), 4, 'noite').minutes).toBe(60);
  });

  it('stepCell bloqueado devolve a mesma referência (nada muda)', () => {
    const cells = emptyCells();
    expect(stepCell(cells, 0, 'manha', 'down')).toBe(cells);

    const max = raise(cells, 0, 'manha', 24);
    expect(stepCell(max, 0, 'manha', 'up')).toBe(max);
  });

  it('togglePeak liga e desliga só a célula pedida', () => {
    const on = togglePeak(emptyCells(), 5, 'manha');

    expect(findCell(on, 5, 'manha').isPeak).toBe(true);
    expect(on.filter((cell) => cell.isPeak)).toHaveLength(1);
    expect(findCell(togglePeak(on, 5, 'manha'), 5, 'manha').isPeak).toBe(false);
  });

  it('weekdayAtPosition: segunda é 1 e domingo (última posição na tela) é 0', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(weekdayAtPosition)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('converte minutos da tela em horas do contrato (e de volta)', () => {
    const cells = raise(emptyCells(), 1, 'manha', 3); // 90 min

    const slots = cellsToSlots(cells);

    expect(slots.find((slot) => slot.weekday === 1 && slot.period === 'manha')?.hours).toBe(1.5);
    expect(slotsToCells(slots)).toEqual(cells);
  });

  it('isDirty detecta mudança de minutos e de pico, e voltar ao salvo deixa de ser mudança', () => {
    const saved = emptyCells();

    expect(isDirty(saved, saved)).toBe(false);
    expect(isDirty(raise(saved, 1, 'manha', 1), saved)).toBe(true);
    expect(isDirty(togglePeak(saved, 1, 'manha'), saved)).toBe(true);
    expect(isDirty(stepCell(raise(saved, 1, 'manha', 1), 1, 'manha', 'down'), saved)).toBe(false);
  });

  it('isRoutineEmpty: tudo zerado e sem pico é "nada salvo"; qualquer minuto ou pico não é', () => {
    const cells = emptyCells();

    expect(isRoutineEmpty(cells)).toBe(true);
    expect(isRoutineEmpty(raise(cells, 3, 'tarde', 1))).toBe(false);
    expect(isRoutineEmpty(togglePeak(cells, 3, 'tarde'))).toBe(false);
  });

  it('a grade nunca produz um estado que o schema do servidor recuse', () => {
    let cells = emptyCells();
    for (const weekday of WEEKDAYS) {
      for (const period of PERIODS) {
        for (let press = 0; press < 100; press++) {
          const next = stepCell(cells, weekday, period, 'up');
          if (next === cells) break;
          cells = next;
          expect(availabilitySchema.safeParse(cellsToSlots(cells)).success).toBe(true);
        }
      }
    }

    // Cada dia termina cheio: manhã 12 h + tarde 12 h; a noite fica sem espaço (24 h por dia).
    for (const weekday of WEEKDAYS) {
      expect(findCell(cells, weekday, 'manha').minutes).toBe(720);
      expect(findCell(cells, weekday, 'tarde').minutes).toBe(720);
      expect(findCell(cells, weekday, 'noite').minutes).toBe(0);
    }
  });
});
```

Run: `npx vitest run tests/lib/availability/grid.test.ts`
Expected: FAIL por falha de resolução de `@/lib/availability/grid`.

- [ ] **Step 7: Implementar `grid.ts` (GREEN)**

Crie `src/lib/availability/grid.ts`. Estado imutável: toda função devolve um array novo, ou **o mesmo array** quando nada muda (o React não re-renderiza à toa). As 21 células ficam na ordem canônica de `rowsToSlots` (dia 0..6 × manhã, tarde, noite); `findCell` usa essa ordem.

```ts
import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { MAX_DAY_MINUTES, MAX_PERIOD_MINUTES, PERIODS, STEP_MINUTES } from './constants';

/** Uma linha da grade na unidade da tela: minutos, não horas. */
export interface RoutineCell {
  weekday: number;
  period: Period;
  minutes: number;
  isPeak: boolean;
}

/** As 21 células, na ordem canônica de `rowsToSlots`. */
export type RoutineCells = readonly RoutineCell[];

const MINUTES_PER_HOUR = 60;

/** Posição na tela (0 = segunda ... 6 = domingo) -> `weekday` do contrato (0 = domingo). */
export function weekdayAtPosition(position: number): number {
  return (position + 1) % 7;
}

export function slotsToCells(slots: readonly AvailabilitySlot[]): RoutineCell[] {
  return slots.map(({ weekday, period, hours, isPeak }) => ({
    weekday,
    period,
    minutes: Math.round(hours * MINUTES_PER_HOUR),
    isPeak,
  }));
}

/** Os minutos da tela viram as horas do contrato do scheduler (múltiplos de 0,5: exatos). */
export function cellsToSlots(cells: RoutineCells): AvailabilitySlot[] {
  return cells.map(({ weekday, period, minutes, isPeak }) => ({
    weekday,
    period,
    hours: minutes / MINUTES_PER_HOUR,
    isPeak,
  }));
}

export function findCell(cells: RoutineCells, weekday: number, period: Period): RoutineCell {
  return cells[weekday * PERIODS.length + PERIODS.indexOf(period)];
}

export function dayMinutes(cells: RoutineCells, weekday: number): number {
  return cells.filter((cell) => cell.weekday === weekday).reduce((sum, cell) => sum + cell.minutes, 0);
}

export function canStepDown(cells: RoutineCells, weekday: number, period: Period): boolean {
  return findCell(cells, weekday, period).minutes - STEP_MINUTES >= 0;
}

/** Trava no máximo do período (12 h) e no máximo do dia (24 h). */
export function canStepUp(cells: RoutineCells, weekday: number, period: Period): boolean {
  const periodMinutes = findCell(cells, weekday, period).minutes;
  return (
    periodMinutes + STEP_MINUTES <= MAX_PERIOD_MINUTES &&
    dayMinutes(cells, weekday) + STEP_MINUTES <= MAX_DAY_MINUTES
  );
}

export function stepCell(
  cells: RoutineCells,
  weekday: number,
  period: Period,
  direction: 'up' | 'down',
): RoutineCells {
  const allowed = direction === 'up' ? canStepUp(cells, weekday, period) : canStepDown(cells, weekday, period);
  if (!allowed) return cells;
  const delta = direction === 'up' ? STEP_MINUTES : -STEP_MINUTES;
  return cells.map((cell) =>
    cell.weekday === weekday && cell.period === period ? { ...cell, minutes: cell.minutes + delta } : cell,
  );
}

export function togglePeak(cells: RoutineCells, weekday: number, period: Period): RoutineCells {
  return cells.map((cell) =>
    cell.weekday === weekday && cell.period === period ? { ...cell, isPeak: !cell.isPeak } : cell,
  );
}

/** Há diferença entre a grade atual e a última salva? (mesma ordem canônica nas duas) */
export function isDirty(current: RoutineCells, saved: RoutineCells): boolean {
  return current.some((cell, index) => cell.minutes !== saved[index].minutes || cell.isPeak !== saved[index].isPeak);
}

/** "Primeiro acesso": nada de minutos nem de pico (A9). */
export function isRoutineEmpty(cells: RoutineCells): boolean {
  return cells.every((cell) => cell.minutes === 0 && !cell.isPeak);
}
```

Run: `npx vitest run tests/lib/availability/grid.test.ts`
Expected: `Tests  13 passed (13)`.

- [ ] **Step 8: Teste do `safeRedirectPath` (RED)**

Crie `tests/lib/auth/safeRedirectPath.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { safeRedirectPath } from '@/lib/auth/safeRedirectPath';

const ORIGIN = 'http://localhost:3000';
const FALLBACK = '/rotina';

describe('safeRedirectPath', () => {
  it.each([
    { caso: 'URL sem protocolo (//evil.com)', next: '//evil.com' },
    { caso: 'barra invertida (/\\evil.com)', next: '/\\evil.com' },
    { caso: 'barra e barra invertida (/\\/evil.com)', next: '/\\/evil.com' },
    { caso: 'TAB no meio (/<TAB>/evil.com)', next: '/\t/evil.com' },
    { caso: 'URL absoluta de outra origem', next: 'https://evil.com/x' },
    { caso: 'ponto no caminho (/.//evil.com resolve para //evil.com)', next: '/.//evil.com' },
    { caso: 'esquema javascript:', next: 'javascript:alert(1)' },
  ])('recusa $caso', ({ next }) => {
    expect(safeRedirectPath(next, ORIGIN)).toBe(FALLBACK);
  });

  it.each([
    { caso: 'texto vazio', next: '' },
    { caso: 'null', next: null },
    { caso: 'undefined', next: undefined },
  ])('usa o caminho padrão para $caso', ({ next }) => {
    expect(safeRedirectPath(next, ORIGIN)).toBe(FALLBACK);
  });

  it('mantém um caminho válido com query', () => {
    expect(safeRedirectPath('/rotina?semana=2', ORIGIN)).toBe('/rotina?semana=2');
  });

  it('aceita URL absoluta da mesma origem e devolve só o caminho', () => {
    expect(safeRedirectPath('http://localhost:3000/projetos?x=1', ORIGIN)).toBe('/projetos?x=1');
  });
});
```

Run: `npx vitest run tests/lib/auth/safeRedirectPath.test.ts`
Expected: FAIL por falha de resolução de `@/lib/auth/safeRedirectPath`.

- [ ] **Step 9: Implementar `safeRedirectPath` (GREEN)**

Crie `src/lib/auth/safeRedirectPath.ts`:

```ts
const FALLBACK_PATH = '/rotina';

/** Barra invertida e caracteres de controle: o navegador trata `/\evil.com` e `/<TAB>/evil.com` como `//evil.com`. */
function hasForbiddenCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '\\' || code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Barreira do app contra redirecionamento aberto: devolve um caminho do próprio site (`/algo?query`)
 * ou `/rotina`. Não depende do `trustedOrigins` da biblioteca de login.
 *
 * Resolve `next` contra a origem do site e só aceita se continuar nela. O teste extra do `//` cobre
 * `/.//evil.com`: o `new URL` o resolve na mesma origem com `pathname` `//evil.com`, que devolvido
 * como `Location` seria um redirecionamento para outro host.
 */
export function safeRedirectPath(next: string | null | undefined, siteOrigin: string): string {
  if (!next || hasForbiddenCharacter(next)) return FALLBACK_PATH;

  let resolved: URL;
  try {
    resolved = new URL(next, siteOrigin);
  } catch {
    return FALLBACK_PATH;
  }

  if (resolved.origin !== new URL(siteOrigin).origin) return FALLBACK_PATH;
  if (resolved.pathname.startsWith('//')) return FALLBACK_PATH;
  return `${resolved.pathname}${resolved.search}`;
}
```

Run: `npx vitest run tests/lib/auth/safeRedirectPath.test.ts`
Expected: `Tests  12 passed (12)`. (Prova de que o teste do `/.//evil.com` guarda a linha do `//`: apague-a numa cópia descartável e veja esse caso ficar vermelho; não deixe a mutação no working tree.)

- [ ] **Step 10: Gates**

```powershell
npm run test
npm run lint
npm run typecheck
git status --short
```

Expected: `Test Files  12 passed (12)`, `Tests  146 passed (146)` (88 + 58: mapping 8, schema 15, format 10, grid 13, safeRedirectPath 12); lint e typecheck com exit 0; `git status` mostra só os arquivos desta tarefa e nada sob `src/lib/scheduler/`.

- [ ] **Step 11: Commit (controlador)**

```powershell
git add src/lib/availability/constants.ts src/lib/availability/mapping.ts src/lib/availability/schema.ts src/lib/availability/format.ts src/lib/availability/grid.ts src/lib/auth/safeRedirectPath.ts tests/lib/availability/mapping.test.ts tests/lib/availability/schema.test.ts tests/lib/availability/format.test.ts tests/lib/availability/grid.test.ts tests/lib/auth/safeRedirectPath.test.ts
git commit -m "feat: módulos puros da rotina (mapping, schema, grade, formato) e safeRedirectPath"
```

---

## Task 3: Schema Drizzle, migration e queries (login + `availability`)

**Files:**
- Create: `src/lib/auth/createAuth.ts`, `scripts/auth-cli.ts`
- Create (gerado pelo CLI do Better Auth): `src/lib/db/auth-schema.ts`
- Create: `src/lib/db/schema.ts`, `src/lib/db/types.ts`, `src/lib/db/client.ts`, `src/lib/db/index.ts`
- Create: `drizzle.config.ts`, `drizzle/**` (gerado por `drizzle-kit generate`)
- Create: `scripts/migrate.ts`
- Modify: `package.json` (scripts `db:generate`, `db:migrate`, `auth:schema`)
- Create: `src/lib/availability/queries.ts`, `src/lib/availability/index.ts`
- Create: `tests/helpers/testDb.ts`
- Test: `tests/lib/availability/queries.test.ts`
- Modify (só se o lint reclamar do arquivo gerado): `eslint.config.mjs`

**Depends-on:** 1; 2 apenas na **Parte B** (os passos 8–9: `queries.ts` importa `mapping.ts`). Os `Files` de 2 e 3 são disjuntos, como o SPEC diz, mas 3 consome a saída de 2: a regra 08 pede ondas seriais (`[2]` → `[3]`). Para paralelizar mesmo assim, o implementador da 3 faz a Parte A (passos 1–7) enquanto a 2 roda e só inicia a Parte B depois do `DONE` da 2.

**Interfaces:**
- Consumes: `rowsToSlots`, `slotsToRows`, `AvailabilityRow` (T2, só na Parte B); `env` (T1); dependências (T1).
- Produces: `createAuth(deps)` e `AuthDeps` (T4 liga e testa); tabelas `user`, `session`, `account`, `verification`, `availability` e o tipo `Database`; `db` e `pool` (T4/T5); `getAvailability(db, userId)` e `saveAvailability(db, userId, slots)` (T5); `createTestDb()` e `seedUser()` (T4); `drizzle/` com a migration real.

**Context:**
- **Por que `createAuth.ts` nasce aqui (A4).** As tabelas do login vêm do CLI do Better Auth (SPEC §5), e o CLI lê a configuração (plugins e `advanced.database.generateId`). Sem ela não há `user` para a FK de `availability.user_id`. `createAuth` recebe tudo por parâmetro (nada de `env`), então roda no app, no CLI e nos testes. O CLI `npx auth@1.7.28 generate` **não consulta o banco** (a doc oficial diz que, para Drizzle, ele roda sem o adaptador); por isso `scripts/auth-cli.ts` passa um `db` vazio.
- **uuid (V1).** Com `advanced.database.generateId: "uuid"` o gerador do CLI (lido no código v1.7.28) escreve `id` como ``uuid("id").default(sql`pg_catalog.gen_random_uuid()`).primaryKey()`` e as FKs que apontam para `id` como `uuid(...)`. `availability.user_id uuid` casa com isso.
- **`numeric` (V2).** Lido no código do Drizzle 0.45.4: `numeric('hours', { mode: 'number' })` vira `PgNumericNumber`, cujo `mapFromDriverValue` devolve `Number(value)` quando o driver entrega texto (o `pg` entrega) e cujo `mapToDriverValue` é `String`. O tipo TypeScript é `number`. Por isso `rowsToSlots` não converte nada. O teste do passo 8 fixa o tipo em tempo de execução.
- **Migrator (V6).** Lido no código 0.45.4: `migrate(db, { migrationsFolder })` lê `meta/_journal.json` e `${tag}.sql`, **corta o arquivo em cada `--> statement-breakpoint`** e executa cada pedaço separadamente numa transação (tabela de controle padrão `drizzle.__drizzle_migrations`). Por isso uma migration customizada com função + gatilho precisa do marcador entre eles; a migration gerada por `drizzle-kit generate` já o traz. A migration deste spec não tem função nem gatilho; o spike do passo 6 só confirma a premissa do SPEC §9 para o plano de Atividades.
- **TLS (V9, A8).** Detalhado no passo 7 e no passo 11.

- [ ] **Step 1: `createAuth.ts` (Parte A)**

Crie `src/lib/auth/createAuth.ts`. O retorno fica **inferido** de propósito (um `Auth` genérico perderia o tipo de `auth.api.signInMagicLink`). `nextCookies()` é sempre o último plugin (a documentação exige). `disabledPaths` fecha só o HTTP (o código do roteador aplica a lista no `onRequest`; `auth.api.*` não passa por ali — V4).

```ts
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { magicLink } from 'better-auth/plugins';

/** O `db` do Drizzle no tipo que o adaptador da biblioteca aceita. */
type AdapterDb = Parameters<typeof drizzleAdapter>[0];

export interface AuthDeps {
  db: AdapterDb;
  secret: string;
  baseURL: string;
  /** Entrega o e-mail do link; recebe só o que o e-mail precisa. */
  sendMagicLink: (message: { email: string; url: string }) => Promise<void>;
}

/**
 * Fábrica da instância do Better Auth. Recebe tudo por parâmetro (nada de `env` aqui) para rodar igual
 * no app, no CLI que gera o schema e nos testes com PGlite. O adaptador descobre as tabelas pelo schema
 * do próprio `db` (`drizzle({ client, schema })`).
 */
export function createAuth({ db, secret, baseURL, sendMagicLink }: AuthDeps) {
  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, { provider: 'pg' }),
    // Ids uuid: `availability.user_id` (uuid) referencia `user.id`.
    advanced: { database: { generateId: 'uuid' } },
    // O pedido de link só passa pelo Server Action (`requestMagicLink`: usuário existente + limite).
    // `disabledPaths` fecha o POST HTTP; `auth.api.signInMagicLink` continua valendo.
    disabledPaths: ['/sign-in/magic-link'],
    plugins: [
      magicLink({
        // Cadastro desligado. O plugin só barra na verificação do link (new_user_signup_disabled);
        // no pedido ele envia mesmo assim — quem barra e-mail desconhecido é `requestMagicLink`.
        disableSignUp: true,
        sendMagicLink: async ({ email, url }) => sendMagicLink({ email, url }),
      }),
      nextCookies(), // sempre o último plugin
    ],
  });
}
```

- [ ] **Step 2: Config do CLI e scripts do `package.json`**

Crie `scripts/auth-cli.ts`:

```ts
// Config só para o CLI do Better Auth gerar o schema do login (`npm run auth:schema`).
// O CLI lê plugins e opções daqui e não consulta o banco, por isso o `db` é um objeto vazio.
import { createAuth } from '@/lib/auth/createAuth';

export const auth = createAuth({
  db: {},
  secret: 'segredo-so-para-o-cli-gerar-o-schema',
  baseURL: 'http://localhost:3000',
  sendMagicLink: async () => {},
});

// A documentação não diz se o CLI procura o export `auth` ou o padrão: valem os dois.
export default auth;
```

Em `package.json`, acrescente ao objeto `scripts` (mantenha os existentes):

```json
"db:generate": "drizzle-kit generate",
"db:migrate": "tsx --env-file=.env.local scripts/migrate.ts",
"auth:schema": "npx auth@1.7.28 generate --config scripts/auth-cli.ts --output src/lib/db/auth-schema.ts --yes"
```

(O CLI fica na **mesma versão** da biblioteca, 1.7.28, em vez de `auth@latest` como na doc: um CLI mais novo poderia gerar um schema diferente do que o runtime espera. Ao atualizar o `better-auth`, atualize os dois juntos.)

- [ ] **Step 3: Gerar as tabelas do login com o CLI — VERIFICAR NA EXECUÇÃO (V8)**

```powershell
npx auth@1.7.28 generate --help
npm run auth:schema
```

Expected: `--help` lista `--config`, `--output`, `-y, --yes`, `--adapter` e `--dialect`. O segundo comando cria `src/lib/db/auth-schema.ts` com `pgTable("user"`, `pgTable("session"`, `pgTable("account"`, `pgTable("verification"` e blocos `relations(`.
**Plano B (V8):** se o CLI não conseguir carregar `scripts/auth-cli.ts` (erro de import ou de alias), rode com `--adapter drizzle --dialect <valor que o --help indicar para Postgres>` (a documentação diz que Drizzle e Prisma rodam sem o adaptador de banco, lendo plugins e opções do arquivo); persistindo o erro, copie o corpo de `createAuth.ts` para um `auth.ts` temporário na raiz, rode sem `--config` e apague-o depois. O CLI exige Node ≥ 22.12 (a máquina tem 26).

- [ ] **Step 4: Confirmar os ids uuid — VERIFICAR NA EXECUÇÃO (V1)**

```powershell
Select-String -Path src/lib/db/auth-schema.ts -Pattern 'uuid\(' | ForEach-Object { $_.Line.Trim() }
Select-String -Path src/lib/db/auth-schema.ts -Pattern 'text\("id"\)|text\("user_id"\)'
```

Expected: o primeiro comando lista `uuid("id")` (com `gen_random_uuid()` e `primaryKey()`) nas **quatro** tabelas e `uuid("user_id")` em `session` e `account`; o segundo não imprime nada. **Se imprimir `text("id")` ou `text("user_id")`, pare:** o CLI ignorou `generateId`. Plano B: troque `availability.userId` por `text('user_id')` no passo 5 (o `userId` das queries é `string` nos dois casos) e registre a divergência nos Riscos. Se o lint reclamar do arquivo gerado, **não o edite**: adicione `'src/lib/db/auth-schema.ts'` ao `ignores` do `eslint.config.mjs` (e diga isso no commit).

- [ ] **Step 5: `schema.ts`, `types.ts`, `drizzle.config.ts` e a migration — VERIFICAR NA EXECUÇÃO (V12)**

Crie `src/lib/db/schema.ts` (imports **relativos**: o `drizzle-kit` não resolve o alias `@/`):

```ts
import { sql } from 'drizzle-orm';
import { boolean, check, integer, numeric, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth-schema';

// Tabelas do login (user, session, account, verification): geradas pelo CLI do Better Auth. Não editar à mão.
export * from './auth-schema';

/**
 * Horas livres por dia da semana e período (SPEC-ROT §6). Sem RLS: a posse é checada pelo app
 * (`queries.ts` sempre filtra por `userId`). O passo de 30 min e o limite de 24 h por dia ficam na
 * validação do app, porque o banco não vê as 3 linhas do dia juntas.
 */
export const availability = pgTable(
  'availability',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** 0 = domingo ... 6 = sábado (contrato do scheduler). */
    weekday: integer('weekday').notNull(),
    period: text('period', { enum: ['manha', 'tarde', 'noite'] }).notNull(),
    /** `numeric` em modo número: o `pg` entrega texto e o Drizzle converte com `Number()` (V2). */
    hours: numeric('hours', { mode: 'number' }).notNull().default(0),
    isPeak: boolean('is_peak').notNull().default(false),
  },
  (table) => [
    unique('availability_user_weekday_period_key').on(table.userId, table.weekday, table.period),
    check('availability_weekday_range', sql`${table.weekday} between 0 and 6`),
    check('availability_period_values', sql`${table.period} in ('manha', 'tarde', 'noite')`),
    check('availability_hours_range', sql`${table.hours} >= 0 and ${table.hours} <= 12`),
  ],
);
```

Crie `src/lib/db/types.ts` (A13):

```ts
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema';

/** O `db` do Drizzle, de qualquer driver Postgres (`pg` no app, PGlite nos testes). */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
```

Crie `drizzle.config.ts` (só gera; quem aplica é `scripts/migrate.ts`, A7):

```ts
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
});
```

Gere a migration e confira:

```powershell
npm run db:generate -- --name=perfil-de-rotina
Get-ChildItem -Recurse drizzle | Select-Object -ExpandProperty FullName
Get-Content drizzle\0000_perfil-de-rotina.sql
npm run typecheck
```

Expected: `drizzle/0000_perfil-de-rotina.sql`, `drizzle/meta/_journal.json` e `drizzle/meta/0000_snapshot.json` (layout 0.x). `typecheck` com exit 0. **Confira o SQL contra o SPEC §6** (é a revisão manual da migration):

- `CREATE TABLE "availability"` com `"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL`, `"user_id" uuid NOT NULL`, `"weekday" integer NOT NULL`, `"period" text NOT NULL`, `"hours" numeric DEFAULT … NOT NULL` (o default é zero), `"is_peak" boolean DEFAULT false NOT NULL`;
- `CONSTRAINT "availability_user_weekday_period_key" UNIQUE("user_id","weekday","period")` e os três `CHECK` (`weekday between 0 and 6`, `period in ('manha', 'tarde', 'noite')`, `hours >= 0 and hours <= 12`);
- FK de `"availability"."user_id"` para `"user"("id")` com `ON DELETE cascade`;
- as tabelas `user`, `session`, `account`, `verification`; **nenhum** `ENABLE ROW LEVEL SECURITY`; `--> statement-breakpoint` entre os comandos.

**Plano B (V12):** se o `typecheck` reclamar de `dbCredentials` obrigatório, acrescente `dbCredentials: { url: process.env.DATABASE_URL ?? '' }` ao config; se o `generate` não aceitar `--name`, use o nome que ele gerar e ajuste os comandos seguintes; se o `generate` falhar ao resolver `./auth-schema` (ESM sem extensão), consolide o conteúdo de `auth-schema.ts` dentro de `schema.ts` e registre nos Riscos. **Drift:** depois de qualquer mudança nas opções de `createAuth`, rode `npm run auth:schema` e depois `npm run db:generate`: o esperado é "nada a migrar"; se gerar migration nova, as tabelas do login mudaram e o dono precisa saber.

- [ ] **Step 6: Helper de teste e spike do PGlite — VERIFICAR NA EXECUÇÃO (V6)**

Crie `tests/helpers/testDb.ts` (Postgres em memória com a **migration real**; nenhum teste usa a Railway):

```ts
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';

export interface TestDb {
  db: Database;
  close: () => Promise<void>;
}

/** PGlite com as migrations de `drizzle/` aplicadas. Cada arquivo de teste cria o seu. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: 'drizzle' });
  return { db, close: () => client.close() };
}

/** Cria um usuário mínimo (e-mail já verificado) e devolve o id. */
export async function seedUser(db: Database, email: string): Promise<string> {
  const [created] = await db
    .insert(schema.user)
    .values({ name: email, email, emailVerified: true })
    .returning({ id: schema.user.id });
  return created.id;
}
```

Spike **descartável** (V6; não commitar). Crie `spike-f.mjs` na raiz do repo e rode `node spike-f.mjs`:

```js
// Confirma PGlite 0.6.1 + migrator do Drizzle 0.45.4 com a migration real e o efeito do
// `--> statement-breakpoint` numa migration customizada (função + gatilho).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

const CREATE_TABLE = 'CREATE TABLE spike (id int, touched timestamptz);';
const CREATE_FUNCTION =
  'CREATE FUNCTION spike_touch() RETURNS trigger AS $$ BEGIN NEW.touched = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;';
const CREATE_TRIGGER =
  'CREATE TRIGGER spike_trigger BEFORE INSERT ON spike FOR EACH ROW EXECUTE FUNCTION spike_touch();';

function customMigration(folder, separator) {
  mkdirSync(`${folder}/meta`, { recursive: true });
  writeFileSync(`${folder}/0000_spike.sql`, [CREATE_TABLE, CREATE_FUNCTION, CREATE_TRIGGER].join(separator));
  writeFileSync(
    `${folder}/meta/_journal.json`,
    JSON.stringify({
      version: '7',
      dialect: 'postgresql',
      entries: [{ idx: 0, version: '7', when: 1700000000000, tag: '0000_spike', breakpoints: true }],
    }),
  );
}

async function run(label, migrationsFolder, after) {
  const client = new PGlite();
  const db = drizzle({ client });
  try {
    await migrate(db, { migrationsFolder });
    console.log(`${label} OK ${after ? await after(client) : ''}`);
  } catch (error) {
    console.log(`${label} FALHOU: ${error instanceof Error ? error.message : error}`);
  } finally {
    await client.close();
  }
}

customMigration('tmp-spike/sem', '\n');
customMigration('tmp-spike/com', '\n--> statement-breakpoint\n');

await run('migration-real', 'drizzle', async (client) => {
  const { rows } = await client.query('select count(*)::int as total from availability');
  return `(${rows[0].total} linhas)`;
});
await run('sem-breakpoint', 'tmp-spike/sem');
await run('com-breakpoint', 'tmp-spike/com');

rmSync('tmp-spike', { recursive: true, force: true });
```

```powershell
node spike-f.mjs
Remove-Item spike-f.mjs
git status --short
```

Expected: `migration-real OK (0 linhas)`; `sem-breakpoint FALHOU: …` (mensagem típica: "cannot insert multiple commands into a prepared statement"); `com-breakpoint OK`. Depois do `Remove-Item`, nem `spike-f.mjs` nem `tmp-spike/` aparecem no `git status`.
**Se `migration-real` falhar:** PGlite 0.6.1 e Drizzle 0.45.4 divergem — instale a menor versão do PGlite que funcione (`npm view @electric-sql/pglite versions`), registre qual e por quê. **Se `sem-breakpoint` passar:** a premissa do SPEC §9 não vale para esta versão do PGlite; registre para o plano de Atividades (não bloqueia este).

- [ ] **Step 7: `client.ts`, `index.ts` do banco e `migrate.ts` (TLS: VERIFICAR NA EXECUÇÃO, V9, no passo 11)**

Crie `src/lib/db/client.ts`. O único cast é o `globalThis` (reaproveita o pool entre recarregamentos do `next dev`). O TLS é imposto aqui (A8): o `sslmode` sai da URL para não brigar com o `ssl` do `Pool`.

```ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '@/lib/env';
import * as schema from './schema';

/** Poucas conexões: o app é de uma pessoa só e funções serverless abrem conexões curtas. */
const MAX_CONNECTIONS = 2;

// Reaproveita o pool entre recarregamentos do `next dev` (HMR); em produção o módulo carrega uma vez.
const globalForDb = globalThis as typeof globalThis & { cadencePool?: Pool };

function createPool(): Pool {
  // O Postgres da Railway usa certificado próprio. No `pg` 8.x, `sslmode=require` vira `ssl: true` (valida a
  // cadeia) e tende a falhar com ele; parâmetros SSL da URL ainda podem sobrescrever o `ssl` do Pool. Por
  // isso o `sslmode` sai da URL e o TLS é imposto aqui: criptografa, mas NÃO autentica o servidor (risco
  // aceito, ver Riscos do plano; confirmar com `npm run db:migrate`, V9).
  const url = new URL(env.DATABASE_URL);
  url.searchParams.delete('sslmode');
  return new Pool({ connectionString: url.toString(), max: MAX_CONNECTIONS, ssl: { rejectUnauthorized: false } });
}

export const pool: Pool = globalForDb.cadencePool ?? createPool();
if (process.env.NODE_ENV !== 'production') globalForDb.cadencePool = pool;

export const db = drizzle({ client: pool, schema });
```

Crie `src/lib/db/index.ts`:

```ts
export { db, pool } from './client';
export * from './schema';
export type { Database } from './types';
```

Crie `scripts/migrate.ts` (aplica as migrations e **confirma que a conexão usa TLS**; saída em pt-BR):

```ts
// Aplica as migrations de `drizzle/` no banco do `.env.local`: npm run db:migrate
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from '@/lib/db/client';

async function main(): Promise<void> {
  await migrate(db, { migrationsFolder: 'drizzle' });

  const { rows } = await pool.query<{ ssl: boolean; version: string | null }>(
    'select ssl, version from pg_stat_ssl where pid = pg_backend_pid()',
  );
  const tls = rows[0];
  if (!tls?.ssl) throw new Error('A conexão com o banco não está usando TLS.');
  console.log(`Migrations aplicadas. TLS ativo (${tls.version ?? 'versão desconhecida'}).`);
}

main()
  .catch((error: unknown) => {
    console.error('Falha ao aplicar as migrations:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
```

Run: `npm run typecheck` — Expected: exit 0. (V10: o `db` do `pg` é passado a `Database` na Parte B, passo 9; se o typecheck daquele passo recusar, siga o plano B da tabela.)

- [ ] **Step 8: Teste das queries (RED) — Parte B**

Crie `tests/lib/availability/queries.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { rowsToSlots } from '@/lib/availability/mapping';
import { getAvailability, saveAvailability } from '@/lib/availability/queries';
import { availability } from '@/lib/db/schema';
import type { AvailabilitySlot } from '@/lib/scheduler';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

/** Semana de exemplo: manhã variável, 2 h à tarde, 1,5 h à noite; segunda à noite é o pico. */
function sampleWeek(morningHours = 1): AvailabilitySlot[] {
  return rowsToSlots([]).map((slot) => ({
    ...slot,
    hours: slot.period === 'manha' ? morningHours : slot.period === 'tarde' ? 2 : 1.5,
    isPeak: slot.weekday === 1 && slot.period === 'noite',
  }));
}

let testDb: TestDb;
let userCounter = 0;

async function newUser(): Promise<string> {
  userCounter += 1;
  return seedUser(testDb.db, `usuario${userCounter}@teste.dev`);
}

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('getAvailability e saveAvailability (Postgres em memória, migration real)', () => {
  it('usuário sem linhas recebe os 21 slots zerados', async () => {
    const userId = await newUser();

    expect(await getAvailability(testDb.db, userId)).toEqual(rowsToSlots([]));
  });

  it('grava as 21 linhas e devolve os mesmos slots, com as horas como número', async () => {
    const userId = await newUser();
    const week = sampleWeek();

    await saveAvailability(testDb.db, userId, week);
    const slots = await getAvailability(testDb.db, userId);
    const rows = await testDb.db.select().from(availability).where(eq(availability.userId, userId));

    expect(slots).toEqual(week);
    expect(typeof slots[0].hours).toBe('number');
    expect(rows).toHaveLength(21);
  });

  it('regravar atualiza os valores sem duplicar linhas', async () => {
    const userId = await newUser();

    await saveAvailability(testDb.db, userId, sampleWeek(1));
    await saveAvailability(testDb.db, userId, sampleWeek(3));
    const rows = await testDb.db.select().from(availability).where(eq(availability.userId, userId));

    expect(await getAvailability(testDb.db, userId)).toEqual(sampleWeek(3));
    expect(rows).toHaveLength(21);
  });

  it('isolamento na leitura: o usuário B não vê a rotina do usuário A', async () => {
    const userA = await newUser();
    const userB = await newUser();
    await saveAvailability(testDb.db, userA, sampleWeek());

    expect(await getAvailability(testDb.db, userB)).toEqual(rowsToSlots([]));
  });

  it('isolamento na gravação: gravar como B não altera as linhas de A', async () => {
    const userA = await newUser();
    const userB = await newUser();
    await saveAvailability(testDb.db, userA, sampleWeek(1));

    await saveAvailability(testDb.db, userB, sampleWeek(4));

    expect(await getAvailability(testDb.db, userA)).toEqual(sampleWeek(1));
    expect(await getAvailability(testDb.db, userB)).toEqual(sampleWeek(4));
    const rowsA = await testDb.db.select().from(availability).where(eq(availability.userId, userA));
    expect(rowsA).toHaveLength(21);
  });

  it('o banco recusa horas acima de 12 mesmo sem a validação do app (defesa em profundidade)', async () => {
    const userId = await newUser();

    await expect(
      testDb.db.insert(availability).values({ userId, weekday: 0, period: 'manha', hours: 13, isPeak: false }),
    ).rejects.toThrow();
  });
});
```

Run: `npx vitest run tests/lib/availability/queries.test.ts`
Expected: FAIL por falha de resolução de `@/lib/availability/queries`.

- [ ] **Step 9: Implementar `queries.ts` e `index.ts` (GREEN) — VERIFICAR NA EXECUÇÃO (V2, V10)**

Crie `src/lib/availability/queries.ts`. O `userId` é parâmetro obrigatório e **sempre** filtra/entra na chave do upsert; `queries.ts` não lê sessão e não conhece a Server Action. `saveAvailability` espera os 21 slots **já validados** (`availabilitySchema`) e faz um único upsert; a coluna `hours` volta como número porque o Drizzle converte (V2).

```ts
import { eq, sql } from 'drizzle-orm';
import { availability } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';
import type { AvailabilitySlot } from '@/lib/scheduler';
import { rowsToSlots, slotsToRows } from './mapping';

/** Os 21 slots do usuário (linha ausente vira 0 h), no formato que `generateSchedule` aceita. */
export async function getAvailability(db: Database, userId: string): Promise<AvailabilitySlot[]> {
  const rows = await db
    .select({
      weekday: availability.weekday,
      period: availability.period,
      hours: availability.hours,
      isPeak: availability.isPeak,
    })
    .from(availability)
    .where(eq(availability.userId, userId));
  return rowsToSlots(rows);
}

/** Um upsert das 21 linhas; o conflito é por (user_id, weekday, period), então nunca toca linhas de outro usuário. */
export async function saveAvailability(
  db: Database,
  userId: string,
  slots: readonly AvailabilitySlot[],
): Promise<void> {
  const values = slotsToRows(slots).map((row) => ({ ...row, userId }));
  await db
    .insert(availability)
    .values(values)
    .onConflictDoUpdate({
      target: [availability.userId, availability.weekday, availability.period],
      set: {
        hours: sql.raw(`excluded.${availability.hours.name}`),
        isPeak: sql.raw(`excluded.${availability.isPeak.name}`),
      },
    });
}
```

Crie `src/lib/availability/index.ts` (só para código de servidor; o Client Component importa `grid`, `format` e `constants` por caminho direto — A14):

```ts
export { rowsToSlots, slotsToRows } from './mapping';
export type { AvailabilityRow } from './mapping';
export { getAvailability, saveAvailability } from './queries';
export { availabilitySchema } from './schema';
export type { AvailabilityInput } from './schema';
```

```powershell
npx vitest run tests/lib/availability/queries.test.ts
npm run typecheck
```

Expected: `Tests  6 passed (6)`; typecheck com exit 0 — **V2:** o segundo teste afirma `typeof slots[0].hours === 'number'` e `toEqual(week)` (inclui 1,5); **V10:** o `db` do PGlite (nos testes) e o `db` do `pg` (`client.ts`) são aceitos como `Database`. Se o typecheck recusar, aplique o plano B da tabela (união `NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>`; em último caso um único cast documentado em `testDb.ts`).

- [ ] **Step 10: Gates**

```powershell
npm run test
npm run lint
npm run typecheck
git status --short
```

Expected: `Test Files  13 passed (13)`, `Tests  152 passed (152)` (146 + 6); lint e typecheck com exit 0; `git status` sem `spike-f.mjs`, sem `tmp-spike/` e sem mudanças em `src/lib/scheduler/`.

- [ ] **Step 11: Aplicar a migration na Railway (precisa do preparo do dono) — VERIFICAR NA EXECUÇÃO (V9, V13)**

Com o `.env.local` preenchido (nomes do passo 8 da T1):

```powershell
npm run db:migrate
```

Expected: exit 0 e a linha `Migrations aplicadas. TLS ativo (TLSv1.3).` (a versão do TLS pode ser outra). Critérios: **V13** — o script leu o `.env.local` (sem ele, falharia com a mensagem "Variáveis de ambiente inválidas" do `parseEnv`); **V9** — a mensagem de TLS vem da consulta a `pg_stat_ssl`, ou seja, a conexão está mesmo criptografada.
**Planos B:** se `tsx --env-file` não repassar a flag, use `node --env-file=.env.local --import tsx scripts/migrate.ts` (e ajuste o script `db:migrate`). Se a conexão falhar por certificado (`SELF_SIGNED_CERT_IN_CHAIN` e parentes), confirme que o app removeu o `sslmode` da URL (passo 7); se persistir, **pare e leve ao dono** (a alternativa é hospedar o Next.js na Railway, na rede privada — SPEC §11). Sem o preparo do dono, adie este passo para o roteiro da T6; o restante da T3 não depende dele.

- [ ] **Step 12: Commit (controlador)**

```powershell
git add package.json src/lib/auth/createAuth.ts scripts/auth-cli.ts scripts/migrate.ts src/lib/db drizzle drizzle.config.ts src/lib/availability/queries.ts src/lib/availability/index.ts tests/helpers/testDb.ts tests/lib/availability/queries.test.ts
git commit -m "feat: schema Drizzle (login + availability), migration e queries com isolamento por usuário"
```

(Se o `eslint.config.mjs` foi alterado no passo 4, inclua-o e diga o motivo na mensagem.)

---

## Task 4: Login por link mágico, middleware, `requireUser()` e o script do usuário

**Files:**
- Create: `src/lib/auth/emailSchema.ts`, `src/lib/auth/createUser.ts`, `src/lib/auth/requestMagicLink.ts`
- Create: `src/lib/auth/auth.ts`, `src/lib/auth/session.ts`, `src/lib/auth/index.ts`
- Create: `src/lib/email/sendMagicLinkEmail.ts`
- Create: `src/app/api/auth/[...all]/route.ts`, `src/middleware.ts`
- Create: `src/app/login/page.tsx`, `src/app/login/login-form.tsx`, `src/app/login/actions.ts`
- Create: `scripts/create-user.ts`
- Modify: `package.json` (script `create-user`)
- Test: `tests/lib/auth/emailSchema.test.ts`, `tests/lib/auth/createUser.test.ts`, `tests/lib/auth/requestMagicLink.test.ts`, `tests/lib/auth/auth.integration.test.ts`
- Modify (só se o teste de integração ou o build exigir, com o plano B indicado): `src/lib/auth/createAuth.ts`, `next.config.ts`

**Depends-on:** 1, 2 (`safeRedirectPath`), 3 (`createAuth`, `db`, tabelas, `createTestDb`, `seedUser`)

**Interfaces:**
- Consumes: `createAuth`, `Database`, `db`, `pool`, `env`, tabelas `user`/`session`/`verification`, `createTestDb`, `seedUser`, `safeRedirectPath`, `Button`, `Input`.
- Produces: `auth` e `requireUser(): Promise<{ userId: string }>` por `@/lib/auth`; `emailSchema`; `createUser(db, { email, name? })`; `requestMagicLink(deps, { email, callbackURL })` e `MAX_ACTIVE_LINKS`; `sendMagicLinkEmail`; rotas `/login` e `/api/auth/*`; o `middleware`; o script `npm run create-user`.

**Context:**
- **O que a biblioteca faz de fato (V3, lido no código v1.7.28).** `signInMagicLink` **não** lê `disableSignUp` nem procura o usuário: grava a linha em `verification`, chama `sendMagicLink` e responde `{ status: true }` para qualquer e-mail. A recusa só vem na verificação (`/magic-link/verify` → `?error=new_user_signup_disabled`, sem criar usuário nem sessão). Logo, sem guard no app, o app escreveria para qualquer endereço. O guard é `requestMagicLink`: **e-mail de usuário existente** e **no máximo 3 links ativos** (A5). A resposta da tela é a mesma nos dois casos.
- **Limite (V4).** O limite da biblioteca (60 s × 5, só em produção) não vale para `auth.api` e usa memória por instância. O app conta `verification` com `identifier` começando em `magic-link:` e `expires_at` no futuro — o plugin grava `magic-link:<token>`; o teste de integração fixa esse acoplamento (se uma atualização mudar o prefixo, ele quebra). O `POST /api/auth/sign-in/magic-link` fica desabilitado (`disabledPaths`, já em `createAuth`).
- **Verificação.** `consumeVerificationValue` confere `expiresAt` e apaga a linha: link expirado ou reutilizado cai em `INVALID_TOKEN`. A verificação só consulta o token (não amarra ao navegador que pediu o link; o roteiro manual confirma).
- **Usuário sem senha (V5).** O usuário único é inserido direto na tabela `user` com e-mail em minúsculas (a biblioteca procura em minúsculas) e `emailVerified: true`, que evita o caminho "conta não confirmada" do plugin. Não há `account` e não precisa: a verificação só faz `findUserByEmail` e `createSession`.
- **Laço de redirecionamento (A6, V7).** O middleware só olha **se o cookie existe**. Redirecionar `/login` → `/rotina` por existir cookie criaria laço com cookie velho (`requireUser()` manda de volta ao `/login`). Por isso o middleware só manda **sem** cookie para `/login`, e a página `/login` consulta a sessão de verdade.
- **`requestLoginLink` é a única Server Action pública** (exceção documentada nas Global Constraints). Os logs levam só o código do motivo ou o nome do erro: erros do Drizzle trazem os parâmetros da consulta (e-mail, token) na mensagem.

- [ ] **Step 1: `emailSchema` (teste → implementação)**

Crie `tests/lib/auth/emailSchema.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { emailSchema } from '@/lib/auth/emailSchema';

describe('emailSchema', () => {
  it('tira os espaços das pontas e põe em minúsculas', () => {
    expect(emailSchema.parse('  Dono@Exemplo.COM ')).toBe('dono@exemplo.com');
  });

  it('recusa o que não é e-mail, com a mensagem em pt-BR', () => {
    for (const input of ['', 'sem-arroba', 'a@b', null, 42]) {
      const result = emailSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.success ? '' : result.error.issues[0].message).toBe('Informe um e-mail válido.');
    }
  });
});
```

Run: `npx vitest run tests/lib/auth/emailSchema.test.ts` → FAIL (módulo inexistente). Crie `src/lib/auth/emailSchema.ts`:

```ts
import { z } from 'zod';

// COPY PROVISÓRIA — confirmar com o dono (A10).
const INVALID_EMAIL_MESSAGE = 'Informe um e-mail válido.';

/** O e-mail como o app o trata em todo lugar: sem espaços nas pontas e em minúsculas (a biblioteca também guarda assim). */
export const emailSchema = z
  .string({ error: INVALID_EMAIL_MESSAGE })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: INVALID_EMAIL_MESSAGE }));
```

Run de novo: `Tests  2 passed (2)`.

- [ ] **Step 2: `createUser` (teste → implementação) — VERIFICAR NA EXECUÇÃO (V1, V5)**

Crie `tests/lib/auth/createUser.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createUser } from '@/lib/auth/createUser';
import { user } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('createUser', () => {
  it('grava o e-mail normalizado, verificado e com id uuid', async () => {
    const created = await createUser(testDb.db, { email: '  Dono@Exemplo.COM ', name: 'Dono' });

    const [row] = await testDb.db.select().from(user).where(eq(user.id, created.id));
    expect(created.id).toMatch(UUID);
    expect(row.email).toBe('dono@exemplo.com');
    expect(row.name).toBe('Dono');
    expect(row.emailVerified).toBe(true);
  });

  it('sem nome, usa a parte do e-mail antes do @', async () => {
    const created = await createUser(testDb.db, { email: 'maria@exemplo.com' });

    const [row] = await testDb.db.select().from(user).where(eq(user.id, created.id));
    expect(row.name).toBe('maria');
  });

  it('recusa e-mail inválido', async () => {
    await expect(createUser(testDb.db, { email: 'sem-arroba' })).rejects.toThrow('Informe um e-mail válido.');
  });

  it('recusa e-mail repetido, mesmo com caixa diferente', async () => {
    await createUser(testDb.db, { email: 'repetido@exemplo.com' });

    await expect(createUser(testDb.db, { email: 'REPETIDO@exemplo.com' })).rejects.toThrow();
  });
});
```

Run → FAIL (módulo inexistente). Crie `src/lib/auth/createUser.ts`:

```ts
import { user } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';
import { emailSchema } from './emailSchema';

export interface NewUser {
  email: string;
  name?: string;
}

/**
 * Cria o único usuário do app (o cadastro público está desligado). Sem senha: o login é só por link.
 * `emailVerified: true` evita o caminho "conta não confirmada" do plugin de link mágico.
 */
export async function createUser(db: Database, input: NewUser): Promise<{ id: string }> {
  const parsed = emailSchema.safeParse(input.email);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const email = parsed.data;
  const name = input.name?.trim() || email.split('@')[0];
  const [created] = await db.insert(user).values({ name, email, emailVerified: true }).returning({ id: user.id });
  return created;
}
```

Run de novo: `Tests  4 passed (4)`.

- [ ] **Step 3: `requestMagicLink` (teste → implementação) — VERIFICAR NA EXECUÇÃO (V4)**

Crie `tests/lib/auth/requestMagicLink.test.ts`:

```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createUser } from '@/lib/auth/createUser';
import { MAX_ACTIVE_LINKS, requestMagicLink } from '@/lib/auth/requestMagicLink';
import { verification } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const NOW = new Date('2026-11-27T12:00:00Z');
const OWNER = 'dono@exemplo.com';

interface SignInCall {
  email: string;
  callbackURL: string;
}

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb();
  await createUser(testDb.db, { email: OWNER });
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await testDb.db.delete(verification);
});

/** Insere `count` links no formato que o plugin grava (`magic-link:<token>`), expirando em `expiresAt`. */
async function seedLinks(count: number, expiresAt: Date): Promise<void> {
  for (let index = 0; index < count; index++) {
    await testDb.db
      .insert(verification)
      .values({ identifier: `magic-link:token-${index}`, value: '{}', expiresAt });
  }
}

async function request(email: string): Promise<{ outcome: string; calls: SignInCall[] }> {
  const calls: SignInCall[] = [];
  const outcome = await requestMagicLink(
    {
      db: testDb.db,
      signInMagicLink: async (call) => {
        calls.push(call);
      },
      now: () => NOW,
    },
    { email, callbackURL: '/rotina' },
  );
  return { outcome, calls };
}

const inOneMinute = new Date(NOW.getTime() + 60_000);

describe('requestMagicLink', () => {
  it('e-mail desconhecido: não envia e devolve unknown-email', async () => {
    const { outcome, calls } = await request('estranho@exemplo.com');

    expect(outcome).toBe('unknown-email');
    expect(calls).toEqual([]);
  });

  it('e-mail do usuário: envia uma vez e devolve sent', async () => {
    const { outcome, calls } = await request(OWNER);

    expect(outcome).toBe('sent');
    expect(calls).toEqual([{ email: OWNER, callbackURL: '/rotina' }]);
  });

  it('com um link a menos que o limite ainda envia', async () => {
    await seedLinks(MAX_ACTIVE_LINKS - 1, inOneMinute);

    expect((await request(OWNER)).outcome).toBe('sent');
  });

  it('no limite de links ativos recusa e não envia', async () => {
    await seedLinks(MAX_ACTIVE_LINKS, inOneMinute);

    const { outcome, calls } = await request(OWNER);

    expect(outcome).toBe('throttled');
    expect(calls).toEqual([]);
  });

  it('links expirados não contam para o limite', async () => {
    await seedLinks(MAX_ACTIVE_LINKS, new Date(NOW.getTime() - 1));

    expect((await request(OWNER)).outcome).toBe('sent');
  });
});
```

(Se o `typecheck` acusar coluna obrigatória sem default no `verification` ou no `user` gerados — por exemplo `updatedAt` —, acrescente o campo explícito em `seedLinks`, `createUser` e `seedUser`.)

Run → FAIL (módulo inexistente). Crie `src/lib/auth/requestMagicLink.ts`:

```ts
import { and, count, eq, gt, like } from 'drizzle-orm';
import { user, verification } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';

/** Links de login ativos (não usados e não expirados) permitidos ao mesmo tempo. */
export const MAX_ACTIVE_LINKS = 3;

/** Prefixo que o plugin de link mágico grava em `verification.identifier` (fixado pelo teste de integração). */
const MAGIC_LINK_IDENTIFIER_PREFIX = 'magic-link:';

export type MagicLinkOutcome = 'sent' | 'unknown-email' | 'throttled';

export interface MagicLinkRequestDeps {
  db: Database;
  /** Pede o link à biblioteca (`auth.api.signInMagicLink`), que grava o token e chama o envio do e-mail. */
  signInMagicLink: (request: { email: string; callbackURL: string }) => Promise<void>;
  now?: () => Date;
}

/**
 * Guard do pedido de link. A biblioteca manda o e-mail para qualquer endereço (ver V3); aqui só segue
 * quem é usuário existente e só enquanto houver menos de `MAX_ACTIVE_LINKS` links ativos. O limite é
 * global porque o app é de uma pessoa só; com mais usuários, filtrar por e-mail.
 *
 * `email` já normalizado (`emailSchema`) e `callbackURL` já validado (`safeRedirectPath`).
 */
export async function requestMagicLink(
  deps: MagicLinkRequestDeps,
  input: { email: string; callbackURL: string },
): Promise<MagicLinkOutcome> {
  const known = await deps.db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1);
  if (known.length === 0) return 'unknown-email';

  const now = (deps.now ?? (() => new Date()))();
  const [active] = await deps.db
    .select({ total: count() })
    .from(verification)
    .where(and(like(verification.identifier, `${MAGIC_LINK_IDENTIFIER_PREFIX}%`), gt(verification.expiresAt, now)));
  if (active.total >= MAX_ACTIVE_LINKS) return 'throttled';

  await deps.signInMagicLink({ email: input.email, callbackURL: input.callbackURL });
  return 'sent';
}
```

Run de novo: `Tests  5 passed (5)`.

- [ ] **Step 4: Teste de integração da biblioteca — VERIFICAR NA EXECUÇÃO (V1, V3, V4, V5, V14)**

Este arquivo **fixa o comportamento da biblioteca** que o plano usa (cadastro desligado, e-mail desconhecido, endpoint HTTP desabilitado, token de uso único, ids uuid). Roda a biblioteca de verdade sobre PGlite, com o envio do e-mail trocado por uma função que guarda o que seria enviado. Crie `tests/lib/auth/auth.integration.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { count, eq } from 'drizzle-orm';
import { createAuth } from '@/lib/auth/createAuth';
import { createUser } from '@/lib/auth/createUser';
import { session, user, verification } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const BASE_URL = 'http://localhost:3000';
const OWNER_EMAIL = 'dono@exemplo.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface SentLink {
  email: string;
  url: string;
}

const sentLinks: SentLink[] = [];
let testDb: TestDb;
let auth: ReturnType<typeof createAuth>;
let ownerId: string;

beforeAll(async () => {
  testDb = await createTestDb();
  auth = createAuth({
    db: testDb.db,
    secret: 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres',
    baseURL: BASE_URL,
    sendMagicLink: async (message) => {
      sentLinks.push(message);
    },
  });
  ownerId = (await createUser(testDb.db, { email: OWNER_EMAIL, name: 'Dono' })).id;
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

/** Pede o link pela API de servidor (o mesmo caminho do Server Action) e devolve o que seria enviado. */
async function requestLink(email: string): Promise<SentLink> {
  const before = sentLinks.length;
  await auth.api.signInMagicLink({
    body: { email, callbackURL: '/rotina', errorCallbackURL: '/login' },
    headers: new Headers(),
  });
  expect(sentLinks).toHaveLength(before + 1);
  return sentLinks[before];
}

/** Abre o link como o navegador faria, pelo roteador HTTP da biblioteca. */
function openLink(url: string): Promise<Response> {
  return auth.handler(new Request(url));
}

function redirectTarget(response: Response): URL {
  return new URL(response.headers.get('location') ?? '', BASE_URL);
}

async function countUsers(): Promise<number> {
  const [row] = await testDb.db.select({ total: count() }).from(user);
  return row.total;
}

async function countSessions(): Promise<number> {
  const [row] = await testDb.db.select({ total: count() }).from(session);
  return row.total;
}

describe('login por link mágico (Better Auth + Drizzle + PGlite)', () => {
  it('pedido para o usuário existente envia um link de verificação com token', async () => {
    const link = await requestLink(OWNER_EMAIL);

    const url = new URL(link.url);
    expect(link.email).toBe(OWNER_EMAIL);
    expect(url.pathname).toBe('/api/auth/magic-link/verify');
    expect(url.searchParams.get('token')).toBeTruthy();
    // `requestMagicLink` conta os links ativos por este prefixo em `verification.identifier`.
    const rows = await testDb.db.select({ identifier: verification.identifier }).from(verification);
    expect(rows.some((row) => row.identifier.startsWith('magic-link:'))).toBe(true);
  });

  it('abrir o link cria a sessão (cookie) e redireciona para o callbackURL', async () => {
    const link = await requestLink(OWNER_EMAIL);

    const response = await openLink(link.url);

    expect(response.status).toBe(302);
    expect(redirectTarget(response).pathname).toBe('/rotina');
    expect(response.headers.get('set-cookie')).toContain('better-auth.session_token=');
  });

  it('o token é de uso único: a segunda abertura cai em /login?error=INVALID_TOKEN', async () => {
    const link = await requestLink(OWNER_EMAIL);
    await openLink(link.url);

    const second = await openLink(link.url);

    const target = redirectTarget(second);
    expect(target.pathname).toBe('/login');
    expect(target.searchParams.get('error')).toBe('INVALID_TOKEN');
  });

  it('e-mail desconhecido: a biblioteca envia o link mesmo assim, mas a verificação recusa', async () => {
    const usersBefore = await countUsers();
    const sessionsBefore = await countSessions();
    const link = await requestLink('estranho@exemplo.com');

    const response = await openLink(link.url);

    const target = redirectTarget(response);
    expect(target.pathname).toBe('/login');
    expect(target.searchParams.get('error')).toBe('new_user_signup_disabled');
    expect(response.headers.get('set-cookie') ?? '').not.toContain('session_token');
    expect(await countUsers()).toBe(usersBefore);
    expect(await countSessions()).toBe(sessionsBefore);
  });

  it('o POST HTTP /api/auth/sign-in/magic-link está desabilitado (404) e nada é enviado', async () => {
    const sentBefore = sentLinks.length;

    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/sign-in/magic-link`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL },
        body: JSON.stringify({ email: OWNER_EMAIL, callbackURL: '/rotina' }),
      }),
    );

    expect(response.status).toBe(404);
    expect(sentLinks).toHaveLength(sentBefore);
  });

  it('cadastro público desligado: POST /api/auth/sign-up/email não cria usuário', async () => {
    const usersBefore = await countUsers();

    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL },
        body: JSON.stringify({ email: 'invasor@exemplo.com', password: 'senha-com-mais-de-oito', name: 'Invasor' }),
      }),
    );

    expect(response.ok).toBe(false);
    expect(await countUsers()).toBe(usersBefore);
  });

  it('os ids são uuid e a sessão aponta para o usuário', async () => {
    const link = await requestLink(OWNER_EMAIL);
    await openLink(link.url);

    const rows = await testDb.db
      .select({ id: session.id, userId: session.userId })
      .from(session)
      .where(eq(session.userId, ownerId));

    expect(ownerId).toMatch(UUID);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].id).toMatch(UUID);
    expect(rows[0].userId).toBe(ownerId);
  });
});
```

Run: `npx vitest run tests/lib/auth/auth.integration.test.ts`
Expected: `Tests  7 passed (7)`. São testes de **caracterização** (o código de `createAuth` já existe): passam na primeira rodada se a leitura do código da biblioteca estiver certa. Se algum falhar:
- **Não enfraqueça a asserção.** Leia o resultado real, confira com o critério da tabela (V1/V3/V4/V5/V14) e aplique o plano B correspondente. Ajustes de detalhe que **não** mudam a semântica (por exemplo o código de status do redirecionamento, ou o `location` vir absoluto) são ajustes de teste legítimos; registre o que mudou no relatório da tarefa.
- **V14:** se o adaptador não achar as tabelas ("The model "user" was not found in the schema object"), passe o schema explicitamente em `createAuth`: `drizzleAdapter(db, { provider: 'pg', schema })` com `import * as schema from '@/lib/db/schema'` (e refaça o `auth:schema` para conferir que a geração não depende disso).
- **V4:** se o teste do 404 falhar (o caminho normalizado difere), use o plano B do passo 6 (embrulhar o `POST` da rota) e troque este teste para exercitar o embrulho.
- Se um teste revelar que a biblioteca passou a recusar e-mail desconhecido **no pedido** (V3), inverta a expectativa desse teste; o guard do app continua valendo.

- [ ] **Step 5: Ligações do servidor (`email`, `auth`, `session`)**

Crie `src/lib/email/sendMagicLinkEmail.ts`. O SDK do Resend **devolve** `{ data, error }` em vez de lançar: a função converte em exceção (sem e-mail nem URL na mensagem). Assunto e corpo são **COPY PROVISÓRIA** (A10).

```ts
import { Resend } from 'resend';
import { env } from '@/lib/env';

const resend = new Resend(env.RESEND_API_KEY);

// COPY PROVISÓRIA — confirmar com o dono (A10).
const SUBJECT = 'Seu link de acesso ao Cadence';

function bodyText(url: string): string {
  return [
    'Use o link abaixo para entrar no Cadence. Ele vale por 5 minutos e só pode ser usado uma vez.',
    '',
    url,
    '',
    'Se você não pediu este link, ignore este e-mail.',
  ].join('\n');
}

/** Envia o e-mail do link de login. Lança se o provedor recusar. */
export async function sendMagicLinkEmail({ email, url }: { email: string; url: string }): Promise<void> {
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: SUBJECT,
    text: bodyText(url),
  });
  if (error) throw new Error(`Falha ao enviar o e-mail de login (${error.name}).`);
}
```

Crie `src/lib/auth/auth.ts`:

```ts
import { db } from '@/lib/db';
import { sendMagicLinkEmail } from '@/lib/email/sendMagicLinkEmail';
import { env } from '@/lib/env';
import { createAuth } from './createAuth';

export const auth = createAuth({
  db,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  sendMagicLink: sendMagicLinkEmail,
});
```

Crie `src/lib/auth/session.ts`. `requireUser()` é a **única origem do `userId`** que as queries recebem; `redirect` lança e nunca retorna, então depois do `if` a sessão existe:

```ts
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';

/** Lê a sessão no servidor e devolve o `userId`, ou manda para `/login`. Toda Server Action e toda página protegida chama isto primeiro. */
export async function requireUser(): Promise<{ userId: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  return { userId: session.user.id };
}
```

Crie `src/lib/auth/index.ts` (só o que o app usa; os módulos puros e a fábrica são importados por caminho direto):

```ts
export { auth } from './auth';
export { requireUser } from './session';
```

- [ ] **Step 6: Rota da biblioteca — VERIFICAR NA EXECUÇÃO (V4)**

Crie `src/app/api/auth/[...all]/route.ts` (pela ferramenta de escrita; no PowerShell os colchetes pedem `-LiteralPath`):

```ts
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

export const { GET, POST } = toNextJsHandler(auth);
```

**Plano B (só se o teste do 404 do passo 4 mostrar que `disabledPaths` não fecha o POST):** troque por um embrulho que fecha o caminho na rota e mantenha o teste do passo 4 apontando para ele.

```ts
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

const handler = toNextJsHandler(auth);

export const { GET } = handler;

/** O pedido de link só pode vir do Server Action (`requestMagicLink`); o POST HTTP direto contornaria o guard. */
export async function POST(request: Request): Promise<Response> {
  if (new URL(request.url).pathname.endsWith('/sign-in/magic-link')) {
    return new Response('Not Found', { status: 404 });
  }
  return handler.POST(request);
}
```

- [ ] **Step 7: Middleware — VERIFICAR NA EXECUÇÃO (V7, no passo 10)**

Crie `src/middleware.ts`. Só redirecionamento otimista: **não valida a sessão** (a doc da biblioteca avisa que checar o cookie não valida nada); quem protege é `requireUser()`. Não importa `env` nem o banco (roda no Edge).

```ts
import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Redirecionamento OTIMISTA: só olha se o cookie de sessão existe, não se ele vale.
 * Não redireciona `/login` para `/rotina` por existir cookie: com cookie velho isso faria laço com
 * `requireUser()` — a página `/login` é que consulta a sessão de verdade.
 */
export function middleware(request: NextRequest): NextResponse {
  if (getSessionCookie(request)) return NextResponse.next();

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Tudo, menos o login, as rotas da biblioteca e os arquivos estáticos.
  matcher: ['/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)'],
};
```

- [ ] **Step 8: Tela de login**

Crie `src/app/login/actions.ts`. A resposta é **sempre** "enviamos um link" (para e-mail inválido, a mensagem de formato; nada revela se o e-mail existe). O que o guard decidiu vai só para o log, sem o e-mail:

```ts
'use server';

import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { emailSchema } from '@/lib/auth/emailSchema';
import { requestMagicLink } from '@/lib/auth/requestMagicLink';
import { safeRedirectPath } from '@/lib/auth/safeRedirectPath';
import { db } from '@/lib/db';
import { env } from '@/lib/env';

export type LoginState =
  | { status: 'idle' }
  | { status: 'invalid'; message: string }
  | { status: 'sent' };

const LOGIN_PATH = '/login';

/**
 * Única Server Action pública (não dá para exigir usuário antes do login): o guard é `requestMagicLink`
 * (e-mail de usuário existente + limite de links ativos). A tela diz a mesma coisa exista o e-mail ou não.
 * Logs só com o motivo ou o nome do erro: mensagens do Drizzle trazem os parâmetros (e-mail, token).
 */
export async function requestLoginLink(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) return { status: 'invalid', message: parsed.error.issues[0].message };

  const nextValue = formData.get('next');
  const callbackURL = safeRedirectPath(typeof nextValue === 'string' ? nextValue : null, env.BETTER_AUTH_URL);
  const requestHeaders = await headers();

  try {
    const outcome = await requestMagicLink(
      {
        db,
        signInMagicLink: async ({ email, callbackURL: destination }) => {
          await auth.api.signInMagicLink({
            body: { email, callbackURL: destination, errorCallbackURL: LOGIN_PATH },
            headers: requestHeaders,
          });
        },
      },
      { email: parsed.data, callbackURL },
    );
    if (outcome !== 'sent') console.warn(`[login] pedido de link não enviado: ${outcome}`);
  } catch (error) {
    console.error('[login] falha ao pedir o link:', error instanceof Error ? error.name : 'erro desconhecido');
  }
  return { status: 'sent' };
}
```

Crie `src/app/login/login-form.tsx` (as frases do SPEC estão em `SENT_MESSAGE` e `LINK_ERROR_MESSAGE`; o resto é **COPY PROVISÓRIA**, A10; classes de partida, layout do login não está na maquete):

```tsx
'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { requestLoginLink } from './actions';
import type { LoginState } from './actions';

// COPY PROVISÓRIA — confirmar com o dono (A10).
const EMAIL_LABEL = 'E-mail';
const SUBMIT_LABEL = 'Enviar link';
// Frases do SPEC-ROT §8 (qualquer valor de `?error` mostra LINK_ERROR_MESSAGE).
const SENT_MESSAGE = 'Se esse e-mail estiver cadastrado, enviamos um link';
const LINK_ERROR_MESSAGE = 'Link inválido ou expirado';

const INITIAL_STATE: LoginState = { status: 'idle' };

export function LoginForm({ next, hasLinkError }: { next: string; hasLinkError: boolean }) {
  const [state, formAction, isPending] = useActionState(requestLoginLink, INITIAL_STATE);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {hasLinkError && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {LINK_ERROR_MESSAGE}
        </p>
      )}
      <label htmlFor="email" className="text-sm text-muted-foreground">
        {EMAIL_LABEL}
      </label>
      <Input id="email" name="email" type="email" autoComplete="email" required className="h-12 text-base" />
      <input type="hidden" name="next" value={next} />
      <Button type="submit" disabled={isPending} className="h-14 rounded-[14px] text-[17px] font-bold">
        {SUBMIT_LABEL}
      </Button>
      {state.status === 'invalid' && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      {state.status === 'sent' && (
        <p role="status" className="text-sm text-muted-foreground">
          {SENT_MESSAGE}
        </p>
      )}
    </form>
  );
}
```

Crie `src/app/login/page.tsx`. Em Next 15, `searchParams` é uma Promise. A página **consulta a sessão de verdade** e redireciona quem já está logado (o middleware não faz isso, A6):

```tsx
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { safeRedirectPath } from '@/lib/auth/safeRedirectPath';
import { env } from '@/lib/env';
import { LoginForm } from './login-form';

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, next } = await searchParams;
  const nextPath = typeof next === 'string' ? next : null;

  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect(safeRedirectPath(nextPath, env.BETTER_AUTH_URL));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4">
      {/* COPY PROVISÓRIA — confirmar com o dono (A10). */}
      <h1 className="text-[28px] font-bold">Entrar</h1>
      <LoginForm next={nextPath ?? ''} hasLinkError={error !== undefined} />
    </main>
  );
}
```

- [ ] **Step 9: Script que cria o usuário único**

Em `package.json`, acrescente a `scripts`: `"create-user": "tsx --env-file=.env.local scripts/create-user.ts"`. Crie `scripts/create-user.ts` (saída em pt-BR):

```ts
// Cria o único usuário do Cadence (o cadastro público está desligado).
// Uso: npm run create-user -- seu@email.com "Seu nome"
import { createUser } from '@/lib/auth/createUser';
import { db, pool } from '@/lib/db/client';

async function main(): Promise<void> {
  const [email, name] = process.argv.slice(2);
  if (!email) throw new Error('Informe o e-mail: npm run create-user -- seu@email.com "Seu nome"');

  const created = await createUser(db, { email, name });
  console.log(`Usuário criado (id ${created.id}). Agora é só pedir o link em /login.`);
}

main()
  .catch((error: unknown) => {
    console.error('Não foi possível criar o usuário:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
```

- [ ] **Step 10: Gates, build e o redirecionamento sem cookie — VERIFICAR NA EXECUÇÃO (V7, V16)**

```powershell
npm run test
npm run lint
npm run typecheck
```

Expected: `Test Files  17 passed (17)`, `Tests  170 passed (170)` (152 + 18: emailSchema 2, createUser 4, requestMagicLink 5, integração 7); lint e typecheck com exit 0.

O build precisa das cinco variáveis (o `env.ts` valida o formato ao importar); para **só compilar**, valores de mentira bastam, sem arquivo e sem segredo real:

```powershell
$env:DATABASE_URL = 'postgresql://usuario:senha@localhost:5432/banco'
$env:BETTER_AUTH_SECRET = 'segredo-so-para-o-build-com-mais-de-32-caracteres'
$env:BETTER_AUTH_URL = 'http://localhost:3000'
$env:RESEND_API_KEY = 're_chave_so_para_o_build'
$env:EMAIL_FROM = 'Cadence <onboarding@resend.dev>'
npm run build
```

Expected: "Compiled successfully"; a tabela de rotas lista `/login`, `/api/auth/[...all]` e o `Middleware`, **sem** erro de módulo Node no bundle Edge (**V7**) nem de `pg-native` (**V16**). **Planos B:** erro de Edge no middleware → troque `getSessionCookie(request)` por `request.cookies.has('better-auth.session_token') || request.cookies.has('__Secure-better-auth.session_token')`; erro de `pg` no build → `serverExternalPackages: ['pg']` em `next.config.ts`.

Com as mesmas variáveis na sessão, suba o servidor (em segundo plano) e confira o middleware **sem cookie** (não precisa de banco):

```powershell
npm run dev
# em outro terminal:
curl.exe -s -o NUL -D - http://localhost:3000/rotina
```

Expected: `HTTP/1.1 307` com `location: /login?next=%2Frotina` (a página `/rotina` só existe na T5; o middleware roda antes do roteamento). Pare o servidor. `git diff --stat package-lock.json` — se o `npm run dev` mexeu nele só por ruído (SWC), `git restore package-lock.json`.

- [ ] **Step 11: Login de verdade e matriz do cookie velho (precisa do preparo do dono) — VERIFICAR NA EXECUÇÃO (V5, V7, V15)**

```powershell
npm run db:migrate
npm run create-user -- seu@email.com "Seu nome"
npm run dev
```

Roteiro (o `.env.local` real, com `DATABASE_URL`, o segredo e a chave do Resend):

1. Abra `http://localhost:3000/login`, informe o e-mail e envie. A tela mostra "Se esse e-mail estiver cadastrado, enviamos um link". **V15:** o e-mail chega à caixa de entrada; se o Resend recusar (a API devolve erro de validação para `onboarding@resend.dev` com destinatário que não é o dono da conta), o log do servidor mostra `[login] falha ao pedir o link: Error` — verifique um domínio no Resend e use um remetente dele.
2. Clique no link: o navegador vai para `/rotina` (**404 por enquanto**, a página é da T5) **com o cookie de sessão**. Abra `http://localhost:3000/api/auth/get-session`: o JSON traz o seu e-mail. **V5** cumprido.
3. Repita o pedido com um e-mail que não existe: a tela mostra a **mesma** frase e **nenhum** e-mail chega; o log mostra `pedido de link não enviado: unknown-email`. Peça o link do seu e-mail quatro vezes seguidas, sem abrir nenhum: o quarto não chega e o log mostra `throttled`.
4. Matriz do cookie velho (sem laço):

```powershell
curl.exe -s -o NUL -D - http://localhost:3000/rotina
curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/login
```

Expected: o primeiro → `307` para `/login?next=%2Frotina`; o segundo → `200` (o cookie inválido **não** causa laço: o middleware não age em `/login`, que mostra o formulário). A parte com `/rotina` + cookie inválido → `307` para `/login` é repetida na T5.

Sem o preparo do dono, adie este passo para a T6; o restante da T4 não depende dele.

- [ ] **Step 12: Commit (controlador)**

```powershell
git add package.json src/lib/auth src/lib/email src/app/api src/middleware.ts src/app/login scripts/create-user.ts tests/lib/auth
git commit -m "feat: login por link mágico (Better Auth), middleware, requireUser e script do usuário"
```

(`src/lib/auth` já inclui `safeRedirectPath.ts` da T2 e `createAuth.ts` da T3, ambos já commitados: o `git add` do diretório não os altera. Se `createAuth.ts` ou `next.config.ts` mudaram por plano B, o commit os leva e a mensagem deve dizer por quê.)

---

## Task 5: Tela Rotina

**Files:**
- Create: `src/app/rotina/actions.ts`, `src/app/rotina/page.tsx`, `src/app/rotina/routine-form.tsx`
- Modify: `src/app/page.tsx`

**Depends-on:** 1 (shadcn, tokens, fontes), 2 (grade, formato, schema), 3 (`getAvailability`, `saveAvailability`, `db`), 4 (`requireUser`, login)

**Interfaces:**
- Consumes: `requireUser`, `db`, `getAvailability`, `saveAvailability`, `availabilitySchema` (barrels de servidor); `grid`, `format`, `constants` (por caminho direto, A14); `Button`, `cn`.
- Produces: a rota `/rotina`; a raiz `/` passa a redirecionar para ela.

**Context:**
- **Sem testes de componente** (SPEC §9, rubrica): a lógica que pode quebrar (passo, limites, fim de semana, conversão, "sujo", "primeiro acesso") já está testada em `grid.ts` (T2); o componente só liga cliques a essas funções. O que fica para a verificação manual é visual e de acessibilidade.
- **Copy e layout: ver maquete** (a maquete foi lida na íntegra ao planejar; este plano traduziu o CSS dela para classes do Tailwind como **ponto de partida**, o implementador compara lado a lado em três larguras e ajusta). Frases usadas literalmente: título "Rotina"; subtítulo "Quantas horas livres você tem em cada período?"; nota "★ marca o período de pico. A marca fica guardada, mas só passa a valer na v2."; dias Segunda…Domingo; períodos Manhã, Tarde, Noite; valores "—", "30 min", "1h", "1h30"; botão "Salvar rotina" (desabilitado se nada mudou; depois de salvar vira "Rotina salva"); toast "Rotina salva" (2,5 s, `role="status"`); primeiro acesso "Ainda não há nada salvo. Ajuste os períodos e toque em Salvar rotina."; erro (`role="alert"`) "Não foi possível salvar agora. Confira sua conexão e tente de novo. O que você ajustou continua na tela."; aria-labels "Diminuir 30 minutos (manhã de segunda)", "Aumentar 30 minutos (…)", "Marcar manhã de segunda como pico".
- **Comportamento da maquete:** qualquer toque na grade limpa o erro e o toast; salvar com erro mantém tudo na tela e o botão continua habilitado; "−" desabilita em zero; "+" desabilita no teto do período (12 h) ou do dia (24 h); o grupo de cada linha tem `role="group"` e `aria-label="Manhã de segunda"`; a estrela é um botão com `aria-pressed`; alvos de toque de 44 px (40 px até 380 px de largura, 36 px a partir de 1100 px); animações de no máximo 300 ms e sem bounce (`prefers-reduced-motion` desliga).
- **Desvio deliberado da maquete:** o toast mantém o contêiner `role="status"` sempre no DOM e **só renderiza o texto enquanto visível** (a maquete o esconde por opacidade, e uma região viva não anuncia texto que já estava no DOM).
- **Ordem dos dias:** a tela vai de segunda a domingo e cada posição vira `weekday = (índice + 1) % 7` (domingo = 0) por `weekdayAtPosition`.

- [ ] **Step 1: Server Action `saveRoutine`**

Crie `src/app/rotina/actions.ts`. Server Actions são endpoints POST públicos: `requireUser()` vem **antes de tudo**, o `userId` nunca vem do formulário e o corpo é validado aqui, no servidor. O detalhe do erro do banco vai só para o log (parâmetros sem segredo: id e horas).

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { availabilitySchema, saveAvailability } from '@/lib/availability';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';

export type SaveRoutineResult = { ok: true } | { ok: false; message: string };

// Copy da maquete aprovada.
const SAVE_ERROR_MESSAGE =
  'Não foi possível salvar agora. Confira sua conexão e tente de novo. O que você ajustou continua na tela.';

/** `slots` chega do navegador: é `unknown` de propósito e só vira `AvailabilitySlot[]` depois do schema. */
export async function saveRoutine(slots: unknown): Promise<SaveRoutineResult> {
  const { userId } = await requireUser();

  const parsed = availabilitySchema.safeParse(slots);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  try {
    await saveAvailability(db, userId, parsed.data);
  } catch (error) {
    console.error('[rotina] falha ao gravar a disponibilidade', error);
    return { ok: false, message: SAVE_ERROR_MESSAGE };
  }

  revalidatePath('/rotina');
  return { ok: true };
}
```

- [ ] **Step 2: Página (Server Component)**

Crie `src/app/rotina/page.tsx`:

```tsx
import { getAvailability } from '@/lib/availability';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { RoutineForm } from './routine-form';

export default async function RotinaPage() {
  const { userId } = await requireUser();
  const slots = await getAvailability(db, userId);
  return <RoutineForm initialSlots={slots} />;
}
```

- [ ] **Step 3: A grade (Client Component)**

Crie `src/app/rotina/routine-form.tsx`. Importa as funções puras **por caminho direto** (A14). `hasSaved` começa verdadeiro se a rotina carregada não está toda zerada (A9) e vira verdadeiro ao primeiro salvamento; `saved` é a base de comparação do "sujo". As classes são o ponto de partida traduzido da maquete.

```tsx
'use client';

import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { PERIODS, STEP_MINUTES } from '@/lib/availability/constants';
import { formatDuration } from '@/lib/availability/format';
import {
  canStepDown,
  canStepUp,
  cellsToSlots,
  findCell,
  isDirty,
  isRoutineEmpty,
  slotsToCells,
  stepCell,
  togglePeak,
  weekdayAtPosition,
} from '@/lib/availability/grid';
import type { RoutineCells } from '@/lib/availability/grid';
import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { cn } from '@/lib/utils';
import { saveRoutine } from './actions';

// Copy da maquete aprovada (https://claude.ai/artifact/MD2xshaMnzPknenb9SSxmh).
const DAY_NAMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
const PERIOD_NAMES: Record<Period, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
const TOAST_DURATION_MS = 2500;

const STEP_BUTTON_CLASS =
  'size-11 rounded-xl bg-transparent text-[22px] leading-none hover:border-primary hover:bg-transparent disabled:opacity-35 motion-reduce:transition-none max-[380px]:size-10 min-[1100px]:size-9 min-[1100px]:text-lg';
const PEAK_BUTTON_CLASS =
  'size-11 rounded-xl border-0 bg-transparent text-[22px] leading-none text-muted-foreground opacity-60 hover:bg-transparent motion-reduce:transition-none max-[380px]:size-10 min-[1100px]:col-start-2 min-[1100px]:row-start-1 min-[1100px]:size-9 min-[1100px]:text-lg';

interface PeriodRowProps {
  dayName: string;
  period: Period;
  minutes: number;
  isPeak: boolean;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
  onTogglePeak: () => void;
}

function PeriodRow({
  dayName,
  period,
  minutes,
  isPeak,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
  onTogglePeak,
}: PeriodRowProps) {
  const periodName = PERIOD_NAMES[period];
  const where = `${periodName.toLowerCase()} de ${dayName.toLowerCase()}`;

  return (
    <div
      role="group"
      aria-label={`${periodName} de ${dayName.toLowerCase()}`}
      className="grid min-h-14 grid-cols-[64px_1fr_44px] items-center gap-2 border-t border-border max-[380px]:grid-cols-[56px_1fr_40px] max-[380px]:gap-1.5 min-[1100px]:min-h-0 min-[1100px]:grid-cols-[1fr_auto] min-[1100px]:gap-y-0.5 min-[1100px]:pb-2.5 min-[1100px]:pt-1.5"
    >
      <span className="text-sm text-muted-foreground">{periodName}</span>
      <div className="flex items-center justify-center gap-2.5 max-[380px]:gap-1.5 min-[1100px]:col-span-2 min-[1100px]:row-start-2 min-[1100px]:gap-1.5">
        <Button
          type="button"
          variant="outline"
          disabled={!canDecrease}
          onClick={onDecrease}
          aria-label={`Diminuir ${STEP_MINUTES} minutos (${where})`}
          className={STEP_BUTTON_CLASS}
        >
          −
        </Button>
        <span
          className={cn(
            'min-w-16 text-center font-mono text-base tabular-nums max-[380px]:min-w-12 min-[1100px]:min-w-12 min-[1100px]:text-[15px]',
            minutes === 0 && 'text-muted-foreground',
          )}
        >
          {formatDuration(minutes)}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={!canIncrease}
          onClick={onIncrease}
          aria-label={`Aumentar ${STEP_MINUTES} minutos (${where})`}
          className={STEP_BUTTON_CLASS}
        >
          +
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        aria-pressed={isPeak}
        aria-label={`Marcar ${where} como pico`}
        onClick={onTogglePeak}
        className={cn(PEAK_BUTTON_CLASS, isPeak && 'bg-warning/15 text-warning opacity-100 hover:bg-warning/15')}
      >
        ★
      </Button>
    </div>
  );
}

export function RoutineForm({ initialSlots }: { initialSlots: AvailabilitySlot[] }) {
  const [cells, setCells] = useState<RoutineCells>(() => slotsToCells(initialSlots));
  const [saved, setSaved] = useState<RoutineCells>(cells);
  const [hasSaved, setHasSaved] = useState(() => !isRoutineEmpty(cells));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    if (!toastVisible) return;
    const timer = setTimeout(() => setToastVisible(false), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toastVisible]);

  const dirty = isDirty(cells, saved);

  /** Qualquer toque na grade limpa o erro e o toast (como na maquete). */
  function edit(update: (current: RoutineCells) => RoutineCells) {
    setCells(update);
    setErrorMessage(null);
    setToastVisible(false);
  }

  function handleSave() {
    const snapshot = cells;
    setErrorMessage(null);
    startSaving(async () => {
      const result = await saveRoutine(cellsToSlots(snapshot));
      if (result.ok) {
        setSaved(snapshot);
        setHasSaved(true);
        setToastVisible(true);
      } else {
        setErrorMessage(result.message);
      }
    });
  }

  return (
    <>
      <main className="mx-auto w-full max-w-[480px] px-4 pb-[200px] pt-5 sm:max-w-[760px] min-[1100px]:max-w-[1280px]">
        <h1 className="mb-1 text-[28px] font-bold text-balance">Rotina</h1>
        <p className="mb-1.5 text-muted-foreground">Quantas horas livres você tem em cada período?</p>
        {!hasSaved && (
          <p className="mb-1.5">Ainda não há nada salvo. Ajuste os períodos e toque em Salvar rotina.</p>
        )}
        <p className="mb-[18px] text-[13px] text-muted-foreground">
          <span aria-hidden="true" className="text-warning">
            ★
          </span>{' '}
          marca o período de pico. A marca fica guardada, mas só passa a valer na v2.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 min-[1100px]:grid-cols-7 min-[1100px]:gap-2.5">
          {DAY_NAMES.map((dayName, position) => {
            const weekday = weekdayAtPosition(position);
            return (
              <section
                key={dayName}
                className="rounded-[14px] border border-border bg-card px-3.5 pb-1 pt-3 min-[1100px]:px-2.5 min-[1100px]:pt-2.5"
              >
                <h2 className="mb-1 text-[15px] font-bold">{dayName}</h2>
                {PERIODS.map((period) => {
                  const cell = findCell(cells, weekday, period);
                  return (
                    <PeriodRow
                      key={period}
                      dayName={dayName}
                      period={period}
                      minutes={cell.minutes}
                      isPeak={cell.isPeak}
                      canDecrease={canStepDown(cells, weekday, period)}
                      canIncrease={canStepUp(cells, weekday, period)}
                      onDecrease={() => edit((current) => stepCell(current, weekday, period, 'down'))}
                      onIncrease={() => edit((current) => stepCell(current, weekday, period, 'up'))}
                      onTogglePeak={() => edit((current) => togglePeak(current, weekday, period))}
                    />
                  );
                })}
              </section>
            );
          })}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-[linear-gradient(to_top,var(--background)_65%,rgb(12_13_18/0))] px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-6">
        {errorMessage !== null && (
          <div
            role="alert"
            className="w-full max-w-[480px] rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-red-300"
          >
            {errorMessage}
          </div>
        )}
        <div role="status" aria-live="polite" className="min-h-[34px]">
          {toastVisible && (
            <span className="inline-block rounded-full border border-success/35 bg-success/15 px-3.5 py-1.5 text-sm text-success">
              Rotina salva
            </span>
          )}
        </div>
        <Button
          type="button"
          onClick={handleSave}
          disabled={!dirty || isSaving}
          className="h-14 w-full max-w-[480px] rounded-[14px] text-[17px] font-bold disabled:bg-card disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-[inset_0_0_0_1px_var(--border)]"
        >
          {!dirty && hasSaved ? 'Rotina salva' : 'Salvar rotina'}
        </Button>
      </div>
    </>
  );
}
```

- [ ] **Step 4: Raiz leva à Rotina**

Substitua `src/app/page.tsx` (até a tela Hoje existir):

```tsx
import { redirect } from 'next/navigation';

/** Até a tela Hoje existir, a raiz leva à Rotina. */
export default function Home() {
  redirect('/rotina');
}
```

- [ ] **Step 5: Gates e build**

```powershell
npm run test
npm run lint
npm run typecheck
```

Com as variáveis de mentira da T4 (passo 10) na sessão:

```powershell
npm run build
```

Expected: testes inalterados (`Test Files  17 passed (17)`, `Tests  170 passed (170)`: esta tarefa não adiciona teste); lint e typecheck com exit 0; "Compiled successfully", com `/rotina`, `/login` e `/api/auth/[...all]` dinâmicas (`ƒ`) e `/` presente.

- [ ] **Step 6: Verificação manual da tela (precisa do preparo do dono) — VERIFICAR NA EXECUÇÃO (V7, item 8)**

`npm run dev`, entre pelo link do e-mail e confira, comparando com a maquete lado a lado:

1. **Primeiro acesso:** tudo em "—", a frase "Ainda não há nada salvo…" visível, "Salvar rotina" desabilitado.
2. **Grade:** em "Segunda / Manhã" toque "+" três vezes: "30 min", "1h", "1h30"; "Salvar rotina" habilita; toque "Salvar rotina": o toast "Rotina salva" aparece por ~2,5 s (a frase de primeiro acesso some), o botão vira "Rotina salva" desabilitado; qualquer toque na grade volta o botão a "Salvar rotina".
3. **Limites:** "+" desabilita em 12h no período; com manhã e tarde em 12h, o "+" da noite desabilita (24 h/dia); "−" desabilita em "—".
4. **Pico:** a estrela alterna (`aria-pressed`) e fica guardada ao salvar e recarregar.
5. **Domingo por último:** marque 1h em "Domingo / Manhã", salve e recarregue: continua em Domingo (o `weekday` 0 não virou segunda).
6. **Erro:** no DevTools, deixe a rede *Offline* e salve: aparece o alerta com a frase da maquete, o que foi ajustado continua na tela e o botão segue habilitado; volte a rede e salve de novo.
7. **Layout e acessibilidade:** 1 coluna até 639 px, 2 a partir de 640 px, 7 a partir de 1100 px; alvos de 44 px (40 px até 380 px, 36 px a partir de 1100 px); Tab percorre − / + / estrela com foco visível; os `aria-label` são exatamente "Diminuir 30 minutos (manhã de segunda)", "Aumentar 30 minutos (…)" e "Marcar manhã de segunda como pico"; com `prefers-reduced-motion` não há transição.
8. **Cookie velho em `/rotina` (V7):**

```powershell
curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/rotina
curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/login
```

Expected: o primeiro → `307` para `/login` (quem barra é o `requireUser()`); o segundo → `200`. Depois do dev: `git diff --stat package-lock.json` e `git restore package-lock.json` se for só ruído.

- [ ] **Step 7: Commit (controlador)**

```powershell
git add src/app/rotina src/app/page.tsx
git commit -m "feat: tela Rotina (grade de disponibilidade, salvar por Server Action)"
```

---

## Task 6: Documentar a preparação, rodar o roteiro e medir a latência

**Files:**
- Modify: `README.md`
- Optional (só com aprovação do dono, passo 5): `CLAUDE.md`

**Depends-on:** 1, 2, 3, 4, 5

**Interfaces:**
- Consumes: tudo; o preparo do dono (Railway, e-mail, `.env.local`).
- Produces: a preparação documentada (SPEC §10), os resultados do roteiro manual (SPEC §9) e a latência medida.

**Context:** Os passos 2 e 3 só rodam com o preparo do dono e o app funcionando. "Outro aparelho" em desenvolvimento: o link do e-mail aponta para `BETTER_AUTH_URL` (`http://localhost:3000`), que um celular não alcança. O roteiro valida "mesmos dados em outro aparelho" com **um segundo navegador (ou perfil/janela anônima) na mesma máquina**, que prova que os dados vêm do banco e não do navegador; o teste com um celular de verdade fica para depois do deploy (ou para um `BETTER_AUTH_URL` alcançável pelo celular, o que no Next em desenvolvimento exige `-H 0.0.0.0` e avisos de origem cruzada).

- [ ] **Step 1: Documentar a preparação (README)**

Mantenha a primeira linha do `README.md` e acrescente (pt-BR; nomes de variáveis iguais aos do `.env.local.example`):

```markdown
## Preparação do ambiente (Perfil de rotina)

Node 20.9 ou mais novo (22.12+ para regenerar o schema do login com `npm run auth:schema`).

1. **Banco (Railway).** No projeto do Cadence, crie um serviço PostgreSQL na região **US East (Virginia)**. Em *Settings → Networking*, ligue *Public Access* (cria o TCP Proxy; a Railway cobra o tráfego de saída por ele) e copie `DATABASE_PUBLIC_URL`.
2. **E-mail (Resend).** Crie uma conta em resend.com e uma chave de API. Sem domínio verificado, use `Cadence <onboarding@resend.dev>` como remetente: nesse modo o Resend costuma entregar só ao e-mail da própria conta (confirme no primeiro envio; se recusar, verifique um domínio no Resend).
3. **Segredo do login.** `node -p "require('node:crypto').randomBytes(32).toString('base64')"`
4. **`.env.local`.** `Copy-Item .env.local.example .env.local` e preencha `DATABASE_URL` (a URL do passo 1), `BETTER_AUTH_SECRET` (passo 3), `BETTER_AUTH_URL` (`http://localhost:3000`), `RESEND_API_KEY` e `EMAIL_FROM` (passo 2). O arquivo está no `.gitignore`: nunca o commite.
5. **Migrations.** `npm install` e depois `npm run db:migrate`. A saída termina com "TLS ativo".
6. **Seu usuário.** `npm run create-user -- seu@email.com "Seu nome"` (o cadastro público está desligado; este é o único jeito de criar usuário).
7. **Rodar.** `npm run dev` e abra http://localhost:3000: ele leva ao login e o link chega por e-mail.
8. **Deploy (depois).** As mesmas variáveis na Vercel, com `BETTER_AUTH_URL` igual ao endereço do site.

Comandos: `npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run db:generate` (gera migration a partir de `src/lib/db/schema.ts`), `npm run db:migrate`, `npm run auth:schema` (regenera `src/lib/db/auth-schema.ts`; depois rode `npm run db:generate`: o esperado é "nada a migrar").

## Roteiro manual do Perfil de rotina

- [ ] Entrar pelo link do e-mail (o link só funciona uma vez e vale 5 minutos).
- [ ] Preencher a rotina, salvar e recarregar: os valores persistiram.
- [ ] Abrir um segundo navegador (ou janela anônima), entrar de novo pelo link e ver os mesmos valores.
- [ ] Abrir `/rotina` sem sessão: cai no login.
- [ ] Abrir o link do e-mail em outro navegador que não o que o pediu e anotar se funciona.
- [ ] Medir a latência de carregar e de salvar a Rotina (o banco fica nos EUA).
```

- [ ] **Step 2: Rodar o roteiro e registrar os resultados (precisa do preparo do dono) — VERIFICAR NA EXECUÇÃO (V2, V3, V4, V9, V15 na Railway)**

Siga o roteiro do README com `npm run dev`. Registre, no corpo do PR (e, se o dono pedir, no `docs/STATUS.md`):

| Item | Resultado |
| --- | --- |
| Entrada pelo link (V5, V15: o e-mail chegou? de qual remetente?) | |
| Persistência após recarregar; a tela mostra "1h30" onde se salvou 90 min (V2 na Railway) | |
| Segundo navegador mostra os mesmos valores | |
| `/rotina` sem sessão cai no login | |
| Link aberto em outro navegador (a doc não diz; o código só consulta o token e não amarra ao navegador) | |
| Pedido de link para e-mail inexistente mostra a mesma frase e não envia nada (V3) | |
| Quarto pedido seguido não envia (limite de 3 links ativos, V4) | |
| TLS: `npm run db:migrate` imprime "TLS ativo" (V9) | |

- [ ] **Step 3: Medir a latência**

No DevTools (aba *Network*, cache desativado), com a sessão aberta e a rota `/rotina`:

1. **Carregar:** recarregue 5 vezes e anote, no documento `/rotina`, o *Waiting for server response* (TTFB) e o tempo total.
2. **Salvar:** altere um período e toque em "Salvar rotina" 5 vezes (alternando o valor); anote o tempo total da requisição `POST` (a Server Action).

| Medida | Mediana | Pior |
| --- | --- | --- |
| Carregar `/rotina` (TTFB) | | |
| Carregar `/rotina` (total) | | |
| Salvar (POST) | | |

Sem limiar no SPEC: **sugestão** (não é requisito) — se a mediana de carregar passar de ~1 s, levar o número ao dono para a decisão de hospedar o Next.js na Railway (rede privada, sem tráfego cobrado e sem o salto extra; SPEC §11).

- [ ] **Step 4: Segurança das dependências**

```powershell
npm audit --omit=dev
```

Registre o resultado (a pendência do `docs/STATUS.md` pergunta se as vulnerabilidades são de produção ou só de desenvolvimento). **Não corrija** além do que for causado pelos pacotes novos; reporte o que for alto ou crítico de produção.

- [ ] **Step 5: Atualizar `CLAUDE.md` (opcional, só se o dono aprovar as propostas)**

`CLAUDE.md`, `PRD_Cadence.md` e `docs/STATUS.md` ainda falam em Supabase e em `.md`. Se e **somente se** o dono aprovar as propostas do bloco "Pendente de aprovação", proponha-lhe estas edições no `CLAUDE.md` (não as faça sem o aval): a linha **Stack** (Postgres na Railway com Drizzle, Better Auth, Resend, no lugar de "Supabase (Postgres, auth)"); o **Architecture map** (`src/lib/supabase/` sai; entram `src/lib/db/`, `src/lib/auth/`, `src/lib/availability/`, `src/lib/email/`; a nota "Built so far" passa a incluir a Rotina); a regra de segredos (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY` no lugar das variáveis do Supabase). Uma limpeza do `PRD_Cadence.md` (§4, §8, Supabase) e do `docs/STATUS.md` é outra sessão (já listada no STATUS).

- [ ] **Step 6: Gates finais e commit (controlador)**

```powershell
npm run test
npm run lint
npm run typecheck
git status --short
git diff --stat
```

Expected: `Test Files  17 passed (17)`, `Tests  170 passed (170)`; lint e typecheck com exit 0; `git status` só com `README.md` modificado (e nada em `package-lock.json` por causa do dev).

```powershell
git add README.md
git commit -m "docs: preparação do ambiente e roteiro manual do Perfil de rotina"
```

---

## Wave tagging

Conforme `.claude/rules/08-parallel-subagent-driven-development.md`:

| Task | Files | Depends-on |
| --- | --- | --- |
| 1 | `package.json`, `package-lock.json`, `components.json`, `src/lib/utils.ts`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/envSchema.ts`, `src/lib/env.ts`, `tests/lib/envSchema.test.ts`, `.env.local.example` | none |
| 2 | `src/lib/availability/constants.ts`, `src/lib/availability/mapping.ts`, `src/lib/availability/schema.ts`, `src/lib/availability/format.ts`, `src/lib/availability/grid.ts`, `src/lib/auth/safeRedirectPath.ts`, `tests/lib/availability/mapping.test.ts`, `tests/lib/availability/schema.test.ts`, `tests/lib/availability/format.test.ts`, `tests/lib/availability/grid.test.ts`, `tests/lib/auth/safeRedirectPath.test.ts` | 1 |
| 3 | `src/lib/auth/createAuth.ts`, `scripts/auth-cli.ts`, `scripts/migrate.ts`, `src/lib/db/auth-schema.ts`, `src/lib/db/schema.ts`, `src/lib/db/types.ts`, `src/lib/db/client.ts`, `src/lib/db/index.ts`, `drizzle.config.ts`, `drizzle/**`, `package.json`, `src/lib/availability/queries.ts`, `src/lib/availability/index.ts`, `tests/helpers/testDb.ts`, `tests/lib/availability/queries.test.ts`, (`eslint.config.mjs`) | 1; 2 (Parte B) |
| 4 | `src/lib/auth/emailSchema.ts`, `src/lib/auth/createUser.ts`, `src/lib/auth/requestMagicLink.ts`, `src/lib/auth/auth.ts`, `src/lib/auth/session.ts`, `src/lib/auth/index.ts`, `src/lib/email/sendMagicLinkEmail.ts`, `src/app/api/auth/[...all]/route.ts`, `src/middleware.ts`, `src/app/login/page.tsx`, `src/app/login/login-form.tsx`, `src/app/login/actions.ts`, `scripts/create-user.ts`, `package.json`, `tests/lib/auth/emailSchema.test.ts`, `tests/lib/auth/createUser.test.ts`, `tests/lib/auth/requestMagicLink.test.ts`, `tests/lib/auth/auth.integration.test.ts`, (`src/lib/auth/createAuth.ts`, `next.config.ts`) | 1, 2, 3 |
| 5 | `src/app/rotina/actions.ts`, `src/app/rotina/page.tsx`, `src/app/rotina/routine-form.tsx`, `src/app/page.tsx` | 1, 2, 3, 4 |
| 6 | `README.md` (opcional, com aval do dono: `CLAUDE.md`) | 1, 2, 3, 4, 5 |

**Waves:** `[1]` → `[2]` → `[3]` → `[4]` → `[5]` → `[6]`, todas seriais.

- **2 e 3:** os `Files` são disjuntos (como o SPEC afirma), mas 3 consome `mapping.ts` de 2 em `queries.ts` (Parte B). A regra 08 pede `Depends-on` honesto, então ficam em ondas separadas. Se o controlador quiser ganhar tempo, a Parte A da 3 (passos 1–7: `createAuth`, CLI, schema, migration, helper, `client`, `migrate`) não toca nada da 2 e pode rodar em paralelo com ela; a Parte B (passos 8–9) só começa depois do `DONE` da 2.
- **1, 3 e 4** editam `package.json` (por isso ficam seriais entre si, sem risco de conflito).
- **4** depende de 3 (`createAuth`, tabelas, `createTestDb`) e de 2 (`safeRedirectPath`); **5** depende de 4 (`requireUser`, login) e de 2 e 3 (grade e queries); **6** fecha tudo.

**Roteamento de agentes (tabela do `CLAUDE.md`):** implementadores `general-purpose` nas tarefas 1, 2, 3, 4 e 6 (não há especialista instalado para banco, autenticação ou TypeScript puro); `frontend-developer` na tarefa 5 (se o Agent tool não o listar, como o handoff avisa, `general-purpose`). Revisores: `code-reviewer`; na tarefa 4 peça foco de segurança (autorização, redirecionamento aberto, segredos, vazamento em logs), já que o `security-reviewer` não está instalado. Implementadores não commitam; o controlador roda o commit sugerido de cada tarefa.

---

## Riscos e pontos abertos

Marcados **(decisão do dono)** os que pedem uma decisão antes ou depois da execução.

1. **Link mágico e enumeração (SPEC §11 + achado V3).** A biblioteca não recusa e-mail desconhecido no pedido; o guard do app (T4) fecha o envio indevido, mas a **latência continua diferente** (só o caminho que envia espera o provedor de e-mail). Com um único usuário o risco é aceitável; mitigação opcional: enviar o e-mail depois da resposta (`after()` do Next), a confirmar. Scanners de e-mail podem consumir o link antes de você (raro em e-mail pessoal); se atrapalhar no celular, trocar por código de 6 dígitos (muda só o login e o e-mail).
2. **Limite global de pedidos (A5) (decisão do dono).** Quem souber o seu e-mail pode manter 3 links ativos e impedir novos pedidos por ~5 minutos, repetidamente (negação de login; a sessão dura 7 dias com renovação, então o uso diário não sofre). O limite conta `verification` pelo prefixo `magic-link:` — o teste de integração quebra se uma atualização mudar isso. Com mais de um usuário, filtrar por e-mail. Endurecimento opcional, **não incluído**: `storeToken: 'hashed'` (o token fica com hash no banco; a documentação diz que o prefixo permanece).
3. **TLS sem autenticar o servidor (A8) (decisão do dono).** `ssl: { rejectUnauthorized: false }` criptografa, mas não impede um intermediário ativo no caminho até a Railway; a alternativa é hospedar o Next.js na Railway (rede privada) ou fixar o certificado do Postgres (frágil: a imagem o regenera). A `DATABASE_PUBLIC_URL` é acesso de superusuário: tratar como segredo. **Role de aplicação sem superusuário (avaliada, como o SPEC §11 pede; não incluída neste plano):** uma role `cadence_app` com só SELECT/INSERT/UPDATE/DELETE nas tabelas (a role dona só para as migrations) reduziria o dano de um vazamento da `DATABASE_URL` do app. Custo: uma segunda URL (por exemplo `DATABASE_MIGRATION_URL` para `db:migrate`), `GRANT`s manuais na Railway e `ALTER DEFAULT PRIVILEGES` para as tabelas futuras, mais um passo de preparo do dono. Como o banco hoje só guarda a rotina de uma pessoa, a recomendação é fazê-lo antes do deploy público ou de qualquer segundo usuário **(decisão do dono)**.
4. **Autorização só no app (SPEC §11).** Esquecer o filtro por `userId` numa query vaza dados entre usuários e o banco não segura. Mitigação: `queries.ts` é o único ponto de acesso, o `userId` é obrigatório e o teste de isolamento com dois usuários **precisa ser repetido para cada tabela nova** (Atividades). Opção futura multiusuário: RLS com role restrita e `set_config` por transação.
5. **Comportamento lido, não executado (A1, A2).** Tudo sobre Better Auth/Drizzle/PGlite vem da documentação e do código das tags citadas; os testes de integração (T4) e o spike (T3) fixam o que o plano usa. `better-auth` e o adaptador ficam em 1.7.28 exatos: atualizar = reler o changelog e rodar de novo `auth.integration.test.ts`. O Drizzle 1.0 está em RC e o site de docs já o descreve (layout de migration e `migrate()` diferentes); este plano usa 0.45/0.31. O CLI `auth` exige Node ≥ 22.12.
6. **E-mail é obrigatório (SPEC §11).** Sem o provedor configurado ninguém entra; o remetente de teste do Resend só entrega ao e-mail da própria conta (V15); domínio próprio (SPF/DKIM) melhora a entrega. A sessão persiste, então o uso diário quase não depende de e-mail. **Copy do e-mail provisória** (A10).
7. **Latência e rede (SPEC §11).** Sem região na América do Sul, cada consulta paga a ida e volta até a Virginia; o pool é de 2 conexões; da Vercel, a conexão passa pelo TCP Proxy público (tráfego cobrado) e as funções abrem conexões curtas. A T6 mede. Alternativa fora deste spec: hospedar o Next.js na Railway **(decisão do dono)**.
8. **Um banco só (SPEC §11).** Desenvolvimento e uso real compartilham o mesmo Postgres até o deploy; antes dele, separar um ambiente de produção (a Railway tem ambientes por projeto — confirmar).
9. **"Primeiro acesso" derivado dos slots (A9).** Uma rotina salva toda zerada volta a mostrar "Ainda não há nada salvo…" depois de recarregar; o botão mostra "Rotina salva" só na sessão em que foi salva. Aceito: nada seria agendado com tudo zerado.
10. **Sem logout (A15) (decisão do dono).** O SPEC não o prevê. Cookie velho/sessão revogada está tratado (A6: sem laço de redirecionamento).
11. **Copy provisória (A10) (decisão do dono).** Título "Entrar", rótulo "E-mail", botão "Enviar link", "Informe um e-mail válido.", assunto e corpo do e-mail e o layout do login (a maquete só cobre a Rotina).
12. **Teste em outro aparelho, em desenvolvimento.** O link do e-mail aponta para `BETTER_AUTH_URL`; o celular não alcança `localhost`. O roteiro usa um segundo navegador na mesma máquina; o celular de verdade fica para depois do deploy.
13. **Documentos desatualizados.** `CLAUDE.md`, `PRD_Cadence.md` (§4, §8, Supabase) e `docs/STATUS.md` ainda descrevem Supabase e `.md`; o `.env.local.example` é sobrescrito por inteiro porque a regra de permissão impede lê-lo. O `npm audit` (14 vulnerabilidades no STATUS) é registrado na T1 e na T6, sem correção automática.
14. **Atualizar o Next.** No Next 16 o `middleware.ts` vira `proxy.ts` (a documentação do Better Auth diz que a API é a mesma); revisar ao atualizar. `npm run dev` altera o `package-lock.json` (patch do SWC): não commitar por engano.
15. **Hospedagem atrás de proxy.** Se o deploy ficar atrás de um proxy que reescreva `Host`/`Origin`, as Server Actions podem recusar a origem (config `serverActions.allowedOrigins`); só relevante no deploy.
16. **O limite de links não é atômico e não há teto diário (revisão da T4) (decisão do dono, antes do deploy público).** `requestMagicLink` conta e depois envia: 25 pedidos simultâneos mandaram 25 e-mails no experimento da revisão. Mesmo em série são até ~36 e-mails por hora, o que pode esgotar a cota do plano gratuito do Resend (conferir o limite atual) e deixar o link sem chegar. Opções: reservar a vaga numa transação curta (`pg_advisory_xact_lock` + linha própria em `verification`, com o envio fora da transação, porque o pool tem 2 conexões) e somar um teto diário; ou limitar por IP na borda (Vercel/Upstash); ou aceitar.
17. **Token de sessão no log com o banco fora (revisão da T4; inferido, baixo).** Se a leitura da sessão falhar em `requireUser()` ou na página `/login`, o erro do Drizzle traz a consulta e os parâmetros, entre eles o token da sessão, e o Next o imprime no log do servidor. Mitigação opcional: capturar ali e relançar um erro sem os parâmetros (sem engolir o `redirect` do Next). O token do link mágico já fica com hash (`storeToken: 'hashed'`).

---

## Self-review

Cada requisito dos §2, §7, §8 e §9 do SPEC-ROT mapeado para uma tarefa (T = tarefa, p = passo).

| Requisito (SPEC-ROT) | Onde |
| --- | --- |
| **§2.1** Login por e-mail funciona; nada além de `/login` e `/api/auth/*` abre sem sessão | T4 p5–p8 (`requireUser`, middleware, página e Server Action de login), T5 p1–p2 (`saveRoutine` e página chamam `requireUser`), T6 p2 (roteiro: `/rotina` sem sessão); matriz de `curl` em T4 p11 e T5 p6 |
| **§2.2** Salvar, recarregar e abrir em outro aparelho mostram os mesmos valores | T3 p8–p9 (persistência), T5 (tela), T6 p2 (segundo navegador; celular só depois do deploy, risco 12) |
| **§2.3** `getAvailability` devolve 21 `AvailabilitySlot` que `generateSchedule` aceita | T2 p1 (teste de contrato com `generateSchedule`: quinta vira bloco numa quinta), T3 p8–p9 |
| **§2.4** `test`, `lint`, `typecheck` verdes + roteiro manual | Fim de cada tarefa (p9 na T1, p10 na T2, T3 e T4, p5 na T5, p6 na T6); roteiro em T6 |
| **§7** Tipos reusados de `@/lib/scheduler` | T2 p2 (`mapping.ts`, `constants.ts`, `grid.ts` só importam tipos) |
| **§7** `rowsToSlots` (21 slots, ordem independente do banco, linha ausente = zero) | T2 p1–p2 |
| **§7** `slotsToRows` (sem `user_id`) | T2 p1–p2 |
| **§7** `availabilitySchema` (21 pares únicos, passo de 0,5, 0–12 por período, ≤ 24 por dia, pt-BR) | T2 p3–p4 |
| **§7** `getAvailability(db, userId)` | T3 p8–p9 |
| **§7** `saveAvailability(db, userId, slots)` (um upsert, alvo `(user_id, weekday, period)`) | T3 p8–p9 |
| **§7** `safeRedirectPath` (resolve na origem; barra invertida e controle; `/rotina` por padrão) | T2 p8–p9 (inclui `/.//evil.com`, A3) |
| **§7** `requireUser()` (única origem do `userId`) | T4 p5 |
| **§8** Login: Server Action → `auth.api.signInMagicLink({ body: { email, callbackURL: safeRedirectPath(next), errorCallbackURL: '/login' }, headers })`; sempre a mesma frase; falha de envio só no log | T4 p8 |
| **§8** Token de uso único, validade de 5 min, erro → `/login?error=…` ("Link inválido ou expirado") | T4 p4 (teste de integração), p8 (`hasLinkError`) |
| **§8** Limite de tentativas próprio e decisão sobre o endpoint HTTP | T3 p1 (`disabledPaths`), T4 p3 (`requestMagicLink`), p4 (404), p6 (plano B) |
| **§8** Rotina: página lê no servidor; `saveRoutine` valida, grava, `revalidatePath`, devolve `{ ok }` | T5 p1–p3 |
| **§8** Estados da tela (preenchida, primeiro acesso, salvando, salvo, erro) | T5 p3 (`hasSaved`, `isSaving`, `toastVisible`, `errorMessage`); T5 p6 |
| **§8** Erros: valor inválido em pt-BR; falha de banco/e-mail genérica + log; sessão expirada → `/login` | T2 p3–p4, T5 p1, T4 p5 (`requireUser`) e p8 |
| **§8** Segurança: `requireUser()` única origem; toda query filtra por `userId`; `user_id` nunca do formulário | T3 p9, T5 p1; isolamento em T3 p8 |
| **§8** Middleware só redireciona e não conta como proteção; toda Server Action chama `requireUser()` primeiro | T4 p7; T5 p1 (exceção declarada: `requestLoginLink`, T4 p8) |
| **§8** Nenhuma variável do banco/login no navegador; segredos só no servidor; `.env.local` fora do git | T1 p7–p8 (`env`, sem `NEXT_PUBLIC_`; `.gitignore` já cobre `.env*.local`), T3 p7 |
| **§8** TLS na conexão com o banco | T3 p7 e p11 (A8, V9) |
| **§8** Cadastro público desligado | T3 p1 (`disableSignUp`), T4 p4 (teste: `POST /sign-up/email` não cria usuário) |
| **§9** `mapping` (21 slots, ordem, zeros, pico, linha ausente) | T2 p1 |
| **§9** `schema` (passo, limites por período e por dia, pares duplicados ou faltando) | T2 p3 |
| **§9** `queries` em PGlite com a migration real: grava 21, regravar sem duplicar, B nunca lê nem altera A | T3 p8 (6 testes) |
| **§9** `safeRedirectPath` (`//evil.com`, `/\evil.com`, `/\/evil.com`, `/<TAB>/evil.com`, URL absoluta, vazio, caminho válido com query) | T2 p8 |
| **§9** Sem testes de aparência nem de middleware | Global Constraints; T5 Context |
| **§9** PGlite roda a migration; `--> statement-breakpoint` em migration customizada | T3 p6 (spike, V6) e p8–p9 |
| **§9** Nenhum teste automático usa a Railway | Global Constraints; `createTestDb()` (T3 p6) |
| **§9** Roteiro manual (entrar, preencher, salvar, recarregar, outro aparelho, `/rotina` sem sessão, link em outro navegador, latência) | T6 p1–p3; T4 p11; T5 p6 |
| **§12** Ordem das 6 tarefas | T1 (dependências, shadcn, `env`) → T2 (puro) → T3 (schema, migration, queries) → T4 (login) → T5 (Rotina) → T6 (preparação, roteiro, latência) |
| **§4** Fora do escopo respeitado | "Out of scope": nada de `projects`, `tasks`, `schedule_blocks`, `activities`, margem configurável, PWA, cadastro público |
| **§3/§5** Propostas sem aprovação não assumidas como decididas | "Pendente de aprovação do dono" (o que muda se trocar) e "Δ §5" na File Structure |

**Checagens feitas ao escrever o plano:** a baseline (84 testes, lint e typecheck) foi rodada; os números de testes por tarefa foram somados caso a caso (T1 4; T2 8+15+10+13+12; T3 6; T4 2+4+5+7); os nomes das funções são os mesmos em testes, implementações e componente (`rowsToSlots`, `slotsToRows`, `availabilitySchema`, `formatDuration`, `findCell`, `canStepUp`, `canStepDown`, `stepCell`, `togglePeak`, `isDirty`, `isRoutineEmpty`, `weekdayAtPosition`, `slotsToCells`, `cellsToSlots`, `createAuth`, `createUser`, `requestMagicLink`, `requireUser`, `safeRedirectPath`, `emailSchema`, `parseEnv`, `createTestDb`, `seedUser`, `getAvailability`, `saveAvailability`); toda cópia visível está em pt-BR, e a que o SPEC e a maquete não definem está marcada `COPY PROVISÓRIA`. O resto do que foi "lido e não executado" está nas tabelas de V1–V16.

