# Spec 004 — Workspace do alerta e minuta por IA em streaming

Status: aprovada.

## Por quê

O PDF pede, no cockpit, a linha do tempo com a versão vigente na competência e um workspace lado a lado com a memória de cálculo, a cláusula literal e a minuta de notificação gerada por IA, que chega por streaming sem atrasar os dados financeiros. Os dados vêm da trilhaA (spec 008).

## Decisões (todas da Fernanda, 2026-12-20)

- O workspace é uma página própria por alerta.
- A minuta usa o Gemini real; sem chave, usa um mock.
- Quem chama o Gemini é o BFF.
- Modelo padrão `gemini-3.5-flash-lite` (decidido depois do teste com a chave real).
- Antes de enviar ao Gemini, o BFF mascara CPF, CNPJ, e-mail, CEP e telefone (inclusive com +55 ou com espaço) no texto da cláusula e nos passos da memória (`[CPF]`, `[CNPJ]`, `[E-MAIL]`, `[CEP]`, `[TELEFONE]`). A tela continua mostrando a cláusula original.
- Em sistema real não há mock: falha do Gemini vira erro na tela (decidido em 2026-12-20).
- Limite de 20 minutas por minuto por usuário, mantido na entrega (429, com aviso na tela). Antes era 5 durante o desenvolvimento, a retirar antes do push; mudou em 2026-12-20 ("Keep 20 per minute", na revisão do assistente).

## O quê

### BFF

- `GET /exceptions/:id/workspace` (AUDITOR e GESTOR): repassa o workspace da trilhaA, conferindo a regional para o AUDITOR (502 se for outra), como nas outras rotas.
- `GET /exceptions/:id/draft` (AUDITOR e GESTOR): devolve a minuta como texto em streaming (`text/plain`, pedaços enviados conforme chegam).
  - O BFF busca o workspace na trilhaA com o token do usuário (não confia em nada vindo da tela) e monta o prompt com: código e nome da exceção, contrato, competência, valores cobrado e devido, diferença, sentido, os passos da memória de cálculo e o texto da cláusula. Nada de e-mail, nome de pessoa ou regional do usuário vai para o Google.
  - Configuração no `.env` da trilhaB, no mesmo padrão da trilhaA: `GEMINI_MODE=mock` (padrão) ou `GEMINI_MODE=real`; com `real`, `GEMINI_API_KEY` é obrigatória e o BFF não sobe sem ela.
  - Com `GEMINI_MODE=real`: chama a API do Gemini por HTTP (`streamGenerateContent` com SSE), sem biblioteca nova, com o modelo em `GEMINI_MODEL` (padrão `gemini-3.5-flash-lite`; o `gemini-2.5-flash` não aceita mais chaves novas) e tempo máximo de 30 s.
  - Com `GEMINI_MODE=mock`: mock que monta a minuta a partir de um modelo fixo com os mesmos dados e a envia em pedaços espalhados por 5 a 6 s.
  - Com `GEMINI_MODE=real`, o mock nunca substitui a IA: se o Gemini falhar ou vier vazio antes do primeiro pedaço, o BFF responde 502 e a tela mostra "Não foi possível gerar a minuta agora"; o log guarda só o status. Se falhar no meio, encerra o texto com a linha "[minuta interrompida]". O mock existe só no modo `mock`, para demonstração sem chave, como o PDF pede.
  - A minuta é sempre marcada como sugestão: o texto começa com "RASCUNHO GERADO POR IA — revisar antes de enviar."
- Os prompts usados entram no `PROMPTS.md`.

### Cockpit

- Na lista, cada alerta ganha o link **Abrir**, que leva a `/excecoes/[id]`.
- A página mostra, nesta ordem:
  - cabeçalho com código, gravidade, contrato, status e os botões de decisão da spec 003;
  - linha do tempo: início, fim original, cada evento numa faixa com data, a versão de preço do item e um marcador na competência. O que vale na competência fica destacado e escrito por extenso ("vigente em 15/03/2026: suspensão de 10/03 a 20/03"). Eventos sugeridos pela IA e ainda não aprovados aparecem esmaecidos e marcados "sugerido, não aprovado";
  - três colunas lado a lado (empilhadas em tela estreita): memória de cálculo, cláusula literal (ou o motivo de não haver) e minuta.
- Os dados financeiros, a linha do tempo e a cláusula vêm renderizados no servidor e aparecem antes da minuta. A minuta começa a carregar sozinha ao abrir a página, mostra o texto conforme chega, e tem um botão **Copiar** quando termina.
- Acessibilidade: a linha do tempo também é uma lista legível por leitor de tela; a área da minuta tem `aria-live="polite"` e `aria-busy` enquanto carrega.

## Fora do escopo

Enviar a minuta ao fornecedor, editar a minuta na tela, guardar a minuta, Q&A (`/contracts/:id/ask`), que é outra spec.

## Aceite

- BFF: workspace repassado e com regional conferida; minuta pelo mock em 5 a 6 s, em vários pedaços e com o aviso de rascunho; Gemini simulado por `fetch` (SSE com vários pedaços, erro antes do primeiro pedaço responde 502, erro no meio encerra com "[minuta interrompida]"); o prompt não contém e-mail nem regional do usuário; GESTOR lê, sem token 401.
- Web: página com a linha do tempo destacando a versão vigente, as três colunas, a minuta aparecendo aos poucos e o botão Copiar; os números aparecem sem esperar a minuta.
