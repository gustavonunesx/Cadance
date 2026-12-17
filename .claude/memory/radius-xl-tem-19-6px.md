---
name: radius-xl-tem-19-6px
description: neste tema `rounded-xl` vale 19,6 px, e as maquetes aprovadas usam 12 px nos botões, 10 px nos campos e 14 px nos cartões
metadata:
  type: architecture
---

`src/app/globals.css` define `--radius-xl: calc(var(--radius) * 1.4)`, ou seja, 19,6 px, e não os 12 px que o Tailwind traz.
**Why:** as maquetes aprovadas (Hoje, Atividades, revisão) usam 12 px nos botões e nas pílulas do menu, 10 px nos campos e 14 px nos
cartões; `rounded-xl` deixa os botões visivelmente mais redondos. Descoberto na revisão do slice de design de 2026-12-16.
**How to apply:** em UI nova escreva `rounded-[12px]`, `rounded-[10px]` e `rounded-[14px]`. Não troque o `rounded-xl` que já existe na
Rotina e no login (telas aprovadas assim) sem pedir ao dono. Campos usam borda `border-[#5f6678]` (3:1) e fundo `bg-background`.
