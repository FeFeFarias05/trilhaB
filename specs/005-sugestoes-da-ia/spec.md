# Spec 005 — Aba "Sugestões da IA" no cockpit

Status: aprovada (2026-12-20), com a emenda do reabrir aprovada no mesmo dia.

## Por quê

A trilhaA passou a extrair eventos dos documentos do GED (spec 009 da trilhaA). Eles entram como sugestões e só valem depois que um auditor aprova. Uma sugestão ainda não aprovada não gera alerta, então o auditor precisa de um lugar próprio para vê-la. Isso atende ao "fluxo de aprovação humana" e à "transparência no uso de IA" do PDF.

## Decisões da Fernanda (2026-12-20, na spec 009 da trilhaA)

- Rota na trilhaA e aba "Sugestões da IA" no cockpit, com contrato, tipo, datas, trecho literal, arquivo e origem, e os botões Aprovar e Rejeitar. Só o AUDITOR da regional decide; o GESTOR só lê.
- Rejeitar exige motivo da lista; o comentário é opcional, até 500 caracteres. Aprovar é um clique, com comentário opcional.
- Aprovar refaz a auditoria do contrato na hora. A decisão é final.
- Reabrir (spec 009 da trilhaA, emenda de 2026-12-20): "faz o reabrir, que é a melhor forma para o sistema". Igual às exceções: justificativa de 10 a 500 caracteres; a sugestão volta para a lista de pendentes; reabrir uma aprovada refaz a auditoria.
- E-mail de quem decidiu: segue a decisão "E-mail completo" das exceções (spec 003). Finalidade: responsabilização e rastreabilidade da decisão humana sobre a IA; aparece só para AUDITOR da regional e GESTOR, autenticados. Decisores automáticos aparecem como "sistema" e "seed".
- Trecho na tela (revisão, "Keep it unmasked"): mostra o trecho como foi gravado, que já vem mascarado (CPF, CNPJ, e-mail, CEP, telefone) desde a extração; a tela não mascara de novo.
- Regras da decisão no BFF (revisão, "Yes, check in BFF"): como nas exceções, o BFF recusa com 400, sem chamar a trilhaA, rejeitar sem motivo, motivo fora do rejeitar e reabrir sem justificativa de 10 a 500 caracteres.
- Documento que falhou 3 vezes fica parado; a aba mostra quantos falharam e um botão "Tentar de novo" para o AUDITOR da regional.

## O quê

### BFF

- `GET /suggestions?situacao=PENDENTE|DECIDIDA`, `GET /suggestions/:id/decisions` e `GET /extraction/failures` (AUDITOR e GESTOR): repassam as listas da trilhaA, conferindo a regional de cada item para o AUDITOR (502 se vier de outra), como nas outras rotas.
- `POST /suggestions/:id/decision` e `POST /extraction/documents/:idAnexo/retry` (só AUDITOR): repassam para a trilhaA. 400, 404 e 409 são repassados; qualquer outro erro vira 502.
- O `docker-compose.yml` passa `GEMINI_MODEL` também para a `a-api`.

### Cockpit

- Terceira aba **Sugestões da IA**, ao lado de Exceções e Pendências.
- Se houver documentos com falha, um aviso no topo: "2 documentos não puderam ser lidos pela IA", com arquivo, contrato e o botão **Tentar de novo** em cada um (só para o AUDITOR).
- Uma linha por sugestão:
  - contrato e regional;
  - o tipo por extenso e as datas ou o valor ("Suspensão de 10/03/2026 a 20/03/2026");
  - o trecho literal como citação, com o nome do arquivo;
  - a origem ("Gemini (gemini-3.5-flash-lite)" ou "Leitor de padrões, sem IA").
- **Aprovar** pede confirmação e explica a consequência: "Aprovar faz a suspensão valer no cálculo e refaz a auditoria do contrato C-006." Depois disso, a sugestão some da lista e aparece a mensagem "Aprovada. A auditoria do C-006 foi refeita."
- **Rejeitar** abre um formulário com o motivo (lista) e um comentário opcional.
- Um seletor no topo da aba: **Esperando decisão** (padrão) e **Já decididas**. Em Já decididas, cada linha mostra a decisão, quem decidiu, quando, o motivo e o comentário, e o botão **Reabrir** (só AUDITOR), que abre um campo de justificativa e explica: "Reabrir uma sugestão aprovada tira o evento do cálculo e refaz a auditoria do contrato."
- 409 mostra "Outra pessoa já decidiu esta sugestão" e recarrega a lista.
- O GESTOR vê a lista e os avisos, sem botões.
- Lista vazia: "Nenhuma sugestão esperando decisão."
- Acessibilidade: a região de mensagens fica sempre montada com `role="status"`; o foco vai para a mensagem depois de decidir; os botões são acessíveis por teclado.

## Fora do escopo

Linha do tempo completa de decisões de cada sugestão na tela (a rota existe no BFF) e editar uma sugestão antes de aprovar.

## Aceite

- BFF: listas repassadas e com regional conferida; decisão e tentar de novo repassados; GESTOR recebe 403 ao decidir; sem token, 401.
- Web: a aba lista as sugestões com trecho e origem; aprovar com confirmação; rejeitar exige motivo; reabrir exige justificativa e devolve a sugestão para Esperando decisão; o aviso de falhas tem "Tentar de novo"; o GESTOR não vê botões.
