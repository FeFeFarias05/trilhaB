# Tarefas 002

## Task 1: BFF emite e valida iss, aud, iat e idade máxima

**Files:**
- Create: `apps/bff/src/auth/constantes-token.ts`
- Modify: `apps/bff/src/auth/auth.module.ts`, `apps/bff/src/auth/jwt-auth.guard.ts`, `apps/bff/src/auth/auth.service.ts` se preciso, testes do BFF que assinam token, `README.md`, `HANDOFF.md`

- [ ] **Step 1: Testes.** Token emitido no login tem `iss=trilha-bff`, `aud=["trilha-bff","trilha-a-api"]`, `iat`, `exp`; guard do BFF responde 401 para: sem iss, iss errado, aud sem trilha-bff, sem iat, iat futuro (>60s), idade >2h com exp futuro; token válido passa.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Verificar.** `npx tsc --noEmit`, `npm test` (bff e web), Docker do zero com a trilhaA nova: auditor Sul 4, Nordeste 7, gestor 12, pendência C-013, `?cdRegional=Nordeste` do Sul 400, sem token 401.
- [ ] **Step 5: Commit** `feat: issue and verify issuer, audience and iat on the bff token`.
