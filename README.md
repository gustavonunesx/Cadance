# Cadance

## Preparação do ambiente (Perfil de rotina)

Node 22.13 ou mais novo.

1. **Banco (Railway).** No projeto do Cadence, crie um serviço PostgreSQL na região **US East (Virginia)**. Em *Settings → Networking*, ligue *Public Access* (cria o TCP Proxy; a Railway cobra o tráfego de saída por ele) e copie `DATABASE_PUBLIC_URL`.
2. **E-mail (Resend).** Crie uma conta em resend.com e uma chave de API. Sem domínio verificado, use `Cadence <onboarding@resend.dev>` como remetente: nesse modo o Resend costuma entregar só ao e-mail da própria conta (confirme no primeiro envio; se recusar, verifique um domínio no Resend).
3. **Segredo do login.** `node -p "require('node:crypto').randomBytes(32).toString('base64')"`
4. **`.env.local`.** `Copy-Item .env.local.example .env.local` e preencha `DATABASE_URL` (a URL do passo 1), `BETTER_AUTH_SECRET` (passo 3), `BETTER_AUTH_URL` (`http://localhost:3000`), `RESEND_API_KEY` e `EMAIL_FROM` (passo 2). O arquivo está no `.gitignore`: nunca o commite.
5. **Migrations.** `npm install` e depois `npm run db:migrate`. A saída esperada é "Migrations aplicadas. TLS ativo (…)".
6. **Seu usuário.** `npm run create-user -- seu@email.com "Seu nome"` (o cadastro público está desligado; este é o único jeito de criar usuário). Confira o e-mail antes: cada execução cria uma conta que pode entrar.
7. **Rodar.** `npm run dev` e abra http://localhost:3000: ele leva ao login e o link chega por e-mail.
8. **Deploy.** Na Railway, no mesmo projeto do banco: passo a passo em [docs/deploy-railway.md](docs/deploy-railway.md). Os riscos 16 e 17 do plano (`docs/superpowers/plans/2026-11-27-perfil-de-rotina.md`) foram tratados; o que sobrou está no handoff.

**Se o link não chegar** (a tela mostra a mesma frase mesmo quando nada saiu):

- Veja o terminal do `npm run dev` (linhas que começam com `[email]` ou `[login]`) e, no painel do Resend, *Logs*.
- Envio que falhou também conta no limite de 3 links ativos: depois de três tentativas nada mais é enviado (o log diz `throttled`). Corrija a causa e espere 5 minutos.
- No modo de teste do Resend (sem domínio verificado), crie o usuário (passo 6) com o e-mail da própria conta do Resend.
- Mantenha o app na porta 3000: o link sempre aponta para `BETTER_AUTH_URL`. Com a porta ocupada, o `npm run dev` avisa e sobe em outra.

## Preparação do ambiente (Atividades)

Depois do preparo acima:

1. **Chave da OpenAI (opcional para começar).** Em platform.openai.com, abra *API keys*, crie uma chave e ponha em `OPENAI_API_KEY` no `.env.local`. A API é cobrada à parte da assinatura do ChatGPT. Sem a chave o app funciona: a atividade nasce com uma etapa sinalizada, que você divide e estima na mão.
2. **Migrations.** `npm install` e `npm run db:migrate` aplicam as tabelas novas.
3. **Testar a IA sem banco.** `npm run ai:try '--' "Aprender arquitetura de software" "Quero entender os padrões principais"` imprime a proposta. Anote o tempo de resposta. Se a conta não tiver acesso ao modelo (`PROPOSAL_MODEL`, em `src/lib/ai/request.ts`), a resposta vem como `error` com `HTTP 4xx`: troque a constante.

## Comandos

- `npm run dev`, `npm run build`
- `npm run test` (e `npm run test:watch`), `npm run lint`, `npm run typecheck`
- `npm run db:generate` (gera migration a partir de `src/lib/db/schema.ts`) e `npm run db:migrate`
- `npm run auth:schema` (regenera `src/lib/db/auth-schema.ts`; depois, `npm run db:generate` deve dizer que não há nada a migrar)

No PowerShell, para passar uma opção ao script, ponha o `--` entre aspas: `npm run db:generate '--' --name=minha-migration`.

## Roteiro manual do Perfil de rotina

Entrada e acesso:

Depois do primeiro login, `/login` leva direto ao Hoje (`/hoje`) e não há botão Sair. Para pedir outro link ou testar sem sessão, use uma janela anônima nova (para entrar por ela, copie o link do e-mail e cole ali).

- [ ] Entrar pelo link do e-mail (o link só funciona uma vez e vale 5 minutos).
- [ ] Em janela anônima, pedir o link com um e-mail que não existe: a mesma frase aparece e nada chega.
- [ ] Em janela anônima, pedir o link quatro vezes seguidas, sem abrir nenhum: o quarto não chega.
- [ ] Em janela anônima, abrir `/rotina` sem sessão: cai no login.
- [ ] Pedir o link em janela anônima, abri-lo em outro navegador e anotar se funciona.
- [ ] No dia seguinte (mais de 24 h depois), abrir o app e conferir no DevTools (*Application*, *Cookies*) que a validade (*Expires*) do `better-auth.session_token` avançou.

Tela Rotina:

- [ ] Preencher a rotina, salvar e recarregar: os valores persistiram (inclusive o domingo, que continua por último, e "1h30" onde se salvou 90 min).
- [ ] Abrir um segundo navegador (ou janela anônima), entrar de novo pelo link e ver os mesmos valores.
- [ ] Com a rede em *Offline* (DevTools), salvar: aparece o erro, o que foi ajustado continua na tela e dá para salvar de novo ao voltar a rede.
- [ ] Mudar um período (sem mudança o Salvar fica desabilitado), apagar o cookie de sessão (DevTools, *Application*, *Cookies*) e tocar em Salvar: vai para o login.
- [ ] Comparar com a maquete em 320 px, 640 px e 1100 px ou mais (1, 2 e 7 colunas); percorrer com Tab e conferir o contorno de foco.
- [ ] Com um cookie inválido, `/rotina` leva ao login e `/login` abre (sem laço):

  ```powershell
  curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/rotina
  curl.exe -s -o NUL -D - -H "Cookie: better-auth.session_token=invalido" http://localhost:3000/login
  ```

Desempenho (o banco fica nos EUA):

- [ ] Medir no DevTools (*Network*, cache desativado), 5 vezes cada: o carregamento de `/rotina` (espera pela resposta e total) e o `POST` de salvar. Anotar mediana e pior caso.

## Roteiro manual das Atividades

Com a rotina preenchida (os períodos com horas) e logado:

- [ ] Em Atividades, tocar em "Nova atividade" e cadastrar "Aprender arquitetura de software" com uma descrição: aparece o cartão "Gerando a proposta da IA…" e depois a revisão, com justificativa e confiança por etapa.
- [ ] Apertar Enter (ou "Ir", no celular) num campo da revisão: nada é salvo; só o botão "Aprovar plano" salva.
- [ ] Aprovar com uma etapa marcada sem estimativa: aparece o erro; estimar e aprovar: as etapas surgem no Hoje (ou no dia certo da semana).
- [ ] Sem a chave (apagar a linha e reiniciar o `dev`): o cadastro funciona, com uma etapa sinalizada e o aviso da IA.
- [ ] Atividade com prazo apertado: o alerta de inviabilidade aparece no topo do Hoje, com as saídas, e não some.
- [ ] Pausar a atividade: some do Hoje; retomar: volta.
- [ ] Excluir (use uma atividade de teste, de preferência com tempo registrado): "Excluir atividade", na tela dela, abre a confirmação com o foco no "Cancelar" e diz quantas etapas e quanto tempo registrado serão apagados; "Cancelar" não apaga nada e devolve o foco ao botão; "Excluir" leva à lista sem a atividade, e o Hoje deixa de mostrar as etapas dela. Vale para ativa, pausada, concluída e para uma proposta ainda não aprovada.
- [ ] Registrar uma sessão parcial pelo cronômetro e outra sem cronômetro: o tempo soma na revisão. Tocar duas vezes rápido em "Registrar": um registro só.
- [ ] Registrar tempo igual à estimativa sem marcar "Concluí": a etapa sai do Hoje; "Concluir etapa" na tela da atividade a fecha e o alerta some.
- [ ] Depois das 21 h, o Hoje continua mostrando a data de hoje.
- [ ] Com um segundo usuário (`npm run create-user`) em outro navegador, `/atividades/<id de uma atividade do primeiro>` mostra "página não encontrada".
- [ ] Medir 5 cadastros com IA (tempo até a tela de revisão): mediana e pior caso.

## Roteiro manual do design (menu, Hoje e Atividades)

Com banco e IA reais, no celular (ou no DevTools a 320, 390 e 430 px) e no computador (1280 px ou mais):

- [ ] Celular: a barra de abas fica no rodapé (Hoje · Atividades · Rotina), com a aba atual destacada; o fim de cada tela não fica atrás dela; na Rotina, o botão "Salvar rotina" fica acima das abas.
- [ ] A partir de 768 px o menu vira a barra do topo, com "Cadence".
- [ ] Hoje: só a primeira etapa do dia ("Próxima") tem o "Iniciar" grande; "Folga do dia" e a folga de cada período aparecem; com um prazo inviável, o alerta vem primeiro, expandido, e nenhum alerta tem botão de fechar.
- [ ] Hoje, no celular: iniciar o cronômetro (cartão destacado), pausar, "Concluí" abre o registro com o tempo; registrar mostra "Sessão registrada: X min."; Tab chega a todos os botões sem ficar atrás da barra de abas.
- [ ] Hoje sem rotina, e com rotina mas nada planejado: os cartões com botão ("Abrir Rotina", "Ver atividades").
- [ ] Atividades: grupos Ativas, Pausadas e Concluídas; progresso nas ativas e nas pausadas, sem barra nas concluídas; "Nova atividade" abre `/atividades/nova`, sem as abas e com "‹ Atividades".
- [ ] Nova atividade: a categoria é um grupo de botões; ao criar aparece "Gerando a proposta da IA…" e o foco fica no botão; com a IA fora do ar, a revisão traz o aviso amarelo.
- [ ] Revisão: na proposta nova as etapas não trazem a faixa "Pendente"; depois de aprovar o plano cada etapa mostra a situação; o resumo ao lado de "Aprovar plano" acompanha as caixas "Aprovar" e os minutos; no computador, duas colunas.
