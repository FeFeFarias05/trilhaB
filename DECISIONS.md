# DECISIONS

**Rascunho para revisão.** Texto montado só a partir de `specs/000-ambiente`, `specs/001-autenticacao-excecoes` e do `README.md`. A Fernanda revisa e edita antes da entrega.

## Decisões

**JWT emitido pelo BFF (HS256).** O próprio BFF NestJS emite o token no `POST /auth/login`, com `sub`, `papel` e `regional`, validade de 2 horas (`JWT_EXPIRES_IN`) e `JWT_SECRET` de 32+ caracteres. O Supabase foi considerado e ficou de fora do escopo da spec 001: aparece só como evolução possível. A spec não registra outro motivo além de manter a emissão no BFF e tudo no mesmo Postgres do compose; se houver um motivo mais forte, a Fernanda acrescenta aqui.

**Usuários no mesmo Postgres, schema `bff`.** O seed do BFF cria 3 auditores (Sul, Sudeste, Nordeste) e 1 gestor, é idempotente e nunca sobrescreve usuário existente. Senhas com bcrypt (`bcryptjs`); a senha dos usuários de teste vem de `SEED_PASSWORD`. O seed é só para dev/demo.

**Dois papéis.** `AUDITOR` enxerga só a própria regional; `GESTOR` enxerga todas, em leitura.

**BFF e trilhaA validam o mesmo JWT.** O BFF repassa o token do usuário em cada chamada e a trilhaA valida a assinatura com o mesmo `JWT_SECRET`, aplicando a regional do token por conta própria. Defesa em duas camadas.

**Regional garantida na trilhaA e conferida no BFF.** O auditor nunca envia `cdRegional` (400) e o BFF não o repassa à trilhaA. Se qualquer item devolvido tiver regional ausente ou diferente da do token, o BFF responde 502 e não devolve dados.

**Token de 2 horas, sem renovação nem revogação.** O encerramento da sessão apaga o cookie; um token roubado vale até vencer.

**Cookie `httpOnly` gravado pelo servidor do Next.** O navegador nunca lê o token. Os route handlers `POST /api/login` e `POST /api/logout` chamam o BFF por trás e gravam ou apagam o cookie (`SameSite=Lax`, `Path=/`, `Max-Age` 7200, `Secure` em produção salvo `COOKIE_SECURE=false`). O `proxy.ts` do Next manda para `/login` quem não tem cookie.

**Erro de login genérico.** "credenciais inválidas" é igual para e-mail inexistente e senha errada.

**Limite de login.** 10 por minuto por IP e e-mail no BFF. Pelo cockpit, sem proxy confiável, o BFF vê só o IP do contêiner web, então na prática o limite é por e-mail: permite bloquear um e-mail conhecido por 1 minuto e não limita varredura de muitos e-mails. Com `TRUST_PROXY_HEADERS=true` atrás de proxy confiável, usa o último salto de `X-Forwarded-For`; sem proxy, esse cabeçalho é forjável.

## Riscos conhecidos

- O segredo do JWT é compartilhado entre BFF e trilhaA e os tokens não têm `iss`/`aud` (planejado). Se o segredo vazar, quem o tem emite tokens para os dois.
- O BFF conecta no Postgres como superusuário; o schema `bff` separa mas não isola `origem` e `auditoria`. Futuro: papel `bff_app` com `REVOKE`.
- A memória de cálculo não deve conter dado pessoal (CPF/CNPJ de pessoa física, nome de fornecedor); se passar a conter, a trilhaA precisará minimizá-lo.
- `/exceptions` e `/pendencias` não têm limite de requisições por usuário.
- A resposta da trilhaA não tem limite de bytes no BFF (a trilhaA limita a 500 itens).
- Mascaramento antes do Gemini é por regras: CPF, CNPJ, e-mail, CEP, telefone, logradouros e nomes depois de marcadores ("assinado por", "Sr.", "fiscal" etc.). Nome sem marcador passa; o próximo passo seria NER ou Cloud DLP.
- Sem revogação de token antes do vencimento.
- O cabeçalho do cockpit lê o JWT sem verificar a assinatura (só exibição); a autoridade é o BFF.
- Falta CSP completa (`script-src` com nonces); hoje o Next envia só `frame-ancestors`, `base-uri`, `form-action` e `object-src`.
- `npm audit` do BFF aponta 4 vulnerabilidades altas ligadas à CLI do prisma; correção é o prisma 7.
