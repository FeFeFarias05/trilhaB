# Spec 003 — Decisão humana no BFF e no cockpit

Status: aprovada.

## Por quê

O desafio pede, no BFF, o fluxo de decisão humana e, no cockpit, feedback estruturado ao rejeitar alertas. A regra de negócio e a gravação ficam na trilhaA (spec 007); aqui ficam a rota do BFF com os Guards e a tela.

## Decisões (todas da Fernanda, 2026-12-20)

As mesmas da spec 007 da trilhaA: só o AUDITOR da regional decide; rejeitar exige motivo da lista e comentário; revisar é reabrir com justificativa; o pedido de análise do GESTOR fica para depois.

- O histórico mostra o e-mail completo de quem decidiu (sem máscara). Finalidade: identificar o responsável pela decisão na trilha de auditoria; visível só para usuários autenticados da plataforma.

## O quê

### BFF

- `POST /exceptions/:id/decisions` (só AUDITOR; GESTOR recebe 403 no próprio BFF, sem chamar a trilhaA). Valida o corpo com as mesmas regras da trilhaA e repassa com o token do usuário.
  - Repassa 400, 404 e 409 da trilhaA com a mesma mensagem. Qualquer outro erro ou falta de resposta vira 502.
  - Confere que a exceção devolvida é da regional do token; se não for, 502 e não devolve dados.
- `GET /exceptions/:id/decisions` (AUDITOR e GESTOR). Repassa o histórico. Para AUDITOR, confere a regional como acima.
- Nas duas rotas, o BFF troca o `decisor` (id do usuário) pelo e-mail do usuário na tabela `bff.usuarios`. Se o usuário não existir mais, `decisor` vem `null`.
- `GET /exceptions` passa a repassar `obsoleta`.

### Cockpit

- Na lista de exceções, para AUDITOR:
  - `ABERTA`: botões **Aprovar** e **Rejeitar**.
  - `APROVADA` ou `REJEITADA`: botão **Reabrir**.
- Aprovar abre um formulário curto com comentário opcional. Rejeitar abre um formulário com select de motivo e comentário obrigatório. Reabrir abre um formulário com comentário obrigatório. Os limites de tamanho aparecem na tela.
- O formulário avisa: "não escreva dados pessoais no comentário".
- Cada exceção tem um botão **Histórico** que mostra as decisões (ação, quem decidiu, motivo, comentário, data).
- Exceção com `obsoleta = true` mostra o selo "não detectada na última auditoria".
- 409: mensagem "Este alerta mudou desde que você abriu. A lista foi atualizada." e a lista é recarregada.
- GESTOR vê a lista e o histórico, sem botões de decisão.
- Acessibilidade: formulários com rótulos, foco vai para o formulário ao abrir e volta ao botão ao fechar, erros anunciados com `role="alert"`, tudo operável por teclado.

## Fora do escopo

Pedido de análise pelo GESTOR, decisão em lote, linha do tempo do contrato, workspace lado a lado.

## Aceite

- BFF: testes para cada caminho (201 repassado, 400 local, 403 do GESTOR sem chamar a trilhaA, 400/404/409 repassados, 502 por regional diferente e por erro da trilhaA).
- Web: testes dos formulários (validação de tamanho, motivo obrigatório ao rejeitar, botões certos por status e por papel, mensagem do 409).
