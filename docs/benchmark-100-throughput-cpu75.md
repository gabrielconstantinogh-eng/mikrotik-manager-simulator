# Benchmark throughput-v1 — cota de 75% CPU (07/12/2026 BRT)

## Condições
Mesma imagem experimental throughput-v1 e roteiro do ensaio anterior
(API 058663b, 100 equipamentos, 2 WANs, 5 peers, 3 leitores, 80 ms REST,
750 ms adicionais por ping, 300 s nominais, 12 workers, tick 250 ms,
pool 32, 768 MiB). Única alteração planejada: cota de 0,5 para 0,75
vCPU. A configuração vem do roteiro, pois o trecho de log fornecido
não contém o registro start. Duração reportada 307,429030695 s;
código de saída 0. Horários do log em UTC de 08/12/2026.

| Indicador | 0,5 vCPU | 0,75 vCPU |
|---|---:|---:|
| Métricas históricas | 19748 | 20036 |
| Requisições REST | 10520 | 10819 |
| Leituras overview | 185 | 183 |
| P95 hardware (s) | 66,68 | 62,23 |
| P95 WAN (s) | 37,35 | 34,04 |
| P95 WireGuard (s) | 72,05 | 66,41 |
| Idade máxima status na última amostra ativa (s) | 12,130188 | 10,346014 |
| P95 leitura (ms) | 191,487477 | 108,394378 |
| P95 event loop final (ms) | 62,554111 | 30,719999 |
| CPU acumulada (us) | 135292442 | 139044580 |
| Períodos throttled / total | 2070/3200 | 904/3125 |
| Pico memória cgroup (bytes) | 242872320 | 247373824 |
| Banco completo (bytes) | 15506791 | 16276839 |
| Relação histórica (bytes) | 4939776 | 4931584 |
| Erros coleta/leitura | 0/0 | 0/0 |
| OOM/OOM kill | 0/0 | 0/0 |

100 estados efetivos online e 0 unknown nas últimas amostras ativa
e final; 500 peers; 13 séries cobrem 100 equipamentos. Máximos
hardware/WAN/WG: 62,81/36,76/67,58 s. Amostra ativa:
10 workers em andamento, pool 23 conexões, 6 ociosas, 0 aguardando.
Amostra final com engine parado: idade máxima 13,915112 s,
não comparável diretamente à idade em execução.

## Interpretação
+1,46% métricas, +2,84% requisições em ensaios de mesma duração
nominal, mas diferentes durações efetivas. P95 leitura caiu 43,4%.
Throttling ocorreu em 28,9% dos períodos, contra 64,7% antes;
não é percentagem do tempo bloqueado. CPU acumulada dividida pela
duração reportada equivale aproximadamente a 45,2% de um núcleo,
incluindo inicialização, contra 43,1% antes. Pico de RAM 235,91 MiB.
A cota anterior influenciava latência e cadência, porém liberar
mais CPU não produziu ganho proporcional de volume.

As metas 60/30/60 s continuam não atingidas estritamente, ainda
que próximas. O desenvolvedor relatou uma atualização indisponível
da página Minha VPS do Electron durante um ciclo de polling de 5 s.
Isso indica possível impacto operacional; não prova que a API
ficou indisponível por cinco segundos nem estabelece causa ou
código HTTP. Logs do serviço operacional não foram analisados.

## Decisão recomendada
Não aumentar a cota para 1 vCPU na VPS operacional de um núcleo.
Investigar custo de conexões PostgreSQL dedicadas aos locks por
equipamento: a implementação atual usa client.release(true) em
todas as liberações, mesmo após desbloqueio confirmado. Avaliar
reuso somente após confirmação explícita de liberação, descartando
sessões em erro/perda/estado incerto e preservando exclusividade
e comportamento fail-closed; não alterar lock global sem necessidade.
Revisar custo TLS e reuso efetivo de conexões HTTPS (Node 22 já usa
keep-alive no agente global); não pressupor nova sessão a cada REST.
Instrumentar e testar alterações separadamente, repetindo baseline
a 0,5 vCPU. Manter cenário 135 ms, topologia 3 WANs/1 peer, falhas
mistas e retenção prolongada pendentes. Não implantar na main
operacional antes de validar suíte e comportamento sob falhas.

Nenhum código da API alterado nesta análise. Fonte: logs e relato
visual fornecidos pelo desenvolvedor; sem acesso independente à VPS.
