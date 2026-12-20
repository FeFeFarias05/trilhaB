# Plano 003

Status: aprovado.

- BFF: `DecisoesController` em `src/decisoes` com `POST` e `GET /exceptions/:id/decisions`; `DecidirDto` e `erroDeFormato` com as mesmas regras da trilhaA; `AClient.decidir` e `AClient.historico` repassando 400, 404 e 409 com a mensagem da trilhaA e convertendo o resto em 502; conferência de regional no item devolvido; `obsoleta` validado na listagem.
- Web: route handler `app/api/excecoes/[id]/decisoes/route.ts` (GET e POST, cookie `httpOnly`, mesma origem no POST) chamando o BFF; componente cliente `AcoesDecisao` na lista com formulários de aprovar, rejeitar e reabrir, histórico e mensagem de 409; coluna de status e selo de obsoleta.
- Testes: BFF com a API simulada por `fetch`; web com Testing Library para os formulários e testes do route handler.
