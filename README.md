# Trilha B: cockpit de auditoria contratual

Cockpit em Next.js com BFF em NestJS, que consome a API do repositório `trilhaA` por HTTP.

```
web -> bff -> trilhaA API -> db
```

## Subir a stack

```bash
cp .env.example .env
```

`GEMINI_API_KEY` só é necessária quando `GEMINI_MODE=real`.

```bash
docker compose up --build
```

| Serviço | URL |
| --- | --- |
| web | http://localhost:3000 |
| bff | http://localhost:3002/health |

A API da trilhaA (a-api) é interna: só o bff a alcança pela rede do compose. Para verificar:

```bash
docker compose exec a-api wget -qO- http://localhost:3001/health
```

## trilhaA

Por padrão `A_BUILD_CONTEXT=../trilhaA` aponta para um clone local. Com o repositório publicado, use o GitHub:

```
A_BUILD_CONTEXT=https://github.com/OWNER/trilhaA.git#develop
```

Substitua `OWNER` pelo dono do repositório.

## Desenvolvimento

```bash
cd apps/bff
npm test
```

Ative os hooks de commit uma vez por clone:

```bash
git config core.hooksPath .githooks
```
