# MikroTik Manager — RouterOS Simulator

Laboratório de capacidade, não um RouterOS completo. Respostas REST sintéticas sobre HTTPS, até 100 dispositivos, múltiplas WANs e peers, falhas controladas, contadores e uptime. Não transmite pings reais nem configura roteadores.

## Teste local do núcleo

Node.js 22 ou superior. Sem dependências externas.

```sh
npm test
```

## Benchmark isolado

Requer Docker Engine, Git e Bash no host Linux. A imagem copia exclusivamente arquivos versionados do simulador e da API estável 2d6cbb5, sem .env, chaves ou dados reais. Instala PostgreSQL e usa Node 22. O benchmark executa o Scheduler, coletores, locks e serviço de leitura da API real. Não executa Fastify/HTTP da API nem Electron. A rede do container é desabilitada; somente loopback com endereço 10.10.0.2 dentro do namespace, portas REST individuais, CA sintética e PostgreSQL descartável via socket. Não montar diretórios do host, publicar portas ou usar --privileged / --network host.

Em uma máquina de laboratório, construir a imagem (requer internet e acesso à revisão Git da API):

```sh
bash benchmark/build.sh /caminho/mikrotik-manager-api
```

Começar pequeno. Em VPS operacional, limites conservadores, e interromper se o serviço real degradar. Preferir máquina dedicada; não executar simultaneamente múltiplas instâncias. Exemplo de smoke test de 10 dispositivos, 2 WANs e 5 peers:

```sh
docker run --rm --name mk-lab --network none --cap-add NET_ADMIN \
  --cpus=.5 --memory=768m --memory-swap=768m --pids-limit=128 \
  -e SIM_COUNT=10 -e BENCH_SECONDS=180 -e BENCH_CLIENTS=3 \
  mikrotik-simulator-lab:0.1
```

Parar com docker stop -t 60 mk-lab. Nenhuma alteração de banco ou serviço de produção. O limite de recursos inclui simulador e PostgreSQL de teste. Não equivale a benchmark de uma VPS dedicada de 1 vCPU / 2 GiB; Docker, simulador local, versão Node e latência sintética também afetam resultados.

Em host dedicado, repetir com SIM_COUNT=25,50,100, ajustando limites e duração. BENCH_SCENARIO=mixed injeta reboot, timeout, perda e erro de autenticação após 30 s. SIM_LATENCY_MS (padrão 80) e SIM_PING_MS (750) representam tempo de resposta REST e duração adicional da sondagem. BENCH_SECONDS aceita 60–1800. BENCH_CLIENTS simula 0–10 leitores do overview a cada 5 s. Não usa credenciais reais.

A saída JSON registra amostras a cada 10 s, cobertura por métrica, intervalos p95/máximos entre coletas, métricas persistidas, status, peers, tamanho do banco, ocupação do pool, atraso do event loop, tempos de leitura, erros e estatísticas cgroup. A primeira passagem não gera taxas sem contador anterior. Não considerar aprovado apenas por cadastrar 100 equipamentos: verificar cobertura, cadências e atrasos. A coleta de WAN continua respeitando pathVerified=false da API: o simulador não comprova isolamento físico de caminhos.

A suíte e o benchmark devem ser executados antes de considerar a implementação homologada. Ainda não mede retenção de dados com mais de 2 dias, HTTP da API, TLS por VPN real, throughput de disco de longo prazo nem latência visual do Electron. Não declarar capacidade comercial a partir de um smoke test.
