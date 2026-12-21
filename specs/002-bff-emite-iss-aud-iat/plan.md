# Plano 002

Status: aprovado.

- `apps/bff/src/auth/constantes-token.ts` com emissor, audiências e idade máxima.
- `AuthModule`: `signOptions` com `issuer` e `audience` (lista); `verifyOptions` com `algorithms`, `issuer`, `audience: 'trilha-bff'` e `maxAge`; o guard exige `iat` numérico não futuro.
- Testes do BFF e do web que assinam tokens passam a incluir as claims.
- Verificação ponta a ponta no Docker com a trilhaA nova (`../trilhaA` em develop `315f07e` ou mais novo).
- README e HANDOFF.md atualizados. Revisão de código e de segurança antes de mesclar.
