# Segundo benchmark — 25 MikroTiks (07/12/2026)

## Ambiente

Mesma imagem mikrotik-simulator-lab:0.1 (simulador c5a66e1, API 2d6cbb5),
VPS Ubuntu 24.04, Docker 29.10.1, limite de 0,5 vCPU, 768 MiB RAM,
sem swap adicional, 128 PIDs, rede isolada. 25 dispositivos,
2 WANs e 5 peers por dispositivo, 3 leitores de overview,
latência REST 80 ms e atraso adicional de ping 750 ms. Duração
nominal 300 s, duração reportada do runner 305,679468683 s.
Código de saída do pipeline com pipefail: 0.

## Resultados comparados

| Indicador | 10 dispositivos | 25 dispositivos |
|---|---:|---:|
| Online | 10/10 | 25/25 |
| Peers | 50 | 125 |
| Registros históricos | 1066 | 3402 |
| Requisições REST | 579 | 1536 |
| Leituras | 111 | 183 |
| Erros de coleta | 0 | 0 |
| Erros de leitura | 0 | 0 |
| Incidentes abertos | 0 | 0 |
| Banco (bytes) | 9510247 | 10460519 |
| Relação histórica (bytes) | 401408 | 942080 |
| P95 leitura (ms) | 47,214495 | 30,287506 |
| P95 event loop (ms) | 21,200895 | 21,200895 |
| Pico memória cgroup (bytes) | 168243200 | 164532224 |
| RSS engine final (bytes) | 79147008 | 86315008 |
| CPU acumulada (us) | 12439452 | 22150372 |
| Períodos throttled / total | 71/1656 | 84/2777 |
| OOM / OOM kill | 0/0 | 0/0 |

A CPU acumulada dividida pela duração do runner fornece aproximação
de 7,2% de um núcleo no segundo ensaio; inclui inicialização e
não é média instrumentada da vida completa do container. Entre
23:39:05.954 e 23:39:15.969, o incremento de CPU equivale a cerca
de 4,9% de um núcleo. O pool não tinha espera nas amostras fornecidas,
sem garantia de ausência de espera entre amostras. As 13 séries
presentes no relatório cobriram os 25 equipamentos.

## Cadência

| Série representativa | Meta | P95 (10) | P95 (25) | Máx. (25) | Intervalos (25) |
|---|---:|---:|---:|---:|---:|
| cpu_load | 60 | 68,05 | 82,07 | 84,13 | 76 |
| probe_packets_sent | 30 | 39,92 | 51,99 | 52,19 | 258 |
| wireguard_handshake_age | 60 | 66,39 | 83,98 | 87,67 | 375 |

Tempos em segundos. Desvio do P95 em relação à configuração: CPU
36,8%, WAN 73,3%, WireGuard 40,0%. A idade máxima de estado na
amostra de 23:39:05.954 foi 30,276022 s, acima do alvo de 10 s.
A última amostra após encerramento inclui espera dos leitores.

## Hipótese de limitação

A API de referência mantém três equipamentos simultâneos, despacho
a cada dois segundos, intervalos contados a partir da conclusão
e sondagens WAN sequenciais entre links e destinos. Duas WANs e
dois destinos por WAN custam 4 x (80+750) ms = 3,32 s por
equipamento em espera sintética de respostas de ping, sem contar
demais consultas, TLS, persistência e despacho. Com 3 vagas,
o limite idealizado para cumprir WAN a cada 30 s seria cerca de
27 equipamentos se só existissem pings. Para 100, apenas esta
atividade demandaria em média 11,07 vagas simultâneas.
Não é medição de capacidade real, mas explica por que aumentar
CPU isoladamente não resolve a arquitetura de espera.

O pool atual tem 10 conexões; cada lock de equipamento mantém uma
sessão reservada, além do lock global e das operações de coleta.
Não elevar a concorrência arbitrariamente sem revisar esse orçamento.

A mensagem de encerramento do runuser foi acompanhada de código
de saída 0 e relatório end, sem OOM. Não exige ação operacional.

## Próximo passo

Obter uma referência de 100 dispositivos com a arquitetura atual,
mantendo recursos, latência, topologia, duração e leitores do
ensaio de 25, para comparar com a futura versão otimizada.
Não é homologação comercial; avaliar cobertura, atrasos, recursos,
erros e possíveis séries ausentes. Depois revisar paralelismo WAN,
despacho e orçamento de conexões do Scheduler, com testes isolados
antes de alterar produção.

Fonte: logs e código de saída fornecidos pelo desenvolvedor,
revisão dos arquivos da API no GitHub. Não houve execução
independente pelo assistente.
