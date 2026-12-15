---
name: server-actions-next15
description: antes de criar ou chamar uma Server Action neste app (Next 15.5) — rejeição no cliente, redirect, middleware e requireUser
metadata:
  type: architecture
---

No cliente, a promessa de uma Server Action **rejeita** quando a rede cai e também quando a action faz `redirect()` (sessão expirada). E o middleware não pode responder 307 ao POST de uma action: o cliente do Next não entende e a tela fica em erro para sempre.

**Why:** sem `catch`, a tela vira a página de erro e perde o que a pessoa digitou; com `catch` sem `unstable_rethrow`, o redirect para `/login` é engolido. Nada disso aparece em teste com sessão válida: só as revisões da Rotina pegaram.

**How to apply:** isole a chamada como em `src/app/rotina/settleSave.ts` (testável sem DOM). O middleware deixa passar POST com o cabeçalho `next-action`, e uma action pode ser postada em qualquer página: toda Server Action começa com `requireUser()` (exceção única: `requestLoginLink`).
