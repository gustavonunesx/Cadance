# Perfil de rotina — design

> Passo 3 do §8 do [spec do pipeline](2026-09-16-cadence-pipeline-ia-design.md) (PRD §9, item 1). Critério do spec: "disponibilidade grava e lê".
> Status: **aprovado pelo dono** (comportamento em 2026-11-05, escolhas técnicas em 2026-11-27) e **implementado** na branch `feat/perfil-de-rotina`. Estado vivo: `docs/superpowers/handoffs/2026-11-27-execucao-perfil-de-rotina.md`.
>
> **Atualização 2026-11-23 — Railway no lugar do Supabase (decisão do dono).** Mudaram o login (biblioteca no app, não mais o Supabase Auth), a autorização (no app, sem RLS por `auth.uid()`), o acesso ao banco (Drizzle) e a preparação (seção 10). O comportamento aprovado — login por e-mail com link, só para usuário existente, e a tela Rotina — não mudou. As escolhas técnicas novas (Better Auth, Drizzle, PGlite nos testes, provedor de e-mail) foram **aprovadas pelo dono em 2026-11-27**.

## 1. Resumo em linguagem simples

- Você ganha uma tela de **login** (e-mail + link) e uma tela **Rotina**, onde informa quantas horas livres tem em cada período (manhã, tarde, noite) de cada dia da semana e pode marcar um período como pico.
- Isso fica salvo no Postgres da Railway (nuvem) e é lido de volta no formato que o scheduler já usa. Celular e desktop veem os mesmos dados.
- Fora deste passo: importar `.md`, IA, projetos, tela Hoje.
- O que depende de você: criar o Postgres na Railway, escolher como o e-mail do link é enviado, criar seu usuário e preencher o `.env.local` (seção 10).
- A maquete da tela foi aprovada em 2026-11-05 (artefato privado do claude.ai: https://claude.ai/artifact/MD2xshaMnzPknenb9SSxmh).

## 2. Objetivo e critério de sucesso

Você informa as horas livres por dia da semana × período, com marca de pico; o app grava e devolve `AvailabilitySlot[]` (tipo do scheduler) sem adaptação. Pronto quando:

1. O login por e-mail funciona e nenhuma rota além de `/login` e `/api/auth/*` abre sem sessão.
2. Salvar, recarregar e abrir em outro aparelho mostra os mesmos valores.
3. `getAvailability` devolve 21 `AvailabilitySlot` que `generateSchedule` aceita como `availability`.
4. `npm run test`, `npm run lint` e `npm run typecheck` verdes, mais o roteiro manual da seção 9.

## 3. Decisões (confirmadas com o dono em 2026-11-05, exceto as linhas Autenticação, Ambiente e Acesso a dados, reescritas em 2026-11-23 para a Railway; essas linhas e a estrutura de arquivos da seção 5 são proposta técnica, ainda sem aprovação explícita)

| Tema | Decisão | Por quê |
| --- | --- | --- |
| Autenticação | Better Auth (proposta) com o plugin de link mágico: login por e-mail com link, só para usuário já existente (`disableSignUp: true`); o único usuário é criado por script, sem tela de cadastro | Celular e desktop precisam dos mesmos dados; `.claude/rules/06-security.md` exige autenticação para dado protegido; a Railway só oferece o Postgres, então o login passa a ser do app |
| Ambiente | Postgres na Railway (um serviço, na nuvem; separar produção de desenvolvimento antes do deploy — seção 11); Drizzle ORM (proposta) com migrations em `drizzle/` | Você já paga a Railway; sem Docker; queries tipadas e migrations versionadas |
| Acesso a dados | Server Components para ler, Server Action para gravar; toda query recebe o `userId` da sessão e filtra por ele (sem RLS) | Sem camada de API, pouco JS no cliente, validação no servidor; o RLS por usuário dependia do `auth.uid()` do Supabase, que a Railway não tem (alternativa na seção 11) |
| Layout | Um cartão por dia: 1 coluna no celular, 2 a partir de 640 px, 7 colunas a partir de 1100 px | Alvos de toque grandes no celular; semana inteira no desktop |
| Horas | Passos de 30 min, máximo 12 h por período e 24 h por dia | Evita valores sem sentido sem travar uso real |
| Pico | Estrela por período; o dado é guardado e ainda não influencia a distribuição | PRD regra crítica nº 4 e `scheduler-spec.md` §9 (v2) |
| Margem | Fica o `DEFAULT_SCHEDULER_CONFIG` (20%); não configurável neste passo | YAGNI; a margem configurável entra depois |
| Primeiro acesso | Tudo zerado e nada preenchido por padrão | O app não inventa horas |
| Ordem dos dias | Segunda a domingo na tela; `weekday` no banco segue 0 = domingo | Semana de planejamento; contrato do scheduler preservado |

## 4. Fora do escopo

Importar `.md` e IA; tabelas `projects`, `tasks`, `schedule_blocks`, `focus_sessions` (cada uma chega com seu slice; `tasks` ainda precisa de `difficulty` e `needs_clarification`, spec do pipeline §2.4); tela Hoje; margem configurável; totais da semana; copiar um dia para outros; PWA/offline; cadastro de novos usuários; manter valores não salvos quando a sessão expira; edição simultânea em dois aparelhos (a última gravação vence).

## 5. Estrutura de arquivos

| Caminho | Responsabilidade |
| --- | --- |
| `drizzle.config.ts` e `drizzle/` | Config do drizzle-kit e as migrations geradas a partir de `src/lib/db/schema.ts`: a tabela `availability` (seção 6) e as tabelas do login (`user`, `session`, `account`, `verification`, geradas pelo CLI da biblioteca). |
| `src/lib/env.ts` | Lê e valida as variáveis de ambiente (Zod); falha cedo com mensagem clara. Substitui os `process.env.X!` da branch antiga. |
| `src/lib/db/` (`client.ts`, `schema.ts`, `index.ts`) | Conexão Drizzle ao Postgres (`DATABASE_URL`, só no servidor, pool pequeno) e o schema das tabelas. |
| `src/lib/auth/` (`auth.ts`, `session.ts`, `index.ts`) | Configuração do Better Auth (adapter Drizzle, link mágico, `nextCookies`) e `requireUser()`: lê a sessão no servidor e devolve o `userId` ou redireciona para `/login`. |
| `src/lib/email/sendMagicLinkEmail.ts` | Envia o e-mail do link pelo provedor escolhido (seção 10). |
| `src/middleware.ts` | Redirecionamento otimista pelo cookie de sessão: sem cookie vai para `/login`; com cookie, `/login` vai para `/rotina`. **Não valida a sessão** — quem protege os dados é `requireUser()`. O matcher exclui `/login`, `/api/auth/*` e os arquivos estáticos. |
| `src/app/login/` (`page.tsx`, `actions.ts`) e `src/app/api/auth/[...all]/route.ts` | Formulário de e-mail e Server Action que pede o link; a rota da biblioteca verifica o token, cria a sessão e redireciona. |
| `scripts/create-user.ts` | Cria o único usuário (o cadastro público está desligado); roda uma vez com o seu e-mail. |
| `src/lib/availability/` (`schema.ts`, `mapping.ts`, `queries.ts`, `index.ts`) | Puro e testável: validação Zod, conversão linhas ↔ `AvailabilitySlot[]`, leitura e gravação recebendo o `db` e o `userId` por parâmetro. |
| `src/app/rotina/` (`page.tsx`, `routine-form.tsx`, `actions.ts`) | Página que lê (Server Component), grade (Client Component) e Server Action que valida e grava. |
| `src/app/page.tsx` | Passa a redirecionar para `/rotina` até a tela Hoje existir. |
| shadcn | `components.json`, `src/lib/utils.ts` e só os componentes usados (base: a mesma branch antiga). |
| Dependências | `drizzle-orm`, `pg`, `drizzle-kit` (dev), `better-auth`, `zod`, o SDK do provedor de e-mail, `@electric-sql/pglite` (dev, para os testes) e as do shadcn; exatas no plano. |

## 6. Banco

```sql
create table availability (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references "user"(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- 0 = domingo
  period text not null check (period in ('manha', 'tarde', 'noite')),
  hours numeric not null default 0 check (hours >= 0 and hours <= 12),
  is_peak boolean not null default false,
  unique (user_id, weekday, period)
);
```

O Drizzle gera a migration a partir de `src/lib/db/schema.ts`; o SQL acima é o formato esperado. `"user"` é a tabela de usuários criada pela biblioteca de login, e `user_id` tem o mesmo tipo do `id` dela (`uuid` com `advanced.database.generateId: "uuid"`; o plano confirma). **Sem RLS:** a posse é checada pelo app (seção 8).

Mudanças em relação ao rascunho do PRD: `user_id` obrigatório e preenchido pela Server Action a partir da sessão (o formulário nunca o envia), `unique (user_id, weekday, period)` para o upsert, limites de `hours`. O passo de 30 min e o limite de 24 h por dia ficam na validação do app, porque o banco não vê as 3 linhas do dia juntas e o passo pode mudar.

## 7. Código

- Tipos: reusa `AvailabilitySlot` e `Period` de `@/lib/scheduler`. Linha do banco: `{ weekday, period, hours, is_peak }`.
- `rowsToSlots(rows)`: sempre devolve 21 slots, ordenados por `weekday` 0..6 e por `manha`, `tarde`, `noite`, **sem depender da ordem do banco** (`order by period` alfabético daria manhã, noite, tarde). Linha ausente vira `hours: 0, isPeak: false`.
- `slotsToRows(slots)`: o inverso, sem `user_id`.
- `availabilitySchema` (Zod): exatamente 21 pares `(weekday, period)` únicos; `hours` múltiplo de 0,5 entre 0 e 12; soma do dia ≤ 24; `isPeak` booleano. Mensagens em pt-BR.
- `getAvailability(db, userId)`: `select` das linhas do `userId` e `rowsToSlots`.
- `saveAvailability(db, userId, slots)`: um upsert (`onConflictDoUpdate`, alvo `(user_id, weekday, period)`) das 21 linhas, numa só instrução.
- `safeRedirectPath(next)` (puro): resolve `next` contra a origem do site (`new URL(next, origem)`) e só aceita se o resultado continuar na mesma origem; rejeita barra invertida e caracteres de controle (o navegador trata `/\evil.com`, `/\/evil.com` e `/<TAB>/evil.com` como `//evil.com`); qualquer outra coisa vira `/rotina`. Não depende do `trustedOrigins` da biblioteca: esta função é a barreira do app contra redirecionamento aberto.
- `requireUser()` (em `src/lib/auth/`): lê a sessão no servidor (`auth.api.getSession` com `headers()`) e devolve `{ userId }` ou redireciona para `/login`. É a **única** origem do `userId` que as queries recebem.

## 8. Fluxos, erros e segurança

- **Login:** `/login` pede o e-mail e a Server Action chama `auth.api.signInMagicLink({ body: { email, callbackURL: safeRedirectPath(next), errorCallbackURL: '/login' }, headers })`. A tela mostra sempre "Se esse e-mail estiver cadastrado, enviamos um link", inclusive quando a biblioteca recusa um e-mail desconhecido (a documentação não diz o que ela devolve com `disableSignUp: true` nesse caso; o teste do plano confirma) e quando o envio falha (o detalhe vai só para o log). Isso esconde a diferença na tela, mas **não é garantia contra enumeração**: a latência muda quando o e-mail existe, e a rota da biblioteca (`POST /api/auth/sign-in/magic-link`) também fica exposta pelo catch-all; com um único usuário, o risco é aceitável. O link leva a `/api/auth/magic-link/verify?token=…`, que consome o token (uso único, validade padrão de 5 minutos), cria a sessão e redireciona para o `callbackURL`; token inválido ou expirado volta para `/login?error=…` (a documentação só nomeia `INVALID_TOKEN`; qualquer valor de `error` mostra "Link inválido ou expirado"). **Limite de tentativas:** a revisão de 2026-11-23 leu na documentação que o limite da biblioteca (padrão 5 por minuto) não vale para chamadas `auth.api` e que fica desligado em desenvolvimento; o plano confirma e, sendo assim, o app aplica um limite próprio ao pedido de link — sem ele, um laço de POSTs enche a sua caixa de entrada — e decide se o endpoint HTTP direto fica aberto ou desabilitado.
- **Rotina:** `page.tsx` lê no servidor e entrega os 21 slots à grade. "Salvar" chama a Server Action `saveRoutine(slots)`: valida com Zod, grava com `saveAvailability`, chama `revalidatePath('/rotina')` e devolve `{ ok: true }` ou `{ ok: false, message }`.
- **Estados da tela** (como na maquete): preenchida; primeiro acesso (tudo zerado + "Ainda não há nada salvo…"); salvando (botão desabilitado); salvo ("Rotina salva"); erro ("Não foi possível salvar agora…", mantendo o que está na tela).
- **Erros:** valor inválido volta como mensagem em pt-BR; falha do banco ou do envio de e-mail vira mensagem genérica na tela e o detalhe vai para o log do servidor; sessão expirada leva ao `/login`.
- **Segurança:** a autorização é do app — `requireUser()` é a única origem do `userId`, toda query o recebe e filtra por ele, e `user_id` nunca vem do formulário; o middleware só redireciona e **não** conta como proteção (a documentação da biblioteca avisa que checar o cookie não valida a sessão), e toda Server Action chama `requireUser()` antes de qualquer coisa — Server Actions são endpoints POST públicos; nenhuma variável do banco ou do login vai ao navegador (sem `NEXT_PUBLIC_`); `DATABASE_URL`, o segredo da biblioteca e a chave do e-mail ficam só no servidor; a conexão com o banco usa TLS (`sslmode=require`); `ANTHROPIC_API_KEY` não é usada neste passo; `.env.local` fora do git; cadastro público desligado; limite próprio no pedido de link (ver Login, acima).

## 9. Testes e verificação

Automáticos (Vitest), só o que pode quebrar: `mapping` (21 slots, ordem, zeros, pico, linha ausente); `schema` (passo, limites por período e por dia, pares duplicados ou faltando); `queries` contra um Postgres embutido em memória (PGlite, proposta) com a migration real — grava 21 linhas, regravar atualiza sem duplicar e **o usuário B nunca lê nem altera as linhas do usuário A** (o isolamento, que no Supabase só se provava com dois usuários reais, passa a ser automático); `safeRedirectPath` (`//evil.com`, `/\evil.com`, `/\/evil.com`, `/<TAB>/evil.com`, URL absoluta, vazio e um caminho válido com query). Sem testes de aparência nem de middleware (cola de framework, coberta pelo roteiro). A viabilidade do PGlite foi confirmada na revisão de 2026-11-23: ele roda o SQL de `availability` e do gatilho, e o Drizzle tem migrator para ele; numa migration customizada, a função e o gatilho precisam de `--> statement-breakpoint` entre eles. Nenhum teste automático usa o banco da Railway (`.claude/rules/05-testing.md`).

Roteiro manual (dono): `npm run dev`, entrar pelo link do e-mail, preencher, salvar, recarregar (persistiu), abrir em outro aparelho (mesmos dados), tentar abrir `/rotina` sem sessão (cai no login), abrir o link do e-mail em outro navegador (a documentação não diz se funciona; anotar o resultado) e medir quanto leva para carregar e salvar a Rotina (o banco fica nos EUA).

## 10. Preparação que depende do dono

1. Na Railway, criar o serviço PostgreSQL no projeto do Cadence, na região **US East (Virginia)**: a Railway não tem região na América do Sul, e essa é a mais próxima do Brasil entre as disponíveis (US West, US East, EU West e Sudeste Asiático). O serviço nasce privado; para conectar do seu computador (e da Vercel), ativar *Public Access* em Settings → Networking (cria o TCP Proxy; a Railway cobra o tráfego de saída por ele) e copiar a `DATABASE_PUBLIC_URL`.
2. Escolher como o e-mail do link será enviado (proposta: um provedor transacional como o Resend, ou SMTP próprio) e criar a chave de API.
3. Gerar o segredo da biblioteca de login (por exemplo, `openssl rand -base64 32`).
4. Preencher o `.env.local`: `DATABASE_URL` (a URL pública do passo 1), o segredo do passo 3, a URL do site (`http://localhost:3000`) e a chave do e-mail. Os nomes exatos saem do plano; o `.env.local.example` que já existe no repo ainda lista as variáveis do Supabase e passa a listar essas.
5. Aplicar as migrations: `npx drizzle-kit migrate` (os scripts exatos saem do plano).
6. Criar o seu usuário: rodar `scripts/create-user.ts` com o seu e-mail (o cadastro público está desligado). A documentação consultada não mostra um caminho oficial para criar usuário sem senha com o cadastro desligado; o plano define como (por exemplo, inserir a linha em `user` com `emailVerified = true`) e testa o login com ele.
7. No deploy (depois): as mesmas variáveis na Vercel, com a URL do site de produção.

## 11. Riscos

- **Link mágico:** a documentação do Better Auth garante uso único e validade de 5 minutos, mas não diz se o link só abre no navegador que o pediu (o roteiro manual testa). Scanners de e-mail podem consumir o link antes de você (raro em e-mail pessoal). Se atrapalhar no celular, trocar por código de 6 dígitos; muda só o formulário de login e o e-mail.
- **E-mail é obrigatório:** o Supabase enviava os e-mails por padrão; aqui, sem o provedor configurado ninguém entra. Domínio próprio (SPF/DKIM) melhora a entrega. A sessão persiste, então o uso diário quase não depende de e-mail.
- **Autorização só no app:** esquecer o filtro por `userId` numa query vaza dados entre usuários, e o banco não segura (o usuário padrão da imagem do Postgres é superusuário e ignora RLS). Mitigação: `queries.ts` é o único ponto de acesso, o `userId` é parâmetro obrigatório, e o teste de isolamento com dois usuários roda a cada tabela nova. Opção futura, se virar multiusuário: RLS com uma role restrita e `set_config` por transação.
- **`numeric`:** o driver `pg` costuma entregar `numeric` como texto; declarar `numeric({ mode: 'number' })` no schema ou converter no `rowsToSlots` (o plano confirma qual).
- **Latência e rede:** sem região na América do Sul, cada consulta paga a ida e volta até a Virginia (dezenas a poucas centenas de milissegundos; medir no roteiro). A Rotina faz uma leitura ao abrir e uma gravação ao salvar. Da Vercel, a conexão passa pelo TCP Proxy público (tráfego cobrado) e as funções abrem conexões curtas, então o pool fica em 1–2 conexões. Alternativa fora deste spec: hospedar o Next.js na Railway (rede privada, sem tráfego cobrado e sem o salto extra) — decisão do dono.
- **Um banco só e acesso de superusuário:** no começo, desenvolvimento e uso real compartilham o mesmo Postgres; antes do deploy, separar um ambiente de produção (a Railway tem ambientes por projeto — confirmar). A `DATABASE_PUBLIC_URL` dá acesso de superusuário a quem a obtiver: tratar como segredo, exigir TLS e, no plano, avaliar uma role de aplicação sem superusuário (só SELECT/INSERT/UPDATE/DELETE nas tabelas), deixando a role dona apenas para as migrations.
- **`next dev`** pode alterar o `package-lock.json` (patch do SWC); não commitar por engano.

## 12. Ordem sugerida para o plano

1. Dependências, shadcn base e `env.ts`.
2. `src/lib/availability/` puro, com TDD (`mapping`, `schema`, `safeRedirectPath`).
3. Schema Drizzle, migration e `queries.ts`, com testes contra Postgres em memória (PGlite) — inclui o teste de isolamento entre dois usuários, na leitura e na gravação.
4. Login: biblioteca configurada, `login`, rota `/api/auth/[...all]`, envio de e-mail, `middleware`, `requireUser()` e o script que cria o usuário.
5. Tela Rotina: `page`, `routine-form`, `actions`.
6. Documentar a preparação (seção 10), rodar o roteiro manual e medir a latência.

As tarefas 2 e 3 não compartilham arquivos; as demais dependem delas.
