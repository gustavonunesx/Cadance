# Cadance

## Preparação do ambiente (Perfil de rotina)

Node 20.9 ou mais novo (22.12 ou mais novo para regenerar o schema do login com `npm run auth:schema`).

1. **Banco (Railway).** No projeto do Cadence, crie um serviço PostgreSQL na região **US East (Virginia)**. Em *Settings → Networking*, ligue *Public Access* (cria o TCP Proxy; a Railway cobra o tráfego de saída por ele) e copie `DATABASE_PUBLIC_URL`.
2. **E-mail (Resend).** Crie uma conta em resend.com e uma chave de API. Sem domínio verificado, use `Cadence <onboarding@resend.dev>` como remetente: nesse modo o Resend costuma entregar só ao e-mail da própria conta (confirme no primeiro envio; se recusar, verifique um domínio no Resend).
3. **Segredo do login.** `node -p "require('node:crypto').randomBytes(32).toString('base64')"`
4. **`.env.local`.** `Copy-Item .env.local.example .env.local` e preencha `DATABASE_URL` (a URL do passo 1), `BETTER_AUTH_SECRET` (passo 3), `BETTER_AUTH_URL` (`http://localhost:3000`), `RESEND_API_KEY` e `EMAIL_FROM` (passo 2). O arquivo está no `.gitignore`: nunca o commite.
5. **Migrations.** `npm install` e depois `npm run db:migrate`. A saída esperada é "Migrations aplicadas. TLS ativo (…)".
6. **Seu usuário.** `npm run create-user -- seu@email.com "Seu nome"` (o cadastro público está desligado; este é o único jeito de criar usuário). Confira o e-mail antes: cada execução cria uma conta que pode entrar.
7. **Rodar.** `npm run dev` e abra http://localhost:3000: ele leva ao login e o link chega por e-mail.
8. **Deploy (depois).** As mesmas variáveis na hospedagem, com `BETTER_AUTH_URL` igual ao endereço do site, em `https`. Antes de publicar, decida os riscos 16 e 17 do plano (`docs/superpowers/plans/2026-11-27-perfil-de-rotina.md`).

## Comandos

- `npm run dev`, `npm run build`
- `npm run test` (e `npm run test:watch`), `npm run lint`, `npm run typecheck`
- `npm run db:generate` (gera migration a partir de `src/lib/db/schema.ts`) e `npm run db:migrate`
- `npm run auth:schema` (regenera `src/lib/db/auth-schema.ts`; depois, `npm run db:generate` deve dizer que não há nada a migrar)

No PowerShell, para passar uma opção ao script, ponha o `--` entre aspas: `npm run db:generate '--' --name=minha-migration`.

## Roteiro manual do Perfil de rotina

Entrada e acesso:

- [ ] Entrar pelo link do e-mail (o link só funciona uma vez e vale 5 minutos).
- [ ] Pedir o link com um e-mail que não existe: a mesma frase aparece e nada chega.
- [ ] Pedir o link quatro vezes seguidas, sem abrir nenhum: o quarto não chega.
- [ ] Abrir `/rotina` sem sessão: cai no login.
- [ ] Abrir o link do e-mail em outro navegador que não o que o pediu e anotar se funciona.

Tela Rotina:

- [ ] Preencher a rotina, salvar e recarregar: os valores persistiram (inclusive o domingo, que continua por último, e "1h30" onde se salvou 90 min).
- [ ] Abrir um segundo navegador (ou janela anônima), entrar de novo pelo link e ver os mesmos valores.
- [ ] Com a rede em *Offline* (DevTools), salvar: aparece o erro, o que foi ajustado continua na tela e dá para salvar de novo ao voltar a rede.
- [ ] Apagar o cookie de sessão (DevTools, *Application*, *Cookies*) e tocar em Salvar: vai para o login.
- [ ] Comparar com a maquete em 320 px, 640 px e 1100 px ou mais (1, 2 e 7 colunas); percorrer com Tab e conferir o contorno de foco.
- [ ] Com um cookie inválido, `/rotina` leva ao login e `/login` abre (sem laço):

  ```powershell
  curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/rotina
  curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/login
  ```

Desempenho (o banco fica nos EUA):

- [ ] Medir no DevTools (*Network*, cache desativado), 5 vezes cada: o carregamento de `/rotina` (espera pela resposta e total) e o `POST` de salvar. Anotar mediana e pior caso.
