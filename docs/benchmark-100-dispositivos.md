# Benchmark de referência — 100 MikroTiks (07/12/2026)

## Configuração
Mesmo ambiente isolado dos ensaios de 10 e 25 equipamentos: imagem
mikrotik-simulator-lab:0.1, API 2d6cbb5, três workers, despacho de 2 s,
0,5 vCPU, 768 MiB, 100 equipamentos, duas WANs e cinco peers por
equipamento, três leitores de overview. Duração nominal 300 s,
305,880420851 s reportados, código de saída 0. O simulador e o banco
compartilham o limite do container. Não houve alteração na produção.

## Evidência
| Indicador | Resultado |
|---|---:|
| Equipamentos com status online persistido | 100 |
| Equipamentos nunca consultados | 0 |
| Peers inventariados | 500 |
| Métricas históricas | 5030 |
| Requisições REST | 2249 |
| Leituras overview | 183 |
| Erros de coleta e leitura | 0 / 0 |
| Incidentes abertos | 0 |
| P95 leitura | 38,544779 ms |
| P95 event loop | 21,200895 ms |
| Banco completo | 11730279 bytes |
| Relação monitoring_metrics | 1294336 bytes |
| Memória de pico cgroup | 172425216 bytes |
| RSS runner | 87068672 bytes |
| CPU cgroup acumulada | 25942895 us |
| Períodos throttled / total | 143 / 2766 |
| OOM / OOM kill | 0 / 0 |

CPU acumulada incluindo inicialização dividida pela duração do runner:
aproximadamente 8,48% de um núcleo (estimativa). Não representa CPU
necessária para cumprir todas as cadências: o engine subcoletou.
O relatório confirma cobertura dos 100 equipamentos em cada uma
das 13 séries presentes, não cobertura temporal completa.

| Série | Meta | P95 | Máximo |
|---|---:|---:|---:|
| CPU | 60 s | 136,17 s | 140,09 s |
| Pacotes WAN enviados | 30 s | 136,22 s | 140,11 s |
| Handshake WireGuard | 60 s | 136,21 s | 140,05 s |

A idade máxima de status na penúltima amostra, com engine ativo,
foi 132,442949 s. A amostra pós-encerramento registrou 137,331624 s.
A leitura real da API classifica observações antigas como unknown;
na configuração 60/30 s o limite é 90 s. O contador online do runner
consulta status persistido, não o estado efetivo apresentado pela API.

Apenas 2 chamadas de identidade, 225 recursos, 450 interfaces, 225
endereços e rotas cada, 900 pings e 222 consultas WG. A fila de três
workers está ocupada na penúltima amostra. As quatro sondagens
sequenciais por equipamento têm 4 x (80+750) ms de latência sintética,
ou 3,32 s só aguardando respostas. Para 100 dispositivos/30 s isso
consumiria cerca de 11,1 vagas concorrentes em média só para pings
sequenciais, antes de outros trabalhos. A capacidade teórica não é
uma recomendação de concorrência sem controlar locks e pool.

Aprovado como teste funcional, reprovado em cadência. Há forte evidência
de gargalo de agendamento/I/O, não comprovação de capacidade de CPU,
RAM, disco ou banco com a carga nominal completa. Houve throttling;
espera do pool foi zero nas amostras fornecidas, não durante toda a janela.

## Perfis de topologia e próximos passos

O desenvolvedor relatou uma frota operacional de mais de 100 MikroTiks,
tipicamente 2 ou 3 WANs, 2 portas LAN, algumas VLANs e futura interface
WireGuard em todos. Número de peers não foi confirmado; um peer por
spoke é uma hipótese de referência para hub-and-spoke. Cinco peers
foram um cenário sintético, não uma premissa por usuário do SaaS.
Métricas são coletadas por equipamento, não multiplicadas pelo número
de operadores que consultam os mesmos equipamentos.

Volume bruto nominal com recursos a 60 s, WAN a 30 s e WG a 60 s:
4 x 1440 + WANs x 6 x 2880 + peers x 3 x 1440 registros por dia por
equipamento. Para 100 equipamentos: 2 WAN/1 peer = 4.464.000;
3 WAN/1 peer = 6.192.000; 2 WAN/5 peers = 6.192.000;
3 WAN/5 peers = 7.920.000. São metas de geração em condições
estáveis, antes da retenção, não crescimento medido em disco.
LANs/VLANs adicionais aumentam inventário e custo de coleta; não
geram as seis séries históricas WAN se não classificadas como WAN.

Proposta: manter o cenário 100/2/5 como baseline comparável,
acrescentar perfil 100/2–3/1 com LANs físicas, bridge e VLANs,
e medir cenário misto de falhas após otimização. Separar disponibilidade
de trabalho WAN prolongado, controlar paralelismo de sondagens,
agendar por prazos, preservar exclusividade e dimensionar o pool.
Medir estados efetivos, atraso por categoria e cobertura por janela,
além de CPU/RAM e leituras. Não é necessário repetir baseline
inalterado antes de desenvolver a revisão experimental.
Nenhuma alteração de código ou configuração operacional nesta análise.

Fonte: logs fornecidos pelo desenvolvedor e inspeção do código GitHub.
Não houve execução independente pelo assistente.
