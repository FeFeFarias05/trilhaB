# Plano 013

Status: aprovado.

- `apps/web/lib/format.ts`: limitar a 4 casas, por texto, os valores de `MONEY_KEYS` em `formatMemoInput`.
- `apps/web/tests/format.test.ts`: casos da tabela da spec.
- Verificação: `tsc`, `npm test`, `npm run lint`, `npm run build` em `apps/web`; reconstruir a web no Docker; conferir o E4 no navegador.
