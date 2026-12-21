# Plano — Spec 005

- **BFF.** `SugestoesController` com as cinco rotas da spec. O `AClient` ganha `listarSugestoes`, `decidirSugestao`, `historicoSugestao`, `listarFalhasExtracao` e `tentarExtracaoDeNovo`, cada um validando a forma da resposta da trilhaA. A regional de cada item é conferida para o AUDITOR, e o id de quem decidiu vira e-mail pela tabela `usuario`, como nas exceções.
- **Web.** A página inicial ganha `?aba=sugestoes&situacao=PENDENTE|DECIDIDA` e busca as sugestões e as falhas no servidor. O componente cliente `Sugestoes` guarda a região de mensagens (sempre montada, com foco depois de cada decisão) e os formulários de aprovar, rejeitar e reabrir. As duas rotas `POST` do Next passam pelo `repassarPost` de `lib/proxy.ts`, que confere a origem, o tipo e o tamanho do corpo.
- **Testes.** BFF: HTTP com a trilhaA simulada. Web: componente com `fetch` simulado. Conferência no navegador com a stack do `docker compose`.
