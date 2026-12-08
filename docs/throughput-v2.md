# Comparação throughput-v2

API 51d20adedba4dfe5c7925dcb5448c4a11b842c25. Construir imagem separada
com benchmark/build.sh. Repetir cenário de 100 equipamentos, 2 WANs,
5 peers, 80 ms REST, 750 ms ping, 300 s, 3 leitores, 12 workers,
tick 250 ms, pool 32, cadência de início e ping paralelo.
Cota 0,5 vCPU, 768 MiB, 128 PIDs, rede none. Variável adicional:
MONITORING_REUSE_LOCK_CONNECTIONS=1.

O relatório inclui pool.connect/remove (eventos físicos do pg.Pool,
desde criação do pool, inclusive seed) e locks (contadores cumulativos,
tempos em ms; connectCount significa empréstimos solicitados).
O campo lockReuse no start registra a flag solicitada. Comparar com
throughput-v1 de 0,5 vCPU e, se necessário, repetir v2 com flag 0
para comparação instrumentada. Não interpretar devoluções como
número exato de conexões físicas evitadas. Não alterar produção.
Rodar testes unitários antes do benchmark. Teste de integração do
lock com PostgreSQL real em laboratório continua necessário.
