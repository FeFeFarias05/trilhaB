# Plano — Spec 009

- BFF: módulo próprio `src/contratos/` com `GET contracts/:id/timeline`, reaproveitando `AClient.contextoContrato`, `ContratoParamDto`, `garantirRegional` e `tokenDe`.
- Função pura `linhaDoTempoDe(contexto)` que monta a resposta (ordena eventos por data e agrupa preços por item), com teste unitário.
- Testes HTTP da tabela de aceite, no mesmo molde do assistente.
- README: rota nova.
