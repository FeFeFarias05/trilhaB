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

Antes de subir, troque no `.env` os valores de exemplo:

| Variável | Descrição |
| --- | --- |
| `JWT_SECRET` | Segredo de assinatura do JWT (HS256), mínimo de 32 caracteres. O mesmo valor vale para o bff e para a API da trilhaA. Gere um com `openssl rand -hex 32`. |
| `JWT_EXPIRES_IN` | Validade do token. Padrão: `2h`. |
| `SEED_PASSWORD` | Senha dos usuários de teste, mínimo de 12 caracteres. |

O bff não sobe sem `JWT_SECRET` e `SEED_PASSWORD` válidos, e o compose recusa subir sem eles.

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

## Login

O bff usa o mesmo Postgres da API, no schema `bff`. Ao subir, aplica as migrações e cria os usuários de teste (o seed é idempotente). A senha de todos é o valor de `SEED_PASSWORD`.

| E-mail | Papel | Regional |
| --- | --- | --- |
| auditor.sul@trilha.test | AUDITOR | Sul |
| auditor.sudeste@trilha.test | AUDITOR | Sudeste |
| auditor.nordeste@trilha.test | AUDITOR | Nordeste |
| gestor@trilha.test | GESTOR | sem regional |

```bash
curl -X POST http://localhost:3002/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"auditor.sul@trilha.test","senha":"<SEED_PASSWORD>"}'
```

A resposta é `{ "accessToken": "..." }`. Envie o token em `Authorization: Bearer <token>`. O token expira em 2 horas e é aceito pela API da trilhaA, que também o valida. O login aceita 10 tentativas por minuto por IP; acima disso responde 429. Só `GET /health` é público.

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

Os testes de integração (`npm run test:int`) usam um Postgres real: aplique as migrações com `npx prisma migrate deploy` e informe `DATABASE_URL` com `?schema=bff`.

Ative os hooks de commit uma vez por clone:

```bash
git config core.hooksPath .githooks
```
