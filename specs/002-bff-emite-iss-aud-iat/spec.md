# Spec 002 — BFF emite e valida iss, aud e iat

Status: aprovada.

## Por quê

A trilhaA (spec 006) passou a exigir `iss`, `aud` e `iat` e a recusar tokens com mais de 2 horas de idade. Decisão da Fernanda (2026-12-20): implementar o endurecimento. Sem este par, toda chamada do BFF à trilhaA responde 401.

## O quê

- O BFF emite o token com `iss` igual a `trilha-bff`, `aud` igual à lista `["trilha-bff", "trilha-a-api"]` e `iat` (hora de emissão), além de `exp`, `sub`, `papel` e `regional` como hoje.
- A trilhaA aceita `aud` em lista que contenha `trilha-a-api` (comportamento padrão da biblioteca); o BFF aceita só tokens cujo `aud` contenha `trilha-bff`.
- O guard do BFF passa a verificar `issuer`, `audience` e idade máxima de 2 horas, e exige `iat` numérico não futuro (tolerância de 60 s), como a trilhaA.
- As constantes (`trilha-bff`, `trilha-a-api`, `2h`) ficam num único arquivo; não são configuráveis.
- `JWT_EXPIRES_IN` continua com máximo de 2 horas.

## Casos de uso

| Caso | Resultado |
|---|---|
| Login válido | token com iss, aud (lista), iat, exp; a trilhaA aceita |
| Token sem `iss`, com `iss` errado, sem `aud` sem `trilha-bff`, sem `iat`, `iat` futuro, idade maior que 2 h | 401 no BFF |
| Fluxo completo no Docker | lista de exceções continua com os mesmos números |

## Fora de escopo

Rotação de segredo, revogação.
