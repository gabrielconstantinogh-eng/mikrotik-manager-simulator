# Throughput V2 — comparação de latências sintéticas

Execução de 07/12/2026 BRT (08/12 UTC). Imagem throughput-v2
com API ecaf5bd. Cenário informado: 100 dispositivos, 2 WANs, 5 peers,
12 workers, tick 250 ms, pool 32, reuso de locks, 0,5 vCPU, 768 MiB,
3 leitores, 300 s nominais, ping adicional 750 ms. Registro start
não fornecido. Código de saída 0 nas três execuções.

| Indicador | 20 ms | 80 ms | 135 ms |
|---|---:|---:|---:|
| Duração reportada (s) | 306,431 | 306,386 | 306,080 |
| Métricas | 20268 | 20148 | 20064 |
| Requisições REST | 11031 | 10921 | 10861 |
| CPU acumulada (us) | 86864405 | 84030309 | 82040991 |
| Pico RAM (bytes) | 311463936 | 281149440 | 308264960 |
| Hardware P95 (s) | 60,67 | 61,17 | 61,39 |
| WAN P95 (s) | 32,55 | 32,42 | 33,19 |
| WG P95 (s) | 64,11 | 65,43 | 65,88 |
| Idade máxima status última amostra ativa (s) | 9,905244 | 10,241122 | 10,218148 |
| Leitura P95 (ms) | 73,672269 | 75,015485 | 31,584484 |
| Event loop P95 final (ms) | 28,721151 | 24,690687 | 23,756799 |
| Throttled / períodos | 842/3128 | 647/3122 | 576/3122 |
| Aquisições de locks | 4192 | 4124 | 4150 |
| Devoluções ao pool antes de liberar lock global | 4191 | 4123 | 4149 |
| Conexões físicas abertas | 34 | 34 | 30 |

No ensaio de 20 ms, 100 online efetivos nas duas últimas amostras,
500 peers, cobertura dos 100 equipamentos nas 13 séries,
zero erros de coleta/leitura/locks, zero OOM. Máximos dos intervalos
61,35/34,87/65,74 s. Pico RAM 297,04 MiB, CPU acumulada dividida
pela duração do runner aproximadamente 28,3% de um núcleo,
incluindo inicialização. Banco 15408487 bytes; relação histórica
4964352 bytes. Pool final 23/22 ociosas/0 aguardando.
Throttling em 26,9% dos períodos, não do tempo de execução.

Diferença de volume entre 20 e 135 ms de 1,02% em relação a 135 ms.
20 e 80 ms dentro das tolerâncias experimentais nas amostras
disponíveis; 135 ms WAN P95 excedeu 33 s em 0,19 s.
Resultados não justificam migração geográfica exclusivamente
por desempenho do engine. Latência sintética não representa VPN
real, jitter, perdas ou estabelecimento TLS. P95 leitura variou
entre ensaios; não atribuir causalidade sem repetição.

Próximo perfil: 100 equipamentos, 3 WANs, 1 peer, 2 LANs físicas,
2 VLANs em cada terceiro equipamento, 135 ms. Hipótese de
referência, não inventário real da empresa. São 300 WANs, 100 peers,
200 LANs físicas, 100 bridges, 100 interfaces WG e 66 VLANs.
O teste altera a topologia, não a API. Não considerar retenção
em escala, resiliência ou capacidade comercial homologadas.
Fonte: logs do desenvolvedor; nenhuma execução independente.
