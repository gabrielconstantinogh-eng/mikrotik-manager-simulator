# Retenção em escala — 1.040.600 registros

Execução em 07/12/2026 BRT (08/12 UTC). API ecaf5bd937258a5f096abf6beeeaac982ac6a946,
simulador 65a7f55. Modo retention, PostgreSQL descartável, sem Scheduler,
0,5 vCPU, 768 MiB, rede none conforme roteiro. Saída 0.

| Indicador | Resultado |
|---|---:|
| Registros inseridos | 1.040.600 |
| Inserção | 58.545,008 ms |
| Brutos processados | 1.036.300 |
| Rodadas de retenção | 11 |
| Tempo acumulado das rodadas | 57.504 ms |
| Tempo da etapa incluindo verificações | 58.292,064 ms |
| Reexecução sem trabalho | 62 ms |
| Brutos restantes | 4.300 |
| Rollups de 5 minutos | 60.000 (516.000 amostras) |
| Rollups de 1 hora | 5.000 (516.000 amostras) |
| Total de registros ativos após retenção | 69.300 |
| Relação bruta antes/depois (bytes) | 266.854.400 / 266.903.552 |
| Relação rollup antes/depois (bytes) | 49.152 / 77.070.336 |
| Banco antes/depois (bytes) | 275.905.895 / 353.082.727 |

Todas as asserções do runner passaram: contagens, sum/min/max por
identidade de série e unidade, preservação de amostras recentes,
expiração de dados de 400 dias, reexecução idempotente. Redução de
93,34% na quantidade de linhas ativas, não no tamanho físico.
A rodada 11 processou 36.300 brutos, consolidou 62.500 rollups de
5 minutos e expirou 2.500 rollups horários. Rodadas anteriores
respeitaram limite de 100.000 brutos e adiaram etapas posteriores.
Vazão média bruta aproximada 18.021 registros/s dividindo o volume
pelo tempo acumulado de todas as etapas, sem monitoramento concorrente.

Aumento de aproximadamente 28% do banco durante consolidação:
DELETE não encolhe automaticamente arquivos; VACUUM normal permite
reutilização de espaço, sem garantia de redução física. O desenvolvedor
observou aumento de aproximadamente 3 pontos percentuais no uso do
disco, seguido de redução ao remover o container. Isso é compatível
com arquivos descartáveis, WAL e operações auxiliares; não foi medido
o pico físico do cluster ou do WAL. Não automatizar VACUUM FULL
em produção. Não extrapolar o tamanho final dos rollups dividido
por 65.000 linhas vivas: inclui versões mortas, índices e espaço livre.

## Dimensionamento nominal (100 equipamentos, 3 WANs, 1 peer)
Quatro séries de recursos, seis por WAN e três por peer: 25 séries por
equipamento, 2.500 no total. Recursos/WG a 60 s, WAN a 30 s:
6.192.000 amostras brutas/dia, 64.500 por 15 min.
Política atual 2/30/365 dias, em regime e cobertura completa:

| Faixa de idade | Linhas ativas aproximadas |
|---|---:|
| 0–2 dias, bruto | 12.384.000 |
| 2–30 dias, 5 min | 20.160.000 |
| 30–365 dias, 1 h | 20.100.000 |
| Total | 52.644.000 |

Capacidade nominal de retirada de brutos: 100.000 por execução
a cada 15 min = 9.600.000/dia; carga esperada 64,5% do limite.
Não equivale a vazão comprovada do timer em produção. Backlog,
janelas de indisponibilidade, concorrência, WAL, autovacuum e
etapas de rollup/expiração precisam ser considerados.
Aproximadamente 256,44 bytes por linha bruta, incluindo índices,
na amostra antes da retenção. Extrapolação simples: 2,96 GiB
de brutos em regime, antes de margem e bloat.
Cenários ilustrativos de custo efetivo por linha de rollup
(incluindo índices, NÃO medidas): 300/500/800 bytes geram
14,21/21,71/32,95 GiB de brutos + rollups, respectivamente.
Excluem WAL, backups, tabelas adicionais, folga e SO.
A política anual não está homologada para disco de 38 GiB.
Um ensaio compacto de rollups e/ou retenção concorrente é necessário
antes de fechar dimensionamento comercial. O teste de integridade
em escala está aprovado; nenhuma necessidade de repetir o mesmo
ensaio só para confirmar as asserções. Não alterar política nem
serviço operacional automaticamente.

## Pendências de consolidação
V2 passou 296 testes da suíte e seis de integração (302 distintos).
Cenário de filiais e falhas não cumpriu integralmente tolerâncias;
alertas de qualidade WAN permanecem bloqueados sem pathVerified.
Recomenda-se consolidar código experimental com flags opt-in e
documentar limitações antes de implantar, sem ligar parâmetros
de carga de 100 equipamentos indiscriminadamente no host real.
Não prometer capacidade comercial nem monitoramento WAN isolado
antes da homologação correspondente.

Fonte: saída do terminal e relato visual do desenvolvedor,
código do runner e migrations consultados no GitHub.
Nenhuma execução independente ou alteração na API operacional.
