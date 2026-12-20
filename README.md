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
| `APP_DB_PASSWORD` | Senha do papel `trilha_app`, usado pela API da trilhaA em execução (somente leitura em `origem`). Mínimo de 16 caracteres; o valor do `.env.example` é inválido de propósito. Use hexadecimal (`openssl rand -hex 16`). A API usa `POSTGRES_USER`/`POSTGRES_PASSWORD` só para migrar e semear. |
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

## Exceções e pendências

Duas rotas, ambas exigem `Authorization: Bearer <token>` de qualquer papel (sem token ou com token inválido: 401). O bff repassa o token do usuário para a API da trilhaA, que também o valida e aplica a regional por conta própria.

| Rota | Filtros opcionais |
| --- | --- |
| `GET /exceptions` | `cdContrato`, `cdRegional` |
| `GET /pendencias` | `cdContrato`, `cdRegional` |

Os filtros aceitam só `^[A-Za-z0-9_-]{1,30}$`; formato inválido responde 400.

- **Auditor:** enxerga só a regional do próprio token. Enviar `cdRegional` responde 400 (nunca é aceito) e a API não é chamada. O bff pede à API só com `cdContrato`. Como defesa em profundidade ativa, se qualquer item da resposta tiver `cdRegional` ausente ou diferente da regional do token, o bff responde 502 e não devolve dados.
- **Gestor:** enxerga todas as regionais e pode filtrar por `cdRegional` e `cdContrato`.
- **Resposta:** os itens da API, como recebidos e na mesma ordem.
- **502:** falha de rede, timeout (5 s), resposta não 2xx da API (incluindo 401, 403 e 400), ou corpo inesperado respondem 502 com a mensagem fixa `serviço de auditoria indisponível`, sem detalhe, URL ou token da API.

```bash
TOKEN=<accessToken do login>
curl -H "Authorization: Bearer $TOKEN" http://localhost:3002/exceptions
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:3002/exceptions?cdContrato=C-002'
curl -H "Authorization: Bearer $TOKEN" http://localhost:3002/pendencias
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:3002/pendencias?cdRegional=Sudeste'
```

O último exemplo só vale para o gestor; com token de auditor responde 400.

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
- `/exceptions` e `/pendencias` não têm limite de requisições por usuário.
- A resposta da trilhaA não tem limite de bytes no bff (a trilhaA limita a 500 itens).
- A memória de cálculo nunca deve conter dado pessoal (CPF/CNPJ de pessoa física, nome de fornecedor); se passar a conter, a trilhaA precisará minimizá-lo.
