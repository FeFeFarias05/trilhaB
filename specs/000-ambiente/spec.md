# 000 — Ambiente (trilhaB)

Status: aprovada pela Fernanda.

## Por quê

Ter um ambiente reproduzível antes de qualquer tela ou rota. O avaliador roda um único comando e tem o cockpit, o BFF e a API da trilhaA no ar.

## Objetivo

`docker compose up` sobe o Next.js, o BFF NestJS e a API da trilhaA (com seu PostgreSQL), todos saudáveis.

## Escopo

- `apps/web`: esqueleto Next.js (App Router, TypeScript estrito).
- `apps/bff`: esqueleto NestJS (TypeScript estrito) com `GET /health` que confere a API da trilhaA.
- `docker-compose.yml` com `web`, `bff`, e a trilhaA construída a partir do GitHub (`build` apontando para o repositório), mais o banco dela.
- `.env.example` com `A_BUILD_CONTEXT`, `GEMINI_MODE`, `GEMINI_API_KEY` e as variáveis do PostgreSQL. `.env` real nunca é versionado.
- Jest no BFF e teste da rota de saúde.
- Validação global de entrada no BFF.
- `README.md` com os comandos de execução.

## Fora do escopo

Autenticação, RBAC por regional, telas do cockpit, streaming e assistente Q&A. Isso vem nas specs seguintes. A variável `JWT_SECRET` (mínimo de 32 caracteres) volta na spec de autenticação.

## Dependência

O repositório da trilhaA precisa estar no GitHub e acessível a quem avalia. Enquanto não estiver, o compose usa um caminho local para desenvolvimento, sem mudar o arquivo final.

## Escolhas propostas pela IA (a Fernanda confirma ou troca)

| Tema | Proposta | Motivo |
|------|----------|--------|
| Node | 22 LTS | versão estável e suportada |
| Gerenciador de pacotes | npm, com duas pastas independentes (`apps/web`, `apps/bff`) | sem ferramenta de monorepo para configurar |
| Portas | web 3000, bff 3002, API da trilhaA 3001 (interna, sem porta publicada no host) | sem conflito entre serviços |
| Estilo do front | CSS Modules | sem dependência extra, suficiente para o cockpit |

## Critérios de pronto

- `docker compose up --build` em máquina limpa sobe tudo sem passos extras além de copiar `.env.example` para `.env`.
- `GET /health` do BFF retorna 200 com a API da trilhaA alcançável e 503 se ela cair.
- A página inicial do Next.js abre.
- `npm test` do BFF passa.
- Revisão dos agentes `code-reviewer` e `security-privacy-reviewer` feita.
