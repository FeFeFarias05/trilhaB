# Tarefas 001

## Task 1: Usuários, login e JWT no BFF

**Files:**
- Create: `apps/bff/prisma/schema.prisma`, migração `bff`, `apps/bff/src/prisma/`, `apps/bff/src/seed/`, `apps/bff/src/auth/` (module, controller, service, DTO, guards, decorator), testes ao lado
- Modify: `apps/bff/package.json`, `apps/bff/src/app.module.ts`, `apps/bff/src/config/env.validation.ts`, `apps/bff/Dockerfile`, `docker-compose.yml`, `.env.example`, `README.md`

**Interfaces:**
- Produces: `POST /auth/login` (`{ email, senha }` → `{ accessToken }`), `JwtAuthGuard`, `PapelGuard`, `@Papeis(...papeis)`, `UsuarioAutenticado { sub: string; papel: 'AUDITOR' | 'GESTOR'; regional: string | null }`, `escopoDaRegional(usuario, filtro?: string): string | undefined`.

- [ ] **Step 1: Testes.** Unitários e de integração: login correto devolve JWT com `sub`, `papel`, `regional` e expiração de 2 horas; senha errada e e-mail inexistente dão 401 com a mesma mensagem; 11 logins em um minuto dão 429; token ausente, adulterado ou vencido dão 401; papel fora da lista dá 403; `escopoDaRegional`: auditor recebe sempre a do token, gestor recebe o filtro ou `undefined`; `JWT_SECRET` com menos de 32 caracteres impede a subida; o seed cria 3 auditores (Sul, Sudeste, Nordeste) e 1 gestor e é idempotente; senha nunca aparece em log nem na resposta.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Verificar.** `npm test`, `npx tsc --noEmit`, e o compose sobe com o BFF saudável.
- [ ] **Step 5: Commit** `feat: add login with jwt and role guards to the bff`.

## Task 2: Lista de exceções e pendências com isolamento por regional

**Pré-requisito:** spec 003 da trilhaA concluída (validação do JWT e da regional).

**Files:**
- Create: `apps/bff/src/a-client/`, `apps/bff/src/excecoes/` (controller, DTO, testes)
- Modify: `apps/bff/src/app.module.ts`

**Interfaces:**
- Consumes: `JwtAuthGuard`, `escopoDaRegional`, API da trilhaA já protegida por JWT (spec 003 da trilhaA); o `AClient` repassa o token do usuário no cabeçalho `Authorization`.
- Produces: `GET /exceptions?cdContrato=&cdRegional=` e `GET /pendencias?cdContrato=&cdRegional=`.

- [ ] **Step 1: Testes de isolamento (o núcleo do desafio).** Com a trilhaA simulada: auditor Sul recebe só exceções da Sul e o BFF chama a trilhaA repassando o token do usuário, sem `cdRegional` (a trilhaA aplica a regional pelo token e responde 400 se o auditor a enviar); auditor Sul enviando `cdRegional=Nordeste` recebe 400; auditor nunca recebe contrato de outra regional mesmo se a trilhaA devolver (defesa em profundidade: o BFF filtra a resposta também quando a trilhaA devolver o `cdRegional` do contrato); gestor recebe todas e pode filtrar; sem token, 401; filtros com formato inválido, 400; falha da trilhaA vira 502 sem vazar detalhe.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar.** A trilhaA devolve `cdRegional` em todo item (spec 004) e o BFF o exige: ausente ou diferente da regional do token responde 502 para o auditor; item malformado responde 502 para qualquer papel.
- [ ] **Step 4: Verificar.** Com o compose no ar, o auditor Sul recebe só as exceções da Sul e o gestor as 12; saída bruta no relatório.
- [ ] **Step 5: Commit** `feat: list exceptions and pending items scoped by regional`.

## Task 3: Cockpit com login e lista

**Files:**
- Create: `apps/web/middleware.ts`, `apps/web/app/login/`, `apps/web/app/api/login/route.ts`, `apps/web/app/api/logout/route.ts`, componentes da lista e da memória de cálculo, testes
- Modify: `apps/web/app/page.tsx`, `README.md`

**Interfaces:**
- Consumes: `POST /auth/login`, `GET /exceptions`, `GET /pendencias` do BFF.

- [ ] **Step 1: Testes.** Rotas de login e logout (cookie `httpOnly`, `SameSite=Lax`, `Max-Age` 7200, apagado no logout); middleware redireciona sem cookie; a lista renderiza na ordem recebida e mostra a memória de cálculo ao expandir; aba de pendências; erro de login não revela se o e-mail existe.
- [ ] **Step 2: Ver falhar.**
- [ ] **Step 3: Implementar** com Server Components, foco visível, contraste e navegação por teclado.
- [ ] **Step 4: Verificar.** Compose no ar: login do auditor Sul mostra só a Sul; login do gestor mostra as 12; sair volta ao login; capturas ou saída bruta no relatório.
- [ ] **Step 5: Commit** `feat: add login and exception list to the cockpit`.
