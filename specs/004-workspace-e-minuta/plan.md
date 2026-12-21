# Plano 004 — Workspace do alerta e minuta

## BFF

- `AClient.workspace` chama `GET /excecoes/:id/workspace` da trilhaA e valida a forma da resposta (502 se vier fora do formato).
- `WorkspaceController` (`exceptions/:id`), AUDITOR e GESTOR:
  - `workspace`: repassa e confere a regional do AUDITOR (502 se for outra).
  - `draft`: busca o workspace do mesmo jeito, escreve `text/plain` pedaço a pedaço e cancela tudo quando o cliente fecha a conexão.
- `minuta.ts`: monta os fatos (código, nome da exceção, contrato, data, valores, passos da memória, cláusula), o prompt, a instrução de sistema e o texto do mock.
- `gemini.ts`: `fetch` em `streamGenerateContent?alt=sse`, chave no header `x-goog-api-key`, tempo máximo de 30 s, leitura dos eventos SSE.
- `MinutaService`: envia o aviso de rascunho; no mock, 22 pedaços em 5,5 s; no real, cai no mock se nada chegou e termina com "[minuta interrompida]" se falhar no meio.
- `env.validation.ts`: `GEMINI_MODE`, `GEMINI_API_KEY` (obrigatória com `real`) e `GEMINI_MODEL`, que o `docker-compose.yml` repassa.

## Web

- `buscarWorkspace` em `lib/bff.ts` (404 vira `notFound`).
- Rota `app/api/excecoes/[id]/minuta` repassa o corpo do BFF em streaming, com o token do cookie.
- Página `app/excecoes/[id]`, renderizada no servidor, com o cliente `Minuta` (lê o stream, `aria-live` e `aria-busy`, botão Copiar).
- `LinhaDoTempo` monta a frase "vigente em …" e a lista dos eventos (sugeridos esmaecidos).
- Link **Abrir** na lista.
