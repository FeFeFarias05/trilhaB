# Spec 014 — Script de checagem de tipos

Status: aprovada (pedido da Fernanda em 2026-12-21: "Acrescentar script").

## Por quê

Num clone novo, `npx tsc --noEmit` em `apps/web` falha com `Cannot find name 'LayoutProps'`: o Next 16 gera esse tipo no `next build` ou no `next dev`, e antes disso ele não existe. Quem avalia e roda a checagem de tipos antes do primeiro build vê um erro que não é do código.

## O quê

Um script `typecheck` em `apps/web/package.json` que gera os tipos do Next e depois roda o TypeScript: `next typegen && tsc --noEmit`. A seção "Testes do web" do `docs-api.md` passa a citá-lo.

## Casos de uso

| Caso | Resultado |
|---|---|
| Clone novo, sem `.next` | `npm run typecheck` termina sem erro |
| Repetir depois de um build | continua sem erro |

## Fora de escopo

Mudar o `tsconfig`, o código ou outras ferramentas.
