# Spec 006 — Código em inglês

Status: aprovada em 2026-12-20. Executar depois de terminar toda a implementação ("termina de implementar tudo, daí depois tu passa para inglês"). Só o código vai para inglês; documentação fica em português.

## Por quê

O código mistura português e inglês. O PDF define a rota `/contracts/:id/ask` em inglês. Decisão de 2026-12-20: "Se no PDF dá essa rota em inglês, bota tudo em inglês", com escopo "Código inteiro".

## O que muda para inglês

- Nomes de variáveis, funções, classes, tipos, arquivos e pastas de `apps/bff`, `apps/web` e testes; rotas internas do Next (`/api/...`) também.
- Rotas HTTP e campos do JSON da API (ex.: `/sugestoes/:id/decisao` vira `/suggestions/:id/decision`; `cdRegional` vira `regionalCode`). O par na trilhaA (spec 010) muda junto.
- Tabelas, colunas, enums e valores de enum da camada própria (esquema `bff`), por migração com `ALTER ... RENAME`, sem perder dados.
- Mensagens de log e de commit.

## O que continua em português

- Nada do esquema `origem` é acessado pela trilhaB.
- Mensagens de erro e textos mostrados ao usuário.
- Documentação: README, ARCHITECTURE, PROMPTS, specs.
- Commits antigos.

## Como

1. Glossário único português → inglês (o mesmo `glossario.md` da spec 010 da trilhaA), usado pelas duas trilhas.
2. Renomear com busca e troca guiada pelo glossário, pasta por pasta, rodando `tsc`, lint e testes a cada passo.
3. Migração de renomeação do banco e regeneração do Prisma Client.
4. Revisão (`code-reviewer`) e teste de ponta a ponta no navegador.

## Aceite

- Nenhum identificador em português no código, exceto textos para o usuário.
- Mesmo número de testes, todos passando, nas duas trilhas.
- Banco antigo migra sem perda de dados (seed e decisões existentes continuam lá).
- Fluxo completo funciona no navegador: login, exceções, workspace, minuta, sugestões.
