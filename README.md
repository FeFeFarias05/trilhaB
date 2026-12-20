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
| `JWT_EXPIRES_IN` | Validade do token, no máximo `2h` (formas `s`, `m` ou `h`). |
| `SEED_ENABLED` | Cria os usuários de teste ao subir. Só para dev/demo. No compose o padrão é `true`; no código o padrão é `false`. |
| `SEED_PASSWORD` | Senha dos usuários de teste, com no mínimo 12 caracteres e no máximo 72 bytes. Exigida só com `SEED_ENABLED=true`. |

O bff não sobe sem `JWT_SECRET` válido, e o compose recusa subir sem `JWT_SECRET` e `SEED_PASSWORD`.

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

O bff usa o mesmo Postgres da API, no schema `bff`. Ao subir, aplica as migrações e cria os usuários de teste que ainda não existem (o seed é idempotente e nunca sobrescreve usuário ou senha existente). A senha de todos é o valor de `SEED_PASSWORD`.

A imagem semeia contas conhecidas e serve só para dev/demo: nunca habilite o seed em produção (`SEED_ENABLED=false`). Para trocar a senha dos usuários de teste, rode `docker compose down -v` e suba de novo.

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

O bff confia no cabeçalho `X-Forwarded-For` enviado pelo servidor Next para limitar o login por IP e e-mail, por isso a porta 3002 é publicada só em `127.0.0.1`.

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

## Riscos conhecidos

- O bff conecta no Postgres como superusuário, e o schema `bff` separa mas não isola os dados de `origem` e `auditoria`. Futuro: papel dedicado `bff_app` com `REVOKE` nos demais schemas.
- `npm audit` aponta 4 vulnerabilidades altas pela CLI do prisma (`deepmerge-ts`, `effect`), só em tempo de migração/configuração. A correção é o prisma 7.
- O segredo do JWT é compartilhado com a API e os tokens não têm `iss`/`aud` (planejado).
- Tokens de 2 horas não têm revogação.
