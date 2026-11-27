# Handoff de execução — Perfil de rotina (2026-11-27)

> **Retome por aqui.** Estado vivo da execução do plano
> [`docs/superpowers/plans/2026-11-27-perfil-de-rotina.md`](../plans/2026-11-27-perfil-de-rotina.md).
> Sobre *o que fazer agora*, este arquivo prevalece sobre `docs/STATUS.md` e
> sobre o handoff de 2026-11-17. Atualize a tabela "Progresso" no mesmo commit
> de cada tarefa concluída.

## Estado do repositório

- Branch de trabalho: `feat/perfil-de-rotina` = `main` (`eec15c6`) + specs, handoff
  e STATUS (`136699f`..`0cd1e7f`) + plano (`1a90eab`) + merge de
  `docs/railway-no-lugar-do-supabase` (Supabase → Railway em CLAUDE.md/PRD).
- Nenhuma dessas branches de docs foi mergeada na `main` ainda. Quando o Perfil
  de rotina fechar: PR `feat/perfil-de-rotina` → `main` (o `gh` pode não estar
  autenticado: `gh auth login`).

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
| T2 módulos puros (`availability`, `safeRedirectPath`) | feita (revisão independente em andamento) | `92ebc0d` | 148 | +2 testes em `safeRedirectPath` (ramo `catch`, caractere de controle); contagens seguintes sobem 2 |
| T3 Drizzle, migration, queries | em andamento (implementador despachado, sem commit) | — | 154 | |
| T4 login (Better Auth, middleware, `requireUser`) | pendente | — | 172 | rodar `/security-review` e revisor com foco em segurança |
| T5 tela Rotina | pendente | — | 172 | |
| T6 README (preparo + roteiro manual) | pendente | — | 172 | depende do preparo do dono |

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

Nada disto bloqueia T1–T3 nem os testes automáticos; bloqueia o login real e a T6:

1. Postgres na Railway (US East) com *Public Access* → `DATABASE_PUBLIC_URL`.
2. Conta Resend e chave de API (o remetente de teste costuma entregar só ao
   e-mail da própria conta).
3. `BETTER_AUTH_SECRET` (≥ 32 caracteres) e `BETTER_AUTH_URL=http://localhost:3000`.
4. `.env.local` preenchido (nomes no `.env.local.example`, criado na T1). Nunca commitar.
5. Aprovar a copy provisória do login e do e-mail quando as vir.

## Ambiente e armadilhas

- `npm`/`npx` **pelo PowerShell** (um hook reescreve comandos do Bash).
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

## Depois do Perfil de rotina

Plano de implementação do spec de Atividades
(`docs/superpowers/specs/2026-11-17-atividades-e-planejamento-ia-design.md`, §12
dá a ordem); PRs pequenos do scheduler (contrato de `esticarPrazoAte`, piso de
`bufferPct`); triagem do `npm audit`; merge/PR das branches de docs.
