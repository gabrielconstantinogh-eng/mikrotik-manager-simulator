# Benchmark de 100 equipamentos — throughput-v1 (07/12/2026 BRT)

## Configuração e evidência
API experimental 058663b0f0015d4fb6cfd8e9a02400c32b452184, simulador
14a5336076d7f7e445112c55546275e4469cb0ad (revisões do roteiro de execução).
100 equipamentos, 2 WANs e 5 peers por equipamento, 3 leitores, 80 ms REST,
750 ms adicionais por ping, 300 s nominais, 0,5 vCPU, 768 MiB, sem swap
adicional, 128 PIDs. 12 workers, despacho de 250 ms, pool de 32, pings
paralelos por WAN e âncora de início da coleta. O trecho fornecido não
contém o registro start nem a saída da suíte; a configuração é a do
roteiro informado, não uma verificação independente dos parâmetros.
Duração reportada 314,244504783 s; código de saída 0. Logs UTC de
08/12/2026, correspondentes à noite de 07/12 no Brasil.

| Indicador | Baseline | throughput-v1 |
|---|---:|---:|
| Métricas históricas | 5030 | 19748 |
| Requisições REST | 2249 | 10520 |
| Leituras overview | 183 | 185 |
| P95 hardware (s) | 136,17 | 66,68 |
| P95 WAN (s) | 136,22 | 37,35 |
| P95 WireGuard (s) | 136,21 | 72,05 |
| Idade máxima de status na última amostra ativa (s) | 132,442949 | 12,130188 |
| P95 leitura (ms) | 38,544779 | 191,487477 |
| P95 event loop final (ms) | 21,200895 | 62,554111 |
| CPU acumulada (us) | 25942895 | 135292442 |
| Períodos com throttling / total | 143/2766 | 2070/3200 |
| Pico de memória cgroup (bytes) | 172425216 | 242872320 |
| Banco completo (bytes) | 11730279 | 15506791 |
| Relação histórica (bytes) | 1294336 | 4939776 |
| Erros de coleta/leitura | 0/0 | 0/0 |
| OOM/OOM kill | 0/0 | 0/0 |

100 online efetivos, zero unknown na última amostra ativa e final,
500 peers no inventário, todas as 13 séries presentes com cobertura
dos 100 equipamentos; não comprova cobertura temporal em todas as
janelas. Na última amostra ativa: 12 trabalhos em andamento,
19 conexões no pool, 5 ociosas, 0 aguardando. Amostras pontuais não
comprovam ausência de espera ao longo de todo o teste.
Máximos de intervalo hardware/WAN/WG: 69,20/44,77/77,35 s.
A idade final de status (16,84 s) inclui parada do engine.
A amostra ativa registrou 37,38 s P95 WAN; final 37,35 s.

## Interpretação
3,93 vezes mais métricas e 4,68 vezes mais requisições no ensaio de
duração nominal igual, com pequena diferença de duração efetiva e
consulta adicional de estados efetivos. Reduções P95: hardware 51,0%,
WAN 72,6%, WG 47,1%. Os intervalos ainda excedem as metas 60/30/60 s.
A idade de disponibilidade na amostra ativa supera a meta de 10 s,
mas não equivale a latência de detecção de falha.

CPU acumulada incluindo inicialização / duração do runner equivale
aproximadamente a 43,1% de um núcleo, ou 86,1% da cota de 0,5 vCPU;
2070 de 3200 períodos registrados tiveram throttling (64,7%).
Isso não representa 64,7% de tempo bloqueado. Há evidência de pressão
da cota de CPU, não prova de saturação do host inteiro.
Pico RAM 231,62 MiB, aproximadamente 30,2% do limite de 768 MiB.
Latência de leitura aumentou cerca de 5 vezes, ainda abaixo de 200 ms
no P95 observado. Não concluir que todas as consultas do HTTP real
teriam esse desempenho.

## Próximo experimento
Proposta: comparar a mesma imagem e parâmetros, alterando somente a
cota para 0,75 vCPU em janela controlada (preferencialmente em host
dedicado). Preservar serviços operacionais; interromper se degradarem.
Se a cadência melhorar junto com redução de throttling, a cota é um
fator relevante. Se não, investigar espera em fila, custo de abertura
e descarte de sessões PostgreSQL e custo TLS/reuso de conexões, com
instrumentação antes de alterar a arquitetura. Não remover locks ou
validação TLS por desempenho. A comparação de 135/20 ms, topologia
de 3 WANs/1 peer e falhas mistas continua pendente.

Homologação funcional positiva, ainda sem aprovação de todas as
cadências, capacidade comercial, retenção de longo prazo ou API HTTP
completa. A main operacional não foi modificada. Fonte: logs do
desenvolvedor; não houve acesso SSH ou execução independente pelo
assistente.
