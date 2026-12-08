# Throughput V2 — 100 equipamentos (07/12/2026 BRT)

API 51d20adedba4dfe5c7925dcb5448c4a11b842c25, simulador 8234b29.
Cenário informado: 100 equipamentos, 2 WANs, 5 peers, 80 ms REST,
750 ms ping adicional, 12 workers, tick 250 ms, pool 32, três leitores,
0,5 vCPU, 768 MiB, 300 s nominais. Duração reportada 306,386 s;
saída 0. Logs UTC de 08/12. O registro start não foi fornecido.

| Indicador | V1 0,5 vCPU | V2 0,5 vCPU |
|---|---:|---:|
| Métricas | 19748 | 20148 |
| Requisições REST | 10520 | 10921 |
| CPU acumulada (us) | 135292442 | 84030309 |
| Pico RAM (bytes) | 242872320 | 281149440 |
| Hardware P95 (s) | 66,68 | 61,17 |
| WAN P95 (s) | 37,35 | 32,42 |
| WG P95 (s) | 72,05 | 65,43 |
| Leitura P95 (ms) | 191,49 | 75,02 |
| Event loop P95 (ms) | 62,55 | 24,69 |
| Períodos throttled / total | 2070/3200 | 647/3122 |

CPU acumulada / duração do runner aproximadamente 27,4% de um núcleo
contra 43,1%, redução estimada de 36,4%; inclui inicialização.
Pico RAM 268,13 MiB. 100 online efetivos nas últimas duas amostras,
500 peers, cobertura de 100 equipamentos nas 13 séries, zero erros
de coleta/leitura e OOM. Última amostra ativa: idade máxima 10,241 s.
Máximos hardware/WAN/WG 61,54/35,72/66,81 s.
4124 aquisições, 4123 devoluções, zero descartes/perdas/erros antes
da liberação final do lock global. Pool 34 conexões físicas abertas,
11 removidas; 23 totais/22 ociosas/0 aguardando no fim da amostra.
Tempos cumulativos de empréstimo/aquisição/liberação 3008,02 /
11054,92 / 14337,73 ms. Comparação não instrumentada na V1, logo não
quantificar precisamente novas sessões evitadas em relação à V1.

## Suite automatizada
297 testes: 283 aprovados, 2 falhas, 11 cancelados, 1 skip. Os 12
novos testes de reuso passaram. Falhas de testes pais em
wireguardCollector.test.js e metricRetentionService.test.js por
subtestes registrados sem aguardar conclusão. Também encontrado
aninhamento em linkProbeService.test.js. Arquivos tinham os mesmos
SHAs na main, portanto defeito preexistente. Correção ecaf5bd na
branch experimental separa os 14 testes, preservando asserções e
código de produção. A suite corrigida ainda precisa ser executada.
Não repetir benchmark saudável só por essa correção de testes.

## Próximo passo
Validar suite corrigida e integração real de locks em PostgreSQL
descartável antes de homologar; depois testar falhas mistas e perfil
3 WANs/1 peer com latência 135 ms. Não implantar na main ainda.
Cadências próximas, mas acima das metas estritas; não comprova
retenção prolongada ou capacidade comercial. Nenhuma alteração
operacional. Fonte: logs fornecidos pelo desenvolvedor.
