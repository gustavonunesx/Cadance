---
name: session-read-disable-refresh
description: antes de ler a sessão no servidor (página, layout ou action) — a leitura precisa de disableRefresh, quem renova é o navegador
metadata:
  type: architecture
---

Toda leitura de sessão no servidor usa `requireUser()` ou `getSession({ headers, query: { disableRefresh: true } })`. Quem renova é o navegador: `src/components/session-refresh.tsx`, montado no layout raiz.

**Why:** a renderização de um Server Component não grava cookie. Sem `disableRefresh`, o Better Auth estende a sessão só no banco e gasta a renovação do dia; o cookie vence no prazo contado do login mesmo com uso diário. A proteção da biblioteca para RSC não dispara no Next 15.5. Nenhum teste de login pegava: só a revisão da branch inteira.

**How to apply:** em tela ou action nova, chame `requireUser()`; não chame `auth.api.getSession` direto sem `disableRefresh`. O teste é `tests/lib/auth/session.test.ts`.
