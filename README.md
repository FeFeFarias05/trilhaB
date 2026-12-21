# Trilha B: cockpit de auditoria contratual

Cockpit em Next.js com BFF em NestJS, que consome a API do repositório [`trilhaA`](https://github.com/FeFeFarias05/trilhaA) por HTTP.

```
web -> bff -> trilhaA API -> db
```

## Passo a passo (do zero até o cockpit)

Para quem vai avaliar: este é o caminho completo. A trilhaB **depende da trilhaA** ([repositório](https://github.com/FeFeFarias05/trilhaA)) porque cálculo, saldo e vigência dos contratos ficam só na API dela, que é determinística; o BFF e o cockpit apenas exibem esses resultados. Por isso o compose desta pasta constrói a API da trilhaA a partir da pasta irmã `../trilhaA`, e os dois repositórios precisam estar lado a lado. A trilhaA também roda sozinha (ver o README dela).

**Antes de começar:** Git, Docker com Compose v2 (Docker Desktop serve) e `openssl`. As portas 3000 e 3002 precisam estar livres. Os dois repositórios são privados: é preciso ter acesso aos dois.

**1. Clonar os dois lado a lado**

```bash
mkdir desafio && cd desafio
git clone https://github.com/FeFeFarias05/trilhaA.git
git clone https://github.com/FeFeFarias05/trilhaB.git
cd trilhaB
```

**2. Criar o `.env`.** O arquivo `.env` não vem no repositório (guarda segredos). Crie o seu a partir do exemplo e preencha os três segredos sem exibi-los:

```bash
cp .env.example .env
sed -i.bak "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
sed -i.bak "s/^SEED_PASSWORD=.*/SEED_PASSWORD=$(openssl rand -hex 8)/" .env
sed -i.bak "s/^APP_DB_PASSWORD=.*/APP_DB_PASSWORD=$(openssl rand -hex 16)/" .env && rm .env.bak
```

A senha dos usuários de teste não é fixa: é o valor de `SEED_PASSWORD` que você gerou no seu `.env`. Para ver no terminal: `grep SEED_PASSWORD .env`. Ao rodar a trilhaB, vale **só o `.env` da trilhaB**: o `.env.example` da trilhaA serve apenas para rodá-la sozinha.

**3. Escolher o modo da IA (Gemini).** É a única decisão que muda o comportamento. Em `.env`:

| Modo | Como | O que acontece |
| --- | --- | --- |
| **Mock** (padrão) | `GEMINI_MODE=mock`, sem chave | Funciona sem internet e sem conta. A minuta e as respostas do assistente são montadas com os dados do contrato e chegam aos poucos em 5 a 6 s; a extração dos documentos usa um leitor de padrões. Resultado repetível. |
| **Real** | `GEMINI_MODE=real` e `GEMINI_API_KEY=<sua chave>` | Chama o Gemini de verdade (`GEMINI_MODEL`, padrão `gemini-3.5-flash-lite`). A chave vem do Google AI Studio e fica só no `.env`, que nunca vai para o Git. O plano gratuito pode usar o conteúdo para treino: os contratos do seed são fictícios. Se o Gemini falhar, a tela mostra erro ou "[resposta interrompida]" (nunca um texto falso no lugar da IA); basta tentar de novo. Limite de 20 pedidos por minuto nas rotas de IA. |

Sem saber qual escolher, deixe `mock`: dá para ver tudo o que o cockpit faz.

**4. Subir tudo**

```bash
docker compose up --build
```

Na primeira vez leva alguns minutos. Quando `docker compose ps` mostrar os quatro serviços `healthy`, abra http://localhost:3000.

**5. Entrar.** Use um destes e-mails com a senha do `SEED_PASSWORD`:

| E-mail | Vê |
| --- | --- |
| auditor.sul@trilha.test | só a regional Sul (4 exceções) |
| auditor.nordeste@trilha.test | só a Nordeste (7 exceções e 1 sugestão da IA) |
| auditor.sudeste@trilha.test | só a Sudeste (1 exceção) |
| gestor@trilha.test | todas as regionais, somente leitura (12 exceções) |

**6. Roteiro de 5 minutos**

1. Como `auditor.sul`: abra a exceção **E3 · Saldo do contrato estourado (C-009)**. O valor, a linha do tempo, a memória de cálculo e a cláusula literal aparecem na hora; a minuta de notificação chega aos poucos, sem bloquear o resto.
2. Clique em **Rejeitar**: o motivo é estruturado (lista) e o comentário tem de 10 a 500 caracteres. Em **Histórico** ficam as decisões.
3. Em **Perguntar sobre o contrato**, use uma das perguntas sugeridas.
4. Tente abrir `http://localhost:3000/exceptions/3`: exceção de outra regional responde "não encontrada", igual a uma que não existe.
5. Saia e entre como `auditor.nordeste`: em **Sugestões da IA** há um evento lido do contrato C-006 esperando aprovação; só vale no cálculo depois que o auditor aprova.
6. Entre como `gestor`: vê as 12 exceções e a pendência do C-013, mas não decide.

**7. Parar e limpar**

```bash
docker compose down        # para, mantém os dados
docker compose down -v     # para e apaga o banco (volta ao estado inicial)
```

**Problemas comuns**

- `unable to prepare context ... ../trilhaA`: a trilhaA não está ao lado; refaça o passo 1.
- O bff ou a a-api reinicia: algum segredo do `.env` ficou com o valor de exemplo ou curto demais. Veja `docker compose logs a-api bff`.
- Porta ocupada: pare o que usa a 3000 ou a 3002.
- Mudou a senha dos usuários: rode `docker compose down -v` e suba de novo.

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

O `.env.example` traz valores de exemplo inválidos de propósito (`JWT_SECRET`, `SEED_PASSWORD`, `APP_DB_PASSWORD`): se você subir sem trocá-los, o compose inicia, mas a a-api e o bff falham na validação e o erro aparece nos logs (`docker compose logs a-api bff`). Para preencher sem exibir os valores:

```bash
sed -i.bak "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
sed -i.bak "s/^SEED_PASSWORD=.*/SEED_PASSWORD=$(openssl rand -hex 8)/" .env
sed -i.bak "s/^APP_DB_PASSWORD=.*/APP_DB_PASSWORD=$(openssl rand -hex 16)/" .env && rm .env.bak
```

O bff não sobe sem `JWT_SECRET` válido (32+ caracteres). `SEED_PASSWORD` tem 16 caracteres e `APP_DB_PASSWORD` 32 hexadecimais.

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
| gestor@trilha.test | MANAGER | sem regional |

```bash
curl -X POST http://localhost:3002/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"auditor.sul@trilha.test","password":"<SEED_PASSWORD>"}'
```

A resposta é `{ "accessToken": "..." }`. Envie o token em `Authorization: Bearer <token>`. O token é um JWT HS256 com `iss` `trilha-bff`, `aud` `["trilha-bff","trilha-a-api"]`, `iat` e `exp`. O bff exige `iss`, `aud` com `trilha-bff` e `iat` (no máximo 60 s no futuro) e recusa token com mais de 2 horas desde o `iat`, mesmo com `exp` no futuro. A API da trilhaA valida o mesmo token com `aud` `trilha-a-api`. O login aceita 10 tentativas por minuto por IP e e-mail, contadas no Postgres (tabela `bff.rate_limit`) e válidas para todas as instâncias do bff; acima disso responde 429 (veja o limite na prática pelo cockpit em Riscos conhecidos). Só `GET /health` é público.

O bff confia no cabeçalho `X-Forwarded-For` enviado pelo servidor Next para limitar o login por IP e e-mail, por isso a porta 3002 é publicada só em `127.0.0.1`.

## Exceções e pendências

Duas rotas, ambas exigem `Authorization: Bearer <token>` de qualquer papel (sem token ou com token inválido: 401). O bff repassa o token do usuário para a API da trilhaA, que também o valida e aplica a regional por conta própria.

| Rota | Filtros opcionais |
| --- | --- |
| `GET /exceptions` | `contractCode`, `regionCode` |
| `GET /pending-items` | `contractCode`, `regionCode` |

Os filtros aceitam só `^[A-Za-z0-9_-]{1,30}$`; formato inválido responde 400.

- **Auditor:** enxerga só a regional do próprio token. Enviar `regionCode` responde 400 (nunca é aceito) e a API não é chamada. O bff pede à API só com `contractCode`. Como defesa em profundidade ativa, se qualquer item da resposta tiver `regionCode` ausente ou diferente da regional do token, o bff responde 502 e não devolve dados.
- **Gestor:** enxerga todas as regionais e pode filtrar por `regionCode` e `contractCode`.
- **Resposta:** os itens da API, como recebidos e na mesma ordem.
- **502:** falha de rede, timeout (5 s), resposta não 2xx da API (incluindo 401, 403 e 400), ou corpo inesperado respondem 502 com a mensagem fixa `serviço de auditoria indisponível`, sem detalhe, URL ou token da API.

```bash
TOKEN=<accessToken do login>
curl -H "Authorization: Bearer $TOKEN" http://localhost:3002/exceptions
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:3002/exceptions?contractCode=C-002'
curl -H "Authorization: Bearer $TOKEN" http://localhost:3002/pending-items
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:3002/pending-items?regionCode=Sudeste'
```

O último exemplo só vale para o gestor; com token de auditor responde 400.

## Decisão humana

Só o AUDITOR decide, e só alertas da própria regional; o MANAGER (gestor) lê o histórico. Rejeitar exige um motivo da lista e um comentário de 10 a 500 caracteres. Para mudar uma decisão, o auditor reabre o alerta com justificativa e alguém decide de novo. Regras completas na spec 007 da trilhaA.

| Rota do BFF | Papel | O que faz |
|-------------|-------|-----------|
| `POST /exceptions/:id/decisions` | AUDITOR | `{ action, expectedStatus, reason?, comment? }`, com `action` `APPROVE`, `REJECT` ou `REOPEN` |
| `GET /exceptions/:id/decisions` | AUDITOR, MANAGER | Histórico: ação, e-mail de quem decidiu, motivo, comentário e data de cada decisão |

| Código | Quando | O que o cockpit mostra |
|--------|--------|------------------------|
| 201 | Decisão gravada | "Decisão registrada." e a lista é atualizada |
| 400 | Corpo inválido: ação, status ou motivo fora da lista, motivo faltando ao rejeitar, comentário fora do tamanho | A mensagem, dentro do formulário |
| 401 | Sem token ou token vencido | Volta para o login |
| 403 | MANAGER tentando decidir (o BFF nem chama a trilhaA) ou POST de outra origem no cockpit | Os botões não aparecem para o MANAGER |
| 404 | Alerta inexistente ou de outra regional (mesma resposta, para não revelar que existe) | "Este alerta não existe mais." e a lista é atualizada |
| 409 | Alguém decidiu antes (`expectedStatus` desatualizado) | "Este alerta mudou desde que você abriu." e a lista é atualizada |
| 413 / 415 | Corpo acima de 4 KB ou sem JSON (rota interna do cockpit) | Mensagem de erro no formulário |
| 502 | trilhaA fora do ar, resposta fora do formato ou alerta de outra regional na resposta | Mensagem de erro no formulário |

A trilhaA guarda o id de quem decidiu; o BFF troca esse id pelo e-mail do usuário (`decider`, ou `null` se o usuário não existir mais). Finalidade: identificar o responsável pela decisão; só usuários autenticados veem.

## Workspace do alerta e minuta por IA

- `GET /exceptions/:id/workspace` (AUDITOR da regional e MANAGER): repassa o workspace da trilhaA (exceção, competência, linha do tempo com o que vale na competência e cláusula literal).
- `GET /exceptions/:id/draft`: minuta de notificação em `text/plain`, enviada aos pedaços. Começa sempre com "RASCUNHO GERADO POR IA — revisar antes de enviar." O BFF busca o workspace na trilhaA e monta o prompt só com código, contrato, data, valores, memória de cálculo e cláusula; nada de e-mail, nome ou regional do usuário. CPF, CNPJ, e-mail e telefone que aparecerem na cláusula ou na memória são trocados por `[CPF]`, `[CNPJ]`, `[E-MAIL]` e `[TELEFONE]` antes do envio.
- No cockpit, o link **Abrir** da lista leva a `/exceptions/[id]`: cabeçalho com as decisões, linha do tempo e três colunas (memória, cláusula, minuta). Os números chegam renderizados no servidor; a minuta carrega depois, aos poucos, e ganha o botão **Copiar**.

### Ver a minuta com IA real

Sem mudar nada, a stack sobe com `GEMINI_MODE=mock`: a minuta chega aos poucos em 5 a 6 s, sem chave e sem chamar o Google. Para ver a minuta gerada pelo Gemini:

1. Crie uma chave em https://aistudio.google.com/apikey.
2. No `.env`, preencha `GEMINI_API_KEY` e troque para `GEMINI_MODE=real`.
3. Reinicie só o BFF: `docker compose up -d bff`.

No modo `real`, se o Gemini falhar, a tela mostra um erro; o texto fixo do mock nunca entra no lugar da IA.

| Variável | Padrão | Efeito |
|----------|--------|--------|
| `GEMINI_MODE` | `mock` | `mock`: modelo fixo enviado em pedaços por 5 a 6 s. `real`: chama o Gemini. |
| `GEMINI_API_KEY` | vazio | Obrigatória com `real`; sem ela o BFF não sobe. Fica só no `.env`. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Modelo do Gemini. |

| Situação | Resultado |
|----------|-----------|
| Gemini falha ou vem vazio antes do primeiro pedaço (modo `real`) | 502, a tela mostra "Não foi possível gerar a minuta agora"; o log guarda só o status HTTP. O mock nunca entra no lugar da IA |
| Gemini falha no meio | O texto termina com "[minuta interrompida]" |
| Usuário fecha a página | A chamada ao Gemini é cancelada |
| Alerta de outra regional | 404 da trilhaA ou 502 do BFF, sem minuta |
| Mais de 20 minutas por minuto do mesmo usuário (contadas no Postgres, tabela `bff.rate_limit`) | 429, e a tela pede para aguardar um minuto |

## Sugestões da IA

A trilhaA lê os documentos do GED (com o Gemini ou, em `GEMINI_MODE=mock`, com um leitor de padrões) e transforma o que encontra em sugestões de eventos: suspensão, prorrogação, encerramento antecipado e aditivo de valor. Uma sugestão só entra no cálculo depois que um auditor aprova.

A aba **Sugestões da IA** do cockpit mostra, para cada sugestão, o tipo com as datas ou o valor, o contrato, o trecho literal do documento com o nome do arquivo e a origem ("Gemini (modelo)" ou "Leitor de padrões, sem IA"). "Esperando decisão" lista as pendentes; "Já decididas", as aprovadas e rejeitadas.

- **Aprovar** pede confirmação e explica a consequência; a auditoria do contrato é refeita na hora.
- **Rejeitar** exige o motivo; o comentário é opcional.
- **Reabrir** (em Já decididas) exige justificativa de 10 a 500 caracteres e devolve a sugestão para Esperando decisão; se ela estava aprovada, a auditoria do contrato é refeita.
- Documentos que a IA não conseguiu ler depois de 3 tentativas aparecem num aviso no topo, com **Tentar de novo**.
- Só o AUDITOR da regional decide; o MANAGER vê tudo sem botões.

| Rota do BFF | Quem | Repassa para a trilhaA |
|-------------|------|------------------------|
| `GET /suggestions?state=PENDING\|DECIDED` | AUDITOR, MANAGER | `GET /suggestions?state=...` |
| `POST /suggestions/:id/decision` | AUDITOR | `POST /suggestions/:id/decision` (`APPROVE`, `REJECT`, `REOPEN`) |
| `GET /suggestions/:id/decisions` | AUDITOR, MANAGER | `GET /suggestions/:id/decisions` (com a regional, conferida pelo BFF) |
| `GET /extraction/failures` | AUDITOR, MANAGER | `GET /extraction/failures` |
| `POST /extraction/documents/:attachmentId/retry` | AUDITOR | `POST /extraction/documents/:attachmentId/retry` |

Como nas outras listas, um item de outra regional vindo da trilhaA vira 502 para o AUDITOR. O BFF troca o id de quem decidiu pelo e-mail.

## Linha do tempo do contrato

`GET /contracts/:id/timeline` (AUDITOR da regional e MANAGER), com `:id` igual ao código do contrato. Usa o mesmo contexto da trilhaA e a mesma conferência de regional do assistente (404 repassado para contrato de outra regional; 502 se a trilhaA devolver outra regional). Devolve o contrato (início, fim original e fim efetivo), os eventos aprovados em ordem de data, as versões de preço agrupadas por item e a lista `truncated`. Não traz cláusulas, exceções nem saldo, que têm rotas próprias.

## Assistente de perguntas sobre o contrato

`POST /contracts/:id/ask` (AUDITOR da regional e MANAGER), com `:id` igual ao código do contrato e corpo `{ "question": "..." }` de 3 a 500 caracteres.

- O BFF busca o contexto em `GET /contracts/:contractCode/context` da trilhaA: vigência, saldo, eventos aprovados, preços, cláusulas e exceções abertas. Ele confere a regional (502 se vier de outra) e manda ao Gemini a pergunta e os dados mascarados, entre delimitadores.
- A resposta chega por streaming (`text/plain`), começa com o aviso de que foi gerada por IA e cita a origem de cada afirmação. Sem a informação nos dados, a IA responde "Não encontrei essa informação nos dados do contrato.".
- `GEMINI_MODE=mock` responde com uma demonstração montada com os dados, em 5 a 6 s. Em modo real, falha antes do primeiro pedaço vira 502 "assistente indisponível".
- Limite de 20 perguntas por minuto por usuário (429), contado no Postgres (tabela `bff.rate_limit`) e válido para todas as instâncias.
- O log registra usuário, papel, contrato, resultado (`ok`, `error`, `cancelled`) e duração. O texto da pergunta e da resposta não é guardado.
- No cockpit, o bloco "Perguntar sobre o contrato" fica na página do alerta, com contador, botão Parar e resposta anunciada ao leitor de tela.

## Cockpit (web)

Com a stack no ar, abra http://localhost:3000. Quem não tem sessão é levado a `/login`; quem já tem sessão e abre `/login` volta para `/`. Entre com um dos quatro usuários da tabela acima, usando `SEED_PASSWORD` como senha.

- A tela inicial lista as exceções na ordem recebida do bff, com a memória de cálculo em cada linha (expandir com Enter ou espaço). A aba Pendências (`/?tab=pending-items`) lista os movimentos sem preço vigente e a aba Sugestões da IA fica em `/?tab=suggestions`. O botão Sair apaga a sessão.
- O auditor vê só a própria regional e o gestor vê todas; quem decide isso é o bff (e a trilhaA), nunca o navegador.
- O navegador só fala com o Next. O Next chama o bff pela rede do compose (`BFF_URL=http://bff:3002`); a porta 3002 existe só para depuração e fica em `127.0.0.1`.
- O token fica no cookie `trilha_token` (`httpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=7200`) e nunca é devolvido no corpo de nenhuma resposta. Token vencido (401 do bff) leva a `/login?expired=1`, que apaga o cookie.
- O cabeçalho mostra papel e regional lendo o payload do JWT do cookie **sem verificar a assinatura**, só para exibição. A autoridade é sempre o bff: um token adulterado só muda o texto do cabeçalho e é recusado em toda chamada de dados.

| Variável | Descrição |
| --- | --- |
| `BFF_URL` | URL interna do bff, só no servidor Next. Obrigatória: sem ela o servidor não sobe e o login responde erro. O compose já define `http://bff:3002`. |
| `COOKIE_SECURE` | Em produção o cookie é `Secure`, a menos que seja `false`. O compose usa `false` por padrão porque a demonstração roda em `http://localhost`; atrás de HTTPS, defina `true`. |
| `TRUST_PROXY_HEADERS` | Padrão `false`. Com `true`, o login envia ao bff o último IP de `X-Forwarded-For` (ou `X-Real-IP`) como `X-Forwarded-For`. Só ative atrás de um proxy confiável que sobrescreva o cabeçalho. |

Testes do web:

```bash
cd apps/web
npm install
npm test
```

## trilhaA

O repositório da trilhaA é privado de propósito. Por padrão `A_BUILD_CONTEXT=../trilhaA` aponta para uma pasta irmã deste repositório, então clone-a lado a lado com este repositório (pastas `trilhaA/` e `trilhaB/` no mesmo diretório) antes de subir o compose:

```bash
git clone --branch develop https://github.com/FeFeFarias05/trilhaA.git ../trilhaA
```

Quem avalia precisa de acesso a esse repositório privado ou de um checkout da trilhaA nessa pasta irmã.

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

- O limite de login do bff é de 10 por minuto por IP e e-mail. Os route handlers do Next 16 não expõem o IP do socket, então por padrão o login não envia `X-Forwarded-For` e o bff enxerga o IP do contêiner web: todos os usuários compartilham o mesmo IP e o limite passa a valer só por e-mail: dá para bloquear um e-mail conhecido por 1 minuto e não há limite para varredura de muitos e-mails. Com `TRUST_PROXY_HEADERS=true` o web usa o IP que o proxy confiável acrescentou ao `X-Forwarded-For` (o último item); o cabeçalho do cliente nunca é repassado às cegas, e valor que não seja IP é descartado. Sem proxy confiável na frente, esse cabeçalho é forjável: não ative.
- Qualquer implantação fora de `localhost` precisa de HTTPS e `COOKIE_SECURE=true`. O compose publica o web só em `127.0.0.1:3000`; para expor, ponha um proxy TLS na frente. Atrás de proxy TLS que reescreve o `Host`, a checagem de origem do login e do logout compara `Origin` com o `Host` recebido e responde 403 se divergirem (falha segura): o proxy deve repassar o `Host` original.
- O `Max-Age` do cookie é fixo em 7200 e não acompanha `JWT_EXPIRES_IN`; token vencido dentro do cookie recebe 401 do bff e leva a `/login?expired=1`.
- O login e o logout recusam requisições de outra origem (403) e o Next envia `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e uma CSP só com `frame-ancestors`, `base-uri`, `form-action` e `object-src`. Uma CSP completa com `script-src` e nonces está planejada, não feita.
- Com `COOKIE_SECURE=false` o cookie de sessão trafega sem `Secure`. Use só em demonstração local.
- O cockpit não verifica a assinatura do JWT que mostra no cabeçalho (só exibição).
- A sessão de 2 horas não renova: ao vencer, o usuário é levado ao login.
- O bff conecta no Postgres como superusuário, e o schema `bff` separa mas não isola os dados de `origem` e `audit`. Futuro: papel dedicado `bff_app` com `REVOKE` nos demais schemas.
- `npm audit` aponta 4 vulnerabilidades altas pela CLI do prisma (`deepmerge-ts`, `effect`), só em tempo de migração/configuração. A correção é o prisma 7. Resultado de `npm audit --omit=dev` em 2026-12-20: `apps/web` 0 vulnerabilidades; `apps/bff` as mesmas 4 altas (a CLI do prisma está nas dependências de produção, então `--omit=dev` não as retira).
- O segredo do JWT é compartilhado com a API (HS256 simétrico); `iss`, `aud` e `iat` já são emitidos e verificados.
- Tokens de 2 horas não têm revogação.
- `/exceptions` e `/pending-items` não têm limite de requisições por usuário.
- A resposta da trilhaA não tem limite de bytes no bff (a trilhaA limita a 500 itens).
- A memória de cálculo nunca deve conter dado pessoal (CPF/CNPJ de pessoa física, nome de fornecedor); se passar a conter, a trilhaA precisará minimizá-lo.
