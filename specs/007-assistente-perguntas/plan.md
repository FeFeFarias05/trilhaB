# Plano — Spec 007

## BFF
- `a-client`: `contextoContrato(token, cdContrato)` com conversor que confere o formato (mesmo padrão dos outros).
- `src/assistente/`: `pergunta.ts` (instrução de sistema, montagem do prompt com dados e pergunta mascarados e delimitadores removidos, resposta mock), `assistente.service.ts` (gerador assíncrono igual ao `MinutaService`, reaproveitando `streamGemini` e `mascarar`) e `assistente.controller.ts` (`POST contracts/:id/ask`, DTO `{ question }`, conferência da regional com `garantirRegional`, streaming igual ao `draft`, log de metadados).
- Limite por usuário com o mesmo guard da minuta, generalizado para servir às duas rotas.

## Web
- `app/api/contratos/[cd]/perguntar/route.ts`: repassa o streaming ao BFF com o cookie, como a rota da minuta.
- `app/componentes/perguntar-contrato.tsx`: formulário, streaming com `fetch` + leitor, Parar com `AbortController`, região `aria-live`, erro em `role="alert"`.
- Página do alerta renderiza o bloco abaixo do workspace.

## Testes
- BFF: HTTP (papéis, regional, validação, 502, streaming, mock, máscara, delimitadores, log sem texto).
- Web: componente (envio, streaming, Parar, erro, contador, botão desabilitado).
