# DECISIONS

Principais decisões da trilhaB (BFF NestJS e cockpit Next.js), com o motivo de cada uma. O detalhe está nas specs em `specs/`.

## Arquitetura

**Dois repositórios, B consome A.** O BFF chama a API da trilhaA por HTTP. Cálculo, saldo e vigência ficam só na trilhaA, que é determinística; o BFF e o cockpit apenas exibem. Um `docker compose up` sobe banco, trilhaA, BFF e web.

**Login mínimo, com usuários de seed.** O desafio pede RBAC com isolamento estrito entre Regionais, e isso exige saber quem chama e de qual regional. O BFF emite o JWT (HS256, 2 horas, com `sub`, `role`, `region`, `iss`, `aud` e `iat`) a partir de quatro usuários de teste criados por seed; não há cadastro nem recuperação de senha, de propósito. Um provedor externo, como o Supabase, seria uma boa opção para autenticação; por causa do tempo e do foco do desafio (RBAC por regional e fluxo de auditoria), mantive o login mínimo emitido pelo próprio BFF, no mesmo Postgres. BFF e trilhaA conferem assinatura, emissor, público e idade máxima.

**Regional em duas camadas.** AUDITOR vê e decide só a própria regional; MANAGER lê todas. A trilhaA filtra pela regional do token, e o BFF confere de novo cada item: se vier de outra regional, responde 502 sem dados (BOLA, OWASP API1). Contrato de outra regional responde 404, igual a um inexistente.

**Sessão em cookie `httpOnly`.** O servidor do Next grava o cookie; o navegador nunca lê o token. Sem renovação nem revogação: expira em 2 horas.

## Fluxo de decisão humana

**Aprovar ou rejeitar com feedback estruturado.** Só o AUDITOR da regional decide. Rejeitar exige um motivo de lista fechada (preço fora da LPU, medição corrigida, aditivo não registrado, erro de cadastro, outro) e um comentário de 10 a 500 caracteres: a lista permite medir por que os alertas são rejeitados.

**Corrigir é reabrir, não editar.** Reabrir exige justificativa e volta o alerta para aberto. O histórico é só de inserção (o banco recusa UPDATE e DELETE) e impede decidir duas vezes ao mesmo tempo. Quem decidiu aparece por e-mail, para responsabilização na trilha de auditoria; decisões automáticas aparecem como "sistema" e "seed". O pedido de análise do MANAGER fica para depois.

## Workspace e IA

**Página própria por alerta.** Linha do tempo com a versão vigente na competência, memória de cálculo, cláusula literal e minuta lado a lado, mais o assistente abaixo. Os dados financeiros carregam primeiro; a minuta chega depois, por streaming (no mock, 5 a 6 s simulados), e a falha da IA não afeta o resto da tela.

**Gemini real chamado pelo BFF, sem mock silencioso.** Com `GEMINI_MODE=mock` a resposta é de demonstração e diz isso. No modo real, falha vira erro na tela: uma resposta inventada é pior que nenhuma. A minuta é rascunho; enviar ao fornecedor é decisão humana.

**Privacidade e injeção.** Antes do envio, CPF, CNPJ, e-mail, CEP, telefone, logradouros e nomes após marcadores viram `[CPF]`, `[NOME]` etc.; a tela mostra a cláusula original. Fatos, dados e perguntas vão entre delimitadores removidos do texto, e a instrução manda tratá-los como dado. O log do assistente guarda só usuário, contrato, resultado e duração, nunca o texto (LGPD).

**Assistente `/contracts/:id/ask` com grounding.** O BFF busca na trilhaA o contexto pronto do contrato (fim efetivo, saldo, eventos aprovados, preços, cláusulas, exceções abertas). A IA só lê, cita a origem e, sem a informação, responde "Não encontrei essa informação nos dados do contrato.". Sugestões não aprovadas não entram, porque ainda não são fatos.

**Limites por minuto.** 20 chamadas por usuário na minuta e no assistente (cada uma custa uma requisição paga, OWASP API4) e 10 no login, contados numa tabela do Postgres somada de forma atômica, então valem para todas as instâncias; se o banco falhar, o pedido é negado. A janela é fixa de 1 minuto: na virada, podem passar até o dobro. Redis (Memorystore) é o padrão de mercado e uma boa opção; não foi usado por custo (a partir de ~US$ 35/mês) já que o Postgres atende este volume.

**Sugestões da IA com aprovação humana.** O auditor aprova, rejeita com motivo ou reabre; nada entra no cálculo sem aprovação.

## Riscos conhecidos

- Segredo do JWT compartilhado entre BFF e trilhaA; evolução: chaves assimétricas (RS256). Sem revogação antes do vencimento.
- O BFF conecta no Postgres como superusuário; o schema `bff` separa, mas não isola `origem` e `audit`. Evolução: papel `bff_app`.
- Mascaramento por regras: nome sem marcador passa. Evolução: NER ou Cloud DLP; com dados reais, Vertex AI.
- Limite de login por IP e e-mail; pelo cockpit sem proxy confiável, vale na prática só por e-mail. `/exceptions` e `/pending-items` sem limite por usuário.
- Falta CSP completa (`script-src` com nonces). `npm audit` aponta 4 altas na CLI do Prisma; a correção é o Prisma 7.
