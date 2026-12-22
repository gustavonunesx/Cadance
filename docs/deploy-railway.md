# Deploy na Railway

O app (Next.js) e o Postgres ficam no **mesmo projeto e na mesma região** da Railway, ligados pela rede privada (decisão de 2026-12-22). Tudo se faz no painel: não há `railway.json`, porque a Railway descontinuou a configuração por arquivo (os arquivos deixam de valer em 2027-01-01) e os padrões do Railpack servem para este app.

**Conferido antes de publicar** (2026-12-22, numa cópia limpa do `HEAD`, Node 26.13.1, npm 11.20): `npm ci` em 27 s, `npm run build` em 33 s sem erro, e o servidor de produção, sem banco nenhum, respondeu `/login` e `/api/auth/ok` com 200 e as rotas protegidas com 307. Por isso o healthcheck usa `/api/auth/ok`: não depende do banco.

## Antes de começar

- Abra o projeto da Railway que já tem o Postgres e anote o **nome do serviço do banco** (no canvas; costuma ser `Postgres`) e a **região** dele (Settings do banco).
- Tenha o `.env.local` à mão para copiar `RESEND_API_KEY`, `EMAIL_FROM` e `OPENAI_API_KEY`. Não cole esses valores em conversas nem em arquivos do repositório.
- Gere um segredo **novo** de login só para a produção e copie a saída: `node -p "require('node:crypto').randomBytes(32).toString('base64')"`

## Passo a passo

1. **Criar o serviço.** No projeto: **+ New → GitHub Repo → `gustavonunesx/Cadance`**, branch `main` (autorize o app da Railway no GitHub, se pedir). Ele começa a construir sozinho e esse primeiro build **falha** por falta de variáveis: é esperado.
2. **Variáveis.** No serviço: **Variables → Raw Editor**. Cole o bloco abaixo, preencha o que está entre `<>` e clique em **Deploy**.

   ```
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   BETTER_AUTH_SECRET=<o segredo novo>
   BETTER_AUTH_URL=http://localhost:3000
   RESEND_API_KEY=<do .env.local>
   EMAIL_FROM=<do .env.local>
   OPENAI_API_KEY=<do .env.local>
   NEXT_TELEMETRY_DISABLED=1
   RAILPACK_NODE_VERSION=26
   ```

   - `Postgres` é o nome do serviço do banco: troque se for outro. A referência `${{…}}` é preenchida pela Railway com a URL **privada** (`….railway.internal`); não use `DATABASE_PUBLIC_URL`.
   - `BETTER_AUTH_URL` é provisória (o passo 4 a troca): o app só precisa de uma URL válida para subir.
   - `RAILPACK_NODE_VERSION=26` fixa o Node na versão em que tudo é testado; o `engines` do `package.json` aceita `>=22.13.0`.
3. **Ajustes do serviço (Settings).** Região igual à do banco; **Healthcheck Path** `/api/auth/ok`; **Serverless** (App Sleeping) **desligado**, porque o primeiro acesso depois de dormir pode dar 502. Comandos de build e de start: deixe os padrões (`npm run build` e `npm run start`).
4. **Domínio e URL.** Em **Settings → Networking → Generate Domain**, copie o endereço (`https://….up.railway.app`). Volte em Variables, troque `BETTER_AUTH_URL` por esse endereço, **sem barra no fim**, e faça **Deploy** de novo. Os links de login do e-mail apontam para essa variável.
5. **Conferir.**
   - No log do build: Node **26.x** e "Compiled successfully". Se aparecer outro Node, avise: a correção é fixar o `engines` do `package.json`.
   - O deploy fica saudável (healthcheck) e `https://<endereço>/login` abre.
   - Peça o link de login: o e-mail chega, o link abre **o endereço da Railway** (não `localhost`) e entra.
   - Cadastre uma atividade com a IA (anote o tempo até a revisão), aprove o plano, registre uma sessão e exclua uma atividade de teste. Salve a Rotina e recarregue.
   - Nos logs do serviço, nenhum erro de banco, de SSL ou de variável.
   - Passe o endereço para a sessão do Claude: ela confere de fora os redirecionamentos, os cabeçalhos e o TLS.

## Depois de publicado

- **Deploys.** Cada merge na `main` publica sozinho. Para voltar atrás: **Deployments**, escolha o deploy anterior e reimplante (o nome do botão pode variar).
- **Migrations.** Continuam do seu PC, como hoje (`npm run db:migrate`, com a URL pública do banco no `.env.local`), **antes** do merge que publica o código que depende delas. Por isso o acesso público (TCP Proxy) do banco continua ligado; para desligá-lo mais tarde, apague o TCP Proxy em Settings → Networking do banco (ícone da lixeira) e passe a rodar as migrations pela Railway.
- **Um banco só.** O `npm run dev` (localhost) e a produção usam o mesmo Postgres e o mesmo usuário. Os testes (`npm run test`) usam um banco em memória e não o tocam.
- **Custo.** O plano Hobby custa US$ 5 por mês e inclui US$ 5 de uso; RAM e CPU são cobradas por uso (US$ 10 por GB por mês e US$ 20 por vCPU por mês, pela tabela de preços). Estimativa, não medida: o app em repouso deve ficar na casa de poucos dólares por mês, somado ao banco que você já tem. Veja **Usage** nos primeiros dias.
- **IA lenta.** A Railway deixa uma requisição correr até 15 minutos e a fecha se ficar 5 minutos sem enviar dados; o pior caso da IA é 180 s. Não precisa de `maxDuration` (a linha em `/atividades/nova` é da Vercel e aqui não faz nada).

## Se algo falhar

| Sintoma | Causa provável |
| --- | --- |
| O build falha com "Variáveis de ambiente inválidas" | Falta ou está errada alguma variável; o log lista quais. |
| O deploy não fica saudável | Veja os logs do deploy; teste `/api/auth/ok` no endereço. |
| O link do e-mail abre `localhost` | `BETTER_AUTH_URL` ainda é a provisória. |
| O login não conclui, ou uma ação diz que a origem é inválida | `BETTER_AUTH_URL` diferente do endereço aberto no navegador. |
| "ECONNREFUSED" ou tempo esgotado no banco | `DATABASE_URL` aponta para um serviço que não existe: confira o nome em `${{Postgres.DATABASE_URL}}` e se app e banco estão no mesmo projeto e ambiente. |
| 502 no primeiro acesso depois de um tempo parado | Serverless (App Sleeping) ligado: desligue. |

## O que sobra do pré-deploy

Latência de `/rotina` e de salvar (medir no app publicado, 5 vezes, no DevTools), cadastro com IA (5 vezes: mediana e pior caso), concorrência real com duas conexões (grava em `verification`: só com o OK do dono) e leitor de tela. A lista completa está no handoff (`docs/superpowers/handoffs/2026-12-15-proxima-sessao.md`).
