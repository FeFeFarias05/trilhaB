# DECISIONS

Principais decisões da trilhaB (BFF NestJS e cockpit Next.js), com o motivo de cada uma. O detalhe está nas specs em `specs/`.

## Arquitetura

**Dois repositórios, B consome A.** O BFF chama a API da trilhaA por HTTP (`A_API_URL`). Cálculo, saldo e vigência ficam só na trilhaA, que é determinística; o BFF e o cockpit apenas exibem. Um único `docker compose up` sobe banco, trilhaA, BFF e web.

**JWT emitido pelo BFF, validado nas duas pontas.** Um provedor externo (Supabase) foi descartado: o desafio pede RBAC por regional no BFF, e emitir o token ali mantém tudo no mesmo Postgres. O token (HS256, 2 horas) leva `sub`, `papel`, `regional`, `iss`, `aud` e `iat`. BFF e trilhaA conferem assinatura, emissor, público e idade máxima.

**Papéis e regional em duas camadas.** AUDITOR vê e decide só a própria regional; GESTOR lê todas. A trilhaA filtra pela regional do token, e o BFF confere de novo cada item devolvido: se vier de outra regional, responde 502 sem dados (defesa contra BOLA, OWASP API1).

**Sessão em cookie `httpOnly`.** O servidor do Next grava o cookie; o navegador nunca lê o token. Sem renovação nem revogação: o token expira em 2 horas.

## Fluxo de decisão humana

**Aprovar ou rejeitar com feedback estruturado.** Só o AUDITOR da regional decide. Rejeitar exige um motivo de uma lista fechada (preço negociado fora da LPU, medição corrigida em campo, aditivo não registrado, erro de cadastro na origem, outro) e um comentário de 10 a 500 caracteres. A lista permite medir por que os alertas são rejeitados; o comentário guarda o contexto.

**Corrigir é reabrir, não editar.** Uma decisão nunca é sobrescrita: reabrir exige justificativa e volta o alerta para aberto. O histórico é só de inserção (o banco recusa UPDATE e DELETE), e o banco também impede decidir duas vezes ao mesmo tempo.

**Quem decidiu aparece por e-mail completo.** Finalidade: responsabilização na trilha de auditoria, visível só para usuários autenticados. Decisões automáticas aparecem como "sistema" e "seed".

**Pedido de análise do GESTOR fica para depois.** Hoje o gestor só lê.

## Workspace e IA

**Página própria por alerta.** Linha do tempo com a versão vigente na competência, memória de cálculo, cláusula literal e minuta lado a lado, mais o assistente de perguntas abaixo.

**Dados financeiros nunca esperam a IA.** A página carrega os dados da trilhaA primeiro; a minuta chega depois, por streaming (no modo mock, 5 a 6 s simulados). Falha da IA não afeta o resto da tela.

**Gemini real chamado pelo BFF, sem mock silencioso.** Com `GEMINI_MODE=mock` a resposta é de demonstração e diz isso. Em modo real, falha do Gemini vira erro na tela: num sistema real, uma resposta inventada é pior que nenhuma.

**Mascaramento antes de enviar.** CPF, CNPJ, e-mail, CEP, telefone, logradouros e nomes depois de marcadores ("assinado por", "Sr.", "fiscal") viram marcadores como `[CPF]` e `[NOME]`. A tela continua mostrando a cláusula original para o auditor conferir.

**Proteção contra injeção de instruções.** Fatos, dados e perguntas vão entre delimitadores, que são removidos do texto antes, e a instrução manda tratá-los como dado.

**Minuta é rascunho.** Começa com o aviso de rascunho gerado por IA; enviar ao fornecedor é decisão humana.

**Assistente `/contracts/:id/ask` com grounding.** O BFF busca na trilhaA o contexto pronto do contrato (fim efetivo, saldo, eventos aprovados, preços, cláusulas, exceções abertas). A IA só lê, cita a origem de cada afirmação e, sem a informação, responde "Não encontrei essa informação nos dados do contrato.". Sugestões não aprovadas não entram, porque ainda não são fatos. Fica num bloco da página do alerta, perto das fontes que cita.

**Registro só de metadados.** O log do assistente guarda usuário, contrato, resultado e duração, nunca o texto da pergunta ou da resposta (minimização, LGPD).

**Limite de 20 chamadas por minuto por usuário** na minuta e no assistente: cada chamada custa uma requisição paga, e uso normal nunca chega a isso (OWASP API4).

**Limite compartilhado no Postgres.** Os limites (20/min por usuário na IA, 10/min no login) contam numa tabela do BFF somada de forma atômica, então valem para todas as instâncias juntas; se o banco falhar, o pedido é negado. A janela é fixa de 1 minuto, então na virada do minuto podem passar até o dobro do limite. Redis (Memorystore) é o padrão de mercado para esse contador e uma boa opção. Não foi usado por custo (a partir de ~US$ 35/mês mais conector de rede), já que o Postgres atende este volume.

**Sugestões da IA com aprovação humana.** A aba "Sugestões da IA" mostra os eventos extraídos pela trilhaA com o trecho citado. O auditor aprova, rejeita com motivo ou reabre com justificativa; nada entra no cálculo sem aprovação.

## Riscos conhecidos

- O segredo do JWT é compartilhado entre BFF e trilhaA. Se vazar, quem o tem emite tokens para os dois. Evolução: chaves assimétricas (RS256).
- O BFF conecta no Postgres como superusuário; o schema `bff` separa, mas não isola `origem` e `auditoria`. Evolução: papel `bff_app` com `REVOKE`.
- Mascaramento por regras: nome sem marcador passa. Evolução: NER ou Cloud DLP. Com dados reais, usar a Vertex AI, que não usa os dados para treino.
- Limite de login por IP e e-mail; pelo cockpit sem proxy confiável, vale na prática só por e-mail.
- `/exceptions` e `/pendencias` não têm limite por usuário.
- Sem revogação de token antes do vencimento.
- Falta CSP completa (`script-src` com nonces).
- `npm audit` aponta 4 vulnerabilidades altas na CLI do Prisma; a correção é o Prisma 7.
