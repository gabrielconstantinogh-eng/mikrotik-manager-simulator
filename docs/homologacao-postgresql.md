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
