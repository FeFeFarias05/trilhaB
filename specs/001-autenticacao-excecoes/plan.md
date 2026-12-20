# Plano 001 — Autenticação e lista de exceções (trilhaB)

Status: rascunho, aguardando aprovação.

## BFF (`apps/bff`)

- Prisma 6 com esquema `bff` (`multiSchema`), modelo `Usuario { id, email único, senhaHash, papel enum AUDITOR|GESTOR, regional string? }`. `regional` é obrigatória para `AUDITOR` e nula para `GESTOR` (validada no seed e por constraint).
- Migração e seed rodam na subida do container, como na trilhaA (CMD `prisma migrate deploy && node dist/seed/main && node dist/main`).
- `AuthModule`: `POST /auth/login` (DTO com validação, bcrypt, JWT via `@nestjs/jwt`), `@nestjs/throttler` só nessa rota.
- `JwtAuthGuard` (valida o token e preenche `req.user` com `sub`, `papel`, `regional`), `PapelGuard` com decorator `@Papeis(...)`, e a regra de regional centralizada num único ponto (`escopoDaRegional(user, filtro)`), que devolve a regional efetiva: a do token para `AUDITOR`, o filtro opcional para `GESTOR`.
- `AClient`: cliente HTTP da trilhaA (`A_API_URL`) com timeout; repassa o `Authorization` do usuário. A trilhaA valida o mesmo JWT (spec 003 da trilhaA) e `JWT_SECRET` é a mesma variável nos dois serviços do compose.
- `ExcecoesController`: `GET /exceptions` e `GET /pendencias`, ambos sob `JwtAuthGuard`, com DTO de filtros e `ValidationPipe` global já existente.
- Variáveis novas validadas em `env.validation.ts`: `JWT_SECRET` (mín. 32), `JWT_EXPIRES_IN` (padrão `2h`), `SEED_PASSWORD`.

## Web (`apps/web`)

- Rotas do Next (route handlers) `POST /api/login` e `POST /api/logout`: chamam o BFF, gravam ou apagam o cookie `httpOnly`, `SameSite=Lax`, `Secure` em produção, `Max-Age` igual à expiração.
- `middleware.ts` redireciona sem cookie para `/login`.
- Páginas: `/login`, `/` (lista de exceções com abas Exceções e Pendências), linha expansível com a memória de cálculo. Server Components chamam o BFF lendo o cookie.
- Acessibilidade básica: foco visível, contraste, teclado.

## Compose e docs

- `.env.example`: `JWT_SECRET` (comentário no README), `JWT_EXPIRES_IN`, `SEED_PASSWORD`. O BFF ganha `DATABASE_URL` (esquema `bff`) e depende do `db`.
- `README.md`: usuários de teste, como logar, como rodar os testes.
- Revisões `code-reviewer` e `security-privacy-reviewer` antes do merge; `DECISIONS.md` ganha o que foi decidido e os riscos conhecidos.

## Riscos

- O BFF passa a ter banco e migração próprios; a ordem de subida no compose precisa garantir `db` saudável.
- A porta do BFF (3002) está publicada; com o Next fazendo as chamadas por trás, ela pode deixar de ser publicada (decisão registrada em tarefa).
