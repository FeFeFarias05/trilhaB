# 001 — Autenticação, RBAC por regional e lista de exceções (trilhaB)

Status: aprovada.

## Por quê

O desafio pede um BFF seguro e multi-tenant, com Guards RBAC garantindo isolamento estrito entre regionais. Hoje a trilhaA não tem login e o filtro de regional é escolhido por quem chama. Esta spec faz a regional vir do usuário autenticado e entrega a primeira tela útil do cockpit.

## Decisões (todas da Fernanda, 2026-12-20)

- Usuários vêm de um seed do BFF e ficam no mesmo PostgreSQL, num esquema próprio `bff`.
- O JWT é emitido pelo próprio BFF. Supabase fica como evolução possível, só citado no `DECISIONS.md`.
- Dois papéis: `AUDITOR` (só a própria regional, pode decidir nas próximas specs) e `GESTOR` (todas as regionais, só leitura).
- O BFF e a trilhaA validam: o BFF emite o JWT e o repassa em cada chamada, e a trilhaA valida a assinatura com o mesmo `JWT_SECRET` e aplica a regional do token por conta própria (spec 003 da trilhaA, que precisa estar pronta antes da Task 2 daqui).
- O cockpit guarda o JWT num cookie `httpOnly` gravado pelo servidor do Next; o navegador nunca lê o token e o Next chama o BFF por trás.
- O token vale 2 horas, sem renovação. Não há revogação antes do vencimento; o encerramento da sessão apaga o cookie.
- Fatia desta spec: login, Guards de papel e regional, lista de exceções e de pendências filtrada pelo token, tela de login e lista no cockpit, testes de isolamento.

## Decisões de implementação (minhas, a Fernanda pode trocar)

- Senhas com bcrypt (`bcryptjs`, sem módulo nativo, para o build do container).
- Erro de login único e genérico ("credenciais inválidas"), igual para e-mail inexistente e senha errada.
- Limite de tentativas no `POST /auth/login`: 10 por minuto por IP e e-mail no BFF. Pelo cockpit, sem proxy confiável, o BFF vê só o IP do contêiner web, então na prática o limite é por e-mail: permite bloquear um e-mail conhecido por 1 minuto e não limita varredura de muitos e-mails. Com `TRUST_PROXY_HEADERS=true` atrás de proxy confiável, o web envia o último salto de `X-Forwarded-For` (sem proxy, o cabeçalho é forjável).
- Usuários do seed: auditor Sul, auditor Sudeste, auditor Nordeste, e um gestor. As regionais são as que existem no seed da trilhaA: `Sul`, `Sudeste`, `Nordeste`. A senha de teste vem de `SEED_PASSWORD` no `.env`, nunca do código.
- Rotas do BFF em inglês, como as do desafio: `POST /auth/login`, `GET /exceptions`, `GET /pendencias`.

## O quê

- BFF: `POST /auth/login` devolve o JWT com `sub`, `papel` e `regional` e expiração de 2 horas (`JWT_EXPIRES_IN`).
- `JWT_SECRET` obrigatório, com no mínimo 32 caracteres, validado na subida.
- `GET /exceptions` e `GET /pendencias` exigem token válido. O auditor sempre recebe só a própria regional: o BFF repassa o token do usuário à trilhaA, que aplica a regional por conta própria (o BFF nunca aceita regional vinda do auditor e não envia `cdRegional` à trilhaA, que responde 400 a ela), e o BFF ainda recusa qualquer item devolvido cujo `cdRegional` difira do do token. O gestor recebe todas e pode filtrar por regional.
- Filtros por contrato aceitos com a mesma validação da trilhaA.
- Cockpit: tela de login, lista de exceções ordenada por gravidade (a ordem vem da trilhaA), linha expansível com a memória de cálculo, aba de pendências, botão de sair.
- Proxy do Next (`proxy.ts`) manda para o login quem não tem cookie.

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
| Papel | token válido cujo papel não é permitido na rota: 403; token com claim de papel desconhecido: 401 | 403 / 401 |
| Seed da trilhaA | 12 exceções, 1 pendência | auditor Sul vê só as da Sul; gestor vê as 12 |

## Fora de escopo

Decisão humana, linha do tempo, workspace lado a lado, streaming, Q&A, renovação de token, revogação, recuperação de senha, CORS aberto, Supabase.

## Riscos conhecidos

- O BFF e a trilhaA compartilham o `JWT_SECRET`; se vazar, quem o tem emite tokens para as duas.
- A porta da trilhaA não é publicada no compose da trilhaB, como camada extra.
- Token de 2 horas sem revogação: um token roubado vale até vencer.
- Limite de login: pelo cockpit é efetivamente por e-mail (o BFF vê o IP do contêiner web), então não contém varredura de muitos e-mails e permite bloquear um e-mail conhecido por 1 minuto; com `TRUST_PROXY_HEADERS=true` o IP vem do último salto de `X-Forwarded-For`, forjável sem proxy confiável.
- O cookie tem `Max-Age` fixo de 7200 e não acompanha `JWT_EXPIRES_IN`; um 401 já leva a `/login?expirou=1`.
