# Throughput V2 — latência REST sintética de 135 ms

Execução em 07/12/2026 BRT (08/12 UTC), imagem throughput-v2
reconstruída com API ecaf5bd, correção exclusivamente dos testes.
Cenário informado: 100 equipamentos, 2 WANs, 5 peers, 12 workers,
tick 250 ms, pool 32, cadência pelo início, destinos de ping paralelos,
reuso de locks, 0,5 vCPU, 768 MiB, três leitores, 300 s nominais.
Única mudança planejada frente ao benchmark V2 de referência:
SIM_LATENCY_MS de 80 para 135; SIM_PING_MS permanece 750.
Registro start não fornecido; condições vêm do roteiro de execução.

| Indicador | 80 ms | 135 ms |
|---|---:|---:|
| Duração reportada (s) | 306,386 | 306,080 |
| Métricas | 20148 | 20064 |
| Requisições REST | 10921 | 10861 |
| CPU acumulada (us) | 84030309 | 82040991 |
| Pico RAM (bytes) | 281149440 | 308264960 |
| P95 hardware (s) | 61,17 | 61,39 |
| P95 WAN (s) | 32,42 | 33,19 |
| P95 WireGuard (s) | 65,43 | 65,88 |
| Idade máxima status última amostra ativa (s) | 10,241122 | 10,218148 |
| P95 leitura (ms) | 75,015485 | 31,584484 |
| P95 event loop final (ms) | 24,690687 | 23,756799 |
| Períodos throttled / total | 647/3122 | 576/3122 |
| Conexões físicas abertas | 34 | 30 |
| Aquisições de locks | 4124 | 4150 |
| Devoluções ao pool antes de liberar lock global | 4123 | 4149 |
| Erros coleta/leitura/lock | 0/0/0 | 0/0/0 |

Código de saída 0. Na última amostra ativa e na final, 100 estados
efetivos online, zero unknown, 500 peers, cobertura de 100 dispositivos
nas 13 séries. Sem OOM, sem locks perdidos ou descartados nas amostras.
Pico RAM 293,98 MiB; CPU acumulada / duração reportada 26,8% de um
núcleo (inclui inicialização). Pool final 25 conexões, 24 ociosas,
zero aguardando; não comprova ausência de espera durante toda a janela.
Máximos dos intervalos hardware/WAN/WG: 64,27/36,59/67,99 s.
Última amostra ativa WAN P95 33,20 s; final 33,19 s.

## Interpretação
Volume de métricas caiu 0,42%, com aumento de latência sintética de
68,75%. Hardware e WG dentro da tolerância experimental de 10%,
WAN excedeu a tolerância de 33 s em 0,19 s. Não declarar aprovação
integral de cadências. Idade do status na última amostra ativa
dentro da tolerância de 12 s, sem medir detecção de falha.
P95 leitura menor nesta execução não comprova efeito causal da
latência. Atraso sintético de resposta não reproduz RTT, handshake,
perda, jitter e condições reais de WireGuard/HTTPS. Não há evidência
para justificar migração geográfica apenas por estes resultados.

Próximo ensaio: mesma imagem e condições com SIM_LATENCY_MS=20,
para comparação de sensibilidade; depois perfil de 3 WANs/1 peer,
resiliência e retenção em escala. O simulador atual contém bridge-lan
e wg-lab, não duas portas LAN físicas ou VLANs; ampliar inventário
antes de chamar o cenário de réplica fiel da frota. Não alterar
a API operacional. Fonte: logs enviados pelo desenvolvedor.
