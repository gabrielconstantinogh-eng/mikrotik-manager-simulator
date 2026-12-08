# Homologação do PostgreSQL — locks e armazenamento

A suíte corrigida da API ecaf5bd foi executada pelo desenvolvedor:
297 testes, 296 aprovados, zero falhas, zero cancelamentos, um skip
(integração da migration 008), saída 0, duração 14489,531419 ms.

O modo BENCH_MODE=integration inicia somente PostgreSQL descartável
no container, aplica migrations, executa cinco testes reais dos
advisory locks e o teste de integração existente da migration 008,
coletores, histórico e retenção. Não inicia simulador nem Scheduler.
O cluster tem socket /lab/socket, diretório /lab/pg, banco
sim_benchmark; nenhuma credencial ou volume operacional é utilizado.
O teste de perda de sessão termina exclusivamente um backend criado
pelo próprio teste nesse cluster.

Construir imagem separada com API ecaf5bd e tag lock-integration.
Executar com --network none --cap-add NET_ADMIN --cpus=0.5
--memory=768m --memory-swap=768m --pids-limit=128
-e BENCH_MODE=integration. Esperar seis testes aprovados, zero
falhas, zero cancelamentos, zero skips. Os testes de integração
foram adicionados mas não executados pelo assistente.
Não confundir aprovação com teste de falhas simultâneas de 100
equipamentos ou benchmark de retenção de milhões de registros.

## Resultado observado — 07/12/2026 (BRT)

Imagem lock-integration construída com API ecaf5bd e simulador 7245f02.
Execução isolada: 0,5 vCPU, 768 MiB, rede none, PostgreSQL descartável.
Resultado fornecido pelo desenvolvedor: 6 testes aprovados, zero falhas,
zero cancelamentos, zero skips, saída 0, duração 1367,699977 ms.

| Teste | Duração (ms) | Resultado |
|---|---:|---|
| Migration 008, coletores, consultas e retenção | 408,876917 | OK |
| Reutilização do mesmo backend e exclusão mútua | 102,868247 | OK |
| Exclusão entre coleta e alteração de configuração | 83,626516 | OK |
| Exclusividade e descarte do lock global | 30,848014 | OK |
| Descarte por lock reentrante residual | 81,861217 | OK |
| Perda real do backend e descarte | 127,640767 | OK |

Somando à suíte de 296 aprovações anteriores, são 302 testes distintos
aprovados (o teste de armazenamento anteriormente ignorado foi executado
nesta rodada). Aviso experimental de MockTimers não é falha.
Homologação dos locks concluída no escopo dos testes. Não comprova
resiliência da frota inteira, retenção em escala ou capacidade comercial.
Próximo ensaio: mesma imagem throughput-v2 e condições do benchmark
saudável, alterando apenas SIM_LATENCY_MS de 80 para 135. Usar cota de
0,5 vCPU; interromper em caso de degradação da infraestrutura operacional.
Nenhuma alteração no código da API ou banco operacional nesta etapa.
Fonte: saída de terminal do desenvolvedor; sem execução independente.
