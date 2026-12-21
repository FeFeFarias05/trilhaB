# Plano — Spec 011

1. Migração `bff.rate_limit (key text, window_start timestamptz, hits int, primary key (key, window_start))`.
2. `PostgresThrottlerStorage` implementando `ThrottlerStorage` do `@nestjs/throttler` com o `INSERT … ON CONFLICT … RETURNING` e limpeza das janelas vencidas.
3. `ThrottlerModule.forRootAsync` usando esse armazenamento; `PerUserLimitGuard` continua igual.
4. Testes de unidade do armazenamento e teste de integração com duas instâncias do módulo apontando para o mesmo banco.
5. Texto do Redis no ARCHITECTURE.md da trilhaA (seção "Concorrência") e no DECISIONS.md.
