# Passagem de contexto (trilhaA + trilhaB)

Data: 2026-12-20. Prazo do teste: 2026-12-21. Escrito para outra sessão do Claude continuar o trabalho. Sem segredos.

## Como a Fernanda trabalha

- Fala português, quer termos explicados em linguagem simples, uma pergunta por vez, com exemplo numérico, opções e recomendação.
- **Todas as decisões são dela.** A IA propõe com prós e contras. Nada de código de produto sem spec aprovada; se a decisão mudar, atualizar a spec antes do código.
- Não colocar o nome dela em linhas de status ("aprovada pela Fernanda").
- Repositórios **privados**. Pedir aprovação antes de cada push ("Enviar agora" vale por push).
- Nunca commitar `.env`, `.superpowers/`, `docs/`. Nunca colocar Claude, IA ou Co-Authored-By em commits (`.githooks/commit-msg` rejeita). Sem comentários no código, TypeScript estrito, sem `any`.
- Método: SDD (spec, plano, tarefas, implementação, revisão), gitflow (`feature/*` para `develop` com `--no-ff`), subagentes por tarefa, revisões `code-reviewer` e `security-privacy-reviewer` antes de mesclar.

## Repositórios

- https://github.com/FeFeFarias05/trilhaA (backend NestJS, Postgres, regras de auditoria). Pasta local `../trilhaA`.
- https://github.com/FeFeFarias05/trilhaB (BFF NestJS + cockpit Next.js). O compose da B constrói a A de `../trilhaA`.
- Portas: web 3000, API A 3001, BFF 3002. Ver os README.

## Estado

- trilhaA `develop` no GitHub: specs 001 a 005 (motor de regras E1 a E8, pendências, Strategy, JWT, cdRegional por item, papel de banco somente leitura na origem).
- trilhaA branch `feature/006-jwt-endurecido-e-privacidade`: spec 006 (iss `trilha-bff`, aud `trilha-a-api`, `iat` obrigatório, idade máxima 2h; regra de privacidade da memória de cálculo com teste). Já está no `develop` da A (315f07e); o par na B é a spec 002 (`feature/002-bff-emite-iss-aud-iat`), completo.
- trilhaB `develop`: spec 001 completa (login JWT no BFF, listagem de exceções e pendências por regional, cockpit com login e lista). 119 testes no BFF, 86 na web.

## Decisões de arquitetura (todas da Fernanda)

JWT HS256 emitido pelo BFF (Supabase rejeitado); usuários de seed no schema `bff` do mesmo Postgres; papéis AUDITOR (própria regional) e GESTOR (todas, leitura); BFF e trilhaA validam o mesmo token com o mesmo `JWT_SECRET`; token de 2 horas, sem refresh nem revogação; cookie `httpOnly` escrito pelo servidor do Next; regional aplicada pela trilhaA e conferida de novo pelo BFF (502 se item de outra regional); origem somente leitura por permissão do banco (`trilha_app`); pendências em lista própria; padrão Strategy por categoria.

## Rulings tomados pela IA (podem ser desfeitos)

- Throttle de login por IP+e-mail; pelo cockpit sem proxy confiável vira por e-mail (documentado como risco).
- Seed atrás de `SEED_ENABLED`; trilhaA no GitHub fica privada e a B constrói de `../trilhaA`.
- Specs 004, 005 e 006 escritas como aprovadas a partir da escolha explícita dela, sem aceite separado do texto.
- `iss` e `aud` são constantes, não configuração; `aud` do token do BFF é uma lista para valer nos dois serviços, cada um confere o seu valor.
- Spec 006 (A) e spec 002 (B) escritas como aprovadas a partir da escolha dela de implementar o endurecimento do token e a regra de privacidade da memória de cálculo.
- Rodadas de correção pequenas (só testes ou texto) mescladas sem segunda revisão.
- Detector de dados pessoais: não marca números soltos de 8 a 10 dígitos nem telefone sem DDD ou hífen, de propósito (falsos positivos com identificadores).
- Riscos conhecidos adiados: segredo compartilhado, BFF conecta como superusuário do Postgres, sem limite por usuário nas rotas novas, sem limite de bytes da resposta da A, credencial de admin visível por `docker inspect` no container da A, `npm audit` com 4 altas via CLI do Prisma.

## Pendências menores

- Teste de `iat` no futuro do BFF não isola a margem de 60 s; mover a tolerância para o arquivo de constantes.
- Cookie do cockpit dura 7200 s fixos, não segue `JWT_EXPIRES_IN`.
- Fluxo de primeira execução: `.env.example` traz valores inválidos de propósito; o README explica como gerar.

## Falta fazer (o desafio, em ordem de prioridade: Trilha B primeiro)

1. Fluxo de decisão humana (aprovar/rejeitar com feedback estruturado): precisa de endpoint na trilhaA e no BFF.
2. Linha do tempo jurídica consolidada do contrato e workspace lado a lado (memória de cálculo, cláusula literal, minuta por IA).
3. Streaming de 5 a 6 s da minuta, assistente Q&A `/contracts/:id/ask`.
4. Pipeline de extração Gemini (mock/real) com aprovação humana e resiliência (trilhaA).
5. Documentos: ARCHITECTURE.md (A, máx. 3 páginas), DECISIONS.md (B, máx. 2 páginas; hoje há rascunho), PROMPTS.md reais nas duas.
6. ~~BFF emitir `iss`, `aud` e `iat` (par da spec 006 da A)~~ feito: spec 002 da B, par completo com a spec 006 da A.

## Arquivo pessoal da Fernanda

As anotações de decisão dela ficam FORA dos repositórios, de propósito (`~/Projects/notas-pessoais/decisao-pendencias.md`). Não mandar para o GitHub.
