# Benchmark de filiais — 100 MikroTiks, 3 WANs, 1 peer

Execução em 07/12/2026 BRT, log UTC 08/12. API ecaf5bd,
simulador 60f34b3. Configuração do roteiro: 100 equipamentos,
3 WANs, 1 peer, 2 LANs, 2 VLANs a cada terceiro equipamento,
135 ms REST, 750 ms adicionais ping, 12 workers, tick 250 ms,
pool 32, reuso, cadência pelo início, ping paralelo por WAN,
0,5 vCPU, 768 MiB, 3 leitores, 300 s nominais. Duração
306,452463372 s, código de saída 0. Simulador confirmou topologia;
log mostra inventários de 7 e 9 interfaces, esperado 766 total,
não contado diretamente no relatório.

| Indicador | 2 WANs/5 peers, 135 ms | 3 WANs/1 peer, 135 ms |
|---|---:|---:|
| Métricas | 20064 | 19139 |
| Requisições REST | 10861 | 11687 |
| P95 hardware (s) | 61,39 | 68,38 |
| P95 WAN (s) | 33,19 | 35,62 |
| P95 WG (s) | 65,88 | 68,22 |
| Idade máxima status última amostra ativa (s) | 10,218148 | 9,840066 |
| P95 leitura (ms) | 31,58 | 53,22 |
| CPU acumulada (us) | 82040991 | 78633784 |
| Pico RAM (bytes) | 308264960 | 293830656 |

CPU aproximada 25,7% de um núcleo, incluindo inicialização;
pico RAM 280,22 MiB. 100 online efetivos, zero unknown nas duas
últimas amostras, 100 peers, cobertura dos 100 equipamentos
nas 13 séries. Zero erros leitura/coleta/locks e OOM.
2540 aquisições, 2539 devoluções antes do lock global ser liberado,
36 sessões físicas abertas, 14 removidas. Pool final 22/21 ociosas/
0 aguardando. Throttling 644/3120 períodos (20,6%).
Banco 15179111 bytes; relação histórica 4661248 bytes.
Máximos dos intervalos 69,20/42,82/69,12 s.
Tolerâncias de hardware/WAN/WG 66/33/66 s excedidas.
Aprovado funcionalmente, não integralmente em cadência.

## Próximo ensaio: falhas simultâneas
Mesmo perfil e limites, BENCH_SCENARIO=mixed, BENCH_SECONDS=360.
Após pelo menos 90 s e confirmação de todos online, injetar
reboot SIM-001, timeout SIM-002, degradação de 67% SIM-003,
erro de autenticação SIM-004, todos por 90 s. Os outros 96
permanecem sem falhas injetadas. Se não houver todos online
até aproximadamente 120 s, abortar. Observar estados e incidentes
a cada amostra (~10 s) e no final; emitir fault_summary com
injeções, mudanças de estados/eventos e estado final. A resolução
temporal não é exata; estados intermediários podem escapar.
Contador collectionErrors pode incluir falhas esperadas; revisar
categorias e recuperação em vez de exigir zero indiscriminadamente.
Não declarar resiliência com base apenas no código de saída.
Nenhuma mudança na API. Teste do runner atualizado ainda não
executado pelo assistente. Fonte: logs do desenvolvedor.
