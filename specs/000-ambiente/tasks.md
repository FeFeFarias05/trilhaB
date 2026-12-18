# Ambiente (trilhaB) — Tarefas

> Executar tarefa por tarefa, marcando as caixas. Plano em `plan.md`.

## Tarefa 1: BFF NestJS com `/health`

**Arquivos:**
- Criar: `apps/bff` (projeto NestJS com TypeScript estrito), `src/config/env.validation.ts`, `src/health/upstream.service.ts`, `src/health/health.controller.ts`
- Testar: `src/health/health.controller.spec.ts`, `src/config/env.validation.spec.ts`

**Interfaces:**
- Produz: `UpstreamService.isReachable(): Promise<boolean>` (chama `${A_API_URL}/health` com timeout de 2000 ms; qualquer erro ou status diferente de 200 vira `false`); `HealthController.check(): Promise<{ status: 'ok' }>`; `validateEnv(config: Record<string, unknown>): { A_API_URL: string; JWT_SECRET: string; PORT: number }`.

- [ ] **Passo 1: Gerar o projeto** em `apps/bff` com `npx @nestjs/cli new`, npm, sem git; ativar `strict: true`; `ValidationPipe` global com `whitelist` e `forbidNonWhitelisted`; porta padrão 3002.
- [ ] **Passo 2: Escrever os testes que falham**:
  - `retorna status ok quando a trilhaA responde`
  - `lança ServiceUnavailableException quando a trilhaA não responde`
  - `a mensagem de erro não contém a URL da trilhaA`
  - `UpstreamService retorna false quando passa do timeout`
  - `validateEnv rejeita A_API_URL ausente`, `rejeita A_API_URL que não seja URL`, `rejeita JWT_SECRET ausente` e `aplica PORT 3002 por padrão`
- [ ] **Passo 3: Rodar** `npm test` em `apps/bff` e confirmar que falha.
- [ ] **Passo 4: Implementar** com `fetch` nativo do Node e `AbortSignal.timeout(2000)`; validação com `class-validator`; `ConfigModule.forRoot({ validate: validateEnv, isGlobal: true })`.
- [ ] **Passo 5: Rodar** `npm test` e confirmar que passa.
- [ ] **Passo 6: Commit** `feat: add bff skeleton with health route`

## Tarefa 2: Esqueleto Next.js

**Arquivos:**
- Criar: `apps/web` (App Router, TypeScript, sem Tailwind, CSS Modules), `app/page.tsx`, `app/page.module.css`; modificar `next.config.ts` com `output: 'standalone'`

- [ ] **Passo 1: Gerar o projeto** com `npx create-next-app@latest apps/web` (TypeScript, App Router, sem Tailwind, npm, sem import alias extra).
- [ ] **Passo 2: Trocar a página inicial** por um título "Cockpit de Auditoria" e uma linha de status, sem estilos de exemplo do gerador.
- [ ] **Passo 3: Verificar** `npm run build` em `apps/web`. Esperado: build sem erros.
- [ ] **Passo 4: Commit** `feat: add nextjs skeleton`

## Tarefa 3: Docker, compose e README

**Arquivos:**
- Criar: `apps/bff/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.yml`, `.env.example`, `README.md`, `.dockerignore`

- [ ] **Passo 1: Dockerfiles** em dois estágios com `node:22-alpine`, executando como usuário `node`; o `web` usa a saída `standalone`.
- [ ] **Passo 2: docker-compose.yml** com os serviços:
  - `db`: `postgres:16-alpine`, volume nomeado e healthcheck `pg_isready`.
  - `a-api`: `build.context: ${A_BUILD_CONTEXT}`, `depends_on: db: condition: service_healthy`, healthcheck em `/health`, porta `3001:3001`, comando `npx prisma migrate deploy && node dist/main`.
  - `bff`: build de `apps/bff`, `depends_on: a-api: condition: service_healthy`, `A_API_URL=http://a-api:3001`, porta `3002:3002`.
  - `web`: build de `apps/web`, `depends_on: bff`, porta `3000:3000`.
- [ ] **Passo 3: `.env.example`** com `A_BUILD_CONTEXT=../trilhaA`, `JWT_SECRET=`, `DATABASE_URL`, `GEMINI_MODE=mock`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (valores de exemplo, sem segredos reais).
- [ ] **Passo 4: README.md** com: copiar `.env.example` para `.env`, `docker compose up --build`, URLs e portas, `git config core.hooksPath .githooks`.
- [ ] **Passo 5: Commit** `chore: add dockerfiles, compose and readme`

## Tarefa 4: Verificação ponta a ponta

- [ ] **Passo 1:** com a trilhaA já implementada (spec 000 dela concluída), `cp .env.example .env` e `docker compose up --build -d`.
- [ ] **Passo 2:** `curl -i localhost:3002/health`. Esperado: `200` com `{"status":"ok"}`.
- [ ] **Passo 3:** abrir `localhost:3000`. Esperado: a página "Cockpit de Auditoria".
- [ ] **Passo 4:** `docker compose stop a-api` e `curl -i localhost:3002/health`. Esperado: `503` em até cerca de 2 s, sem a URL interna no corpo.
- [ ] **Passo 5:** `npm test` em `apps/bff`. Esperado: tudo verde.
- [ ] **Passo 6:** rodar os agentes `code-reviewer` e `security-privacy-reviewer`; corrigir o que falhar; mesclar em `develop` com `--no-ff`.
