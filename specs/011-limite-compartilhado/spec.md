# Spec 011 — Limite compartilhado entre instâncias

Status: aprovada em 2026-12-21. Decisão de 2026-12-21: "Postgres + documentar Redis".

## Problema

O limite de 20 pedidos por minuto por usuário nas rotas de IA (`/exceptions/:id/draft`, `/contracts/:id/ask`) e o limite de 10 tentativas de login por minuto usam o armazenamento em memória do `@nestjs/throttler`. Cada instância do BFF no Cloud Run conta sozinha: com 3 instâncias, o limite real vira o triplo.

## O que muda

- O contador vai para o Postgres do BFF (esquema `bff`), numa tabela `rate_limit` com chave (`key`, `window_start`) e contagem somada de forma atômica (`INSERT … ON CONFLICT … DO UPDATE SET hits = hits + 1 RETURNING hits`).
- Vale para todos os limites atuais, com os mesmos números (20/min por usuário na IA, 10/min no login).
- Linhas de janelas vencidas são apagadas de tempos em tempos, sem afetar a contagem.
- Se o banco não responder, as rotas limitadas (IA e login) negam com 503 (falha fechada) em vez de liberar sem limite.

## Decisão documentada

Redis (Memorystore) é o padrão de mercado para esse contador e uma boa opção. Não foi usado por custo (a partir de ~US$ 35/mês mais conector de rede), já que o Postgres atende este volume.

## Casos de uso que viram teste

| Caso | Esperado |
|---|---|
| 21º pedido de IA no mesmo minuto, vindo de duas instâncias | 429 |
| Pedidos de usuários diferentes | contagens separadas |
| Janela seguinte | contagem recomeça |
| 25 pedidos simultâneos | exatamente 20 passam |
