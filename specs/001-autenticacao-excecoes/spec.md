# 001 — Autenticação, RBAC por regional e lista de exceções (trilhaB)

Status: rascunho, aguardando aprovação.

## Por quê

O desafio pede um BFF seguro e multi-tenant, com Guards RBAC garantindo isolamento estrito entre regionais. Hoje a trilhaA não tem login e o filtro de regional é escolhido por quem chama. Esta spec faz a regional vir do usuário autenticado e entrega a primeira tela útil do cockpit.

## Decisões (todas da Fernanda, 2026-12-20)

- Usuários vêm de um seed do BFF e ficam no mesmo PostgreSQL, num esquema próprio `bff`.
- O JWT é emitido pelo próprio BFF. Supabase fica como evolução possível, só citado no `DECISIONS.md`.
- Dois papéis: `AUDITOR` (só a própria regional, pode decidir nas próximas specs) e `GESTOR` (todas as regionais, só leitura).
- Só o BFF barra o acesso entre regionais. A trilhaA continua sem login, acessível apenas dentro da rede do Docker, e esse risco entra no `DECISIONS.md`.
- O cockpit guarda o JWT num cookie `httpOnly` gravado pelo servidor do Next; o navegador nunca lê o token e o Next chama o BFF por trás.
- O token vale 8 horas, sem renovação. Não há revogação antes do vencimento; o encerramento da sessão apaga o cookie.
- Fatia desta spec: login, Guards de papel e regional, lista de exceções e de pendências filtrada pelo token, tela de login e lista no cockpit, testes de isolamento.

## Decisões de implementação (minhas, a Fernanda pode trocar)

- Senhas com bcrypt (`bcryptjs`, sem módulo nativo, para o build do container).
- Erro de login único e genérico ("credenciais inválidas"), igual para e-mail inexistente e senha errada.
- Limite de tentativas no `POST /auth/login`: 10 por minuto por IP.
- Usuários do seed: auditor Sul, auditor Sudeste, auditor Nordeste, e um gestor. As regionais são as que existem no seed da trilhaA: `Sul`, `Sudeste`, `Nordeste`. A senha de teste vem de `SEED_PASSWORD` no `.env`, nunca do código.
- Rotas do BFF em inglês, como as do desafio: `POST /auth/login`, `GET /exceptions`, `GET /pendencias`.

## O quê

- BFF: `POST /auth/login` devolve o JWT com `sub`, `papel` e `regional` e expiração de 8 horas (`JWT_EXPIRES_IN`).
- `JWT_SECRET` obrigatório, com no mínimo 32 caracteres, validado na subida.
- `GET /exceptions` e `GET /pendencias` exigem token válido. O auditor sempre recebe só a própria regional: o BFF injeta a regional do token ao chamar a trilhaA e nunca aceita regional vinda do cliente. O gestor recebe todas e pode filtrar por regional.
- Filtros por contrato aceitos com a mesma validação da trilhaA.
- Cockpit: tela de login, lista de exceções ordenada por gravidade (a ordem vem da trilhaA), linha expansível com a memória de cálculo, aba de pendências, botão de sair.
- Middleware do Next manda para o login quem não tem cookie.

## Casos de uso

| Caso | Entrada | Resultado |
|---|---|---|
| Login correto | e-mail e senha do auditor Sul | 200, JWT, cookie `httpOnly` gravado pelo Next |
| Login errado | senha errada ou e-mail inexistente | 401 com a mesma mensagem genérica |
| Excesso de tentativas | 11 logins em um minuto | 429 |
| Sem token ou token inválido ou vencido | `GET /exceptions` | 401 |
| Isolamento | auditor Sul lista exceções | só contratos da Sul |
| Tentativa de burlar | auditor Sul manda `cdRegional=Nordeste` | 400, o parâmetro não é aceito para ele |
| Gestor | lista exceções | todas as regionais; filtrar por `cdRegional` funciona |
| Papel | usuário sem papel válido no token | 403 |
| Seed da trilhaA | 12 exceções, 1 pendência | auditor Sul vê só as da Sul; gestor vê as 12 |

## Fora de escopo

Decisão humana, linha do tempo, workspace lado a lado, streaming, Q&A, renovação de token, revogação, recuperação de senha, CORS aberto, Supabase.

## Riscos conhecidos

- A trilhaA é acessível por quem alcançar a rede do Docker. No compose da trilhaB a porta dela não é publicada.
- Token de 8 horas sem revogação: um token roubado vale até vencer.
