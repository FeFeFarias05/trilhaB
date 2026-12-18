# Ambiente (trilhaB) — Plano

**Objetivo:** `docker compose up` sobe Next.js, BFF NestJS e a API da trilhaA (com o banco dela), todos saudáveis.

**Arquitetura:** `apps/web` (Next.js) fala só com `apps/bff` (NestJS), que fala só com a API da trilhaA por `A_API_URL`. O compose constrói a trilhaA a partir de um contexto Git configurável por variável, para usar o GitHub no final e um caminho local durante o desenvolvimento, sem alterar o arquivo.

**Stack:** Node 22 LTS, npm (duas pastas independentes), Next.js App Router, CSS Modules, NestJS, TypeScript estrito, Jest, Docker Compose.

**Spec:** `specs/000-ambiente/spec.md`

## Restrições globais

- Node 22 LTS; gerenciador npm.
- Portas: web 3000, API da trilhaA 3001 (somente rede interna do compose), BFF 3002.
- TypeScript estrito, sem `any`.
- Sem comentários no código.
- Commits `tipo: descrição`, sem co-author nem menção a IA.
- `.env` nunca versionado; só `.env.example`.
- Trabalho na branch `feature/000-ambiente` (gitflow), mesclada em `develop` com `--no-ff` só depois da revisão.

## Pendência de entrada

A URL do repositório da trilhaA no GitHub (`OWNER/trilhaA`) só existe depois que o repo for criado. Até lá o compose usa o contexto local `../trilhaA` via `A_BUILD_CONTEXT`. O valor padrão do GitHub é preenchido ao criar o repo.

## Estrutura de arquivos

- `apps/bff/`: projeto NestJS com `src/main.ts`, `src/app.module.ts`, `src/config/env.validation.ts`, `src/health/health.controller.ts`, `src/health/upstream.service.ts`.
- `apps/web/`: projeto Next.js (`app/layout.tsx`, `app/page.tsx`, `app/page.module.css`, `next.config.ts` com `output: 'standalone'`).
- `apps/bff/Dockerfile`, `apps/web/Dockerfile`.
- `docker-compose.yml`, `.env.example`, `README.md`.

## Foco da revisão

1. API da trilhaA fora do ar: `/health` do BFF responde 503 e não trava esperando (timeout curto).
2. API da trilhaA lenta: o BFF respeita o timeout e não acumula conexões penduradas.
3. `A_API_URL` ausente ou inválida: o BFF recusa subir com mensagem clara.
4. A resposta do `/health` não vaza a URL interna da trilhaA nem erro bruto.
5. A ordem de subida no compose: o BFF não inicia antes da trilhaA estar saudável.
