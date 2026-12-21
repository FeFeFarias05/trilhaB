# Constituição — Trilha B (Full Stack Pleno)

Cockpit de auditoria contratual. Next.js App Router + NestJS (BFF) + TypeScript.
O BFF consome a API do repositório `trilhaA` por HTTP via `A_API_URL`.
O `docker-compose.yml` deste repo constrói a trilhaA a partir da pasta irmã `../trilhaA` (clone privado de https://github.com/FeFeFarias05/trilhaA, branch develop) via `A_BUILD_CONTEXT`, para um único `docker compose up` subir tudo.

## Quem decide

- Toda decisão de arquitetura, regra de negócio, UX e escopo é da Fernanda.
- A IA propõe alternativas com prós e contras, nunca decide sozinha e nunca amplia escopo sem pedir.

## Fluxo SDD

- Nenhum código de produto sem spec aprovada pela Fernanda.
- Cada feature vive em `specs/NNN-tema/` com `spec.md` (o quê e por quê), `plan.md` (como) e `tasks.md` (passos).
- Ordem obrigatória: spec aprovada, plan aprovado, tasks, implementação, revisão.
- Mudou a decisão: atualizar a spec antes do código.

## Git

- Gitflow: `main` (releases), `develop` (integração), `feature/*`, `release/*`, `hotfix/*`.
- Nunca commitar direto em `main` ou `develop`; feature sai de `develop` e volta por merge com `--no-ff`.
- Commits no padrão `tipo: descrição` em minúsculas e no imperativo. Tipos: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `ci`.
- NUNCA incluir `Co-Authored-By`, `Generated with`, nem qualquer menção a Claude ou IA em commits, PRs ou trailers. O hook `.githooks/commit-msg` rejeita isso.
- Ativar os hooks uma vez por clone: `git config core.hooksPath .githooks`.

## Código

- Sem comentários no código. Nomes e estrutura devem bastar. Documentação vai em `.md`.
- TypeScript estrito, sem `any`.
- Menos código é melhor: sem abstração sem necessidade comprovada.

## Diretrizes (do desafio)

1. Cálculo financeiro, saldo e vigência vêm determinísticos da API da trilhaA; o front só exibe a memória de cálculo.
2. IA só sugere (minuta, Q&A); decisão é sempre humana e registrada.
3. Isolamento estrito entre Regionais via Guards RBAC no BFF.
4. Dados financeiros nunca esperam a IA: a minuta chega por streaming (latência simulada de 5-6s).
5. Principais prompts e ajustes manuais são registrados em `PROMPTS.md`.

## Entregáveis da trilha

- BFF NestJS: listagem de exceções, linha do tempo jurídica consolidada, fluxo de decisão humana, `/contracts/:id/ask`, Guards RBAC por regional.
- Cockpit Next.js: linha do tempo com versão vigente na competência; workspace lado a lado (memória de cálculo, cláusula literal, minuta por IA); streaming; feedback estruturado ao rejeitar alerta.
- `DECISIONS.md` (máx. 2 páginas) e `PROMPTS.md`.

## Qualidade e segurança

- Antes de abrir merge para `develop`: rodar os agentes `code-reviewer` e `security-privacy-reviewer`.
- Consultar as skills `owasp`, `lgpd` e `revisor` ao tocar em autenticação, dados pessoais, IA ou cálculo, e a skill `acessibilidade` ao tocar em qualquer tela do cockpit.
- Acessibilidade básica no cockpit: foco visível, contraste, navegação por teclado.
- Segredos só em `.env`, nunca versionados.
