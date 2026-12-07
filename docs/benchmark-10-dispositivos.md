# Primeiro benchmark — 10 MikroTiks (07/12/2026)

## Ambiente e revisão

VPS operacional Ubuntu 24.04, 1 vCPU, aproximadamente 1,9 GiB de RAM.
Docker Engine 29.10.1 instalado e validado pelo desenvolvedor; WireGuard,
API HTTPS e Electron continuavam operacionais após a instalação.
Simulador c5a66e1; API de referência 2d6cbb5. Container isolado com
`--network none`, 0,5 vCPU, 768 MiB de RAM, sem swap adicional,
128 PIDs, PostgreSQL descartável, Node 22. Dez dispositivos, duas
WANs e cinco peers por dispositivo, três leitores do overview,
latência REST padrão 80 ms e ping adicional padrão 750 ms.
Duração nominal 180 s; runner reportou 185,574673729 s incluindo
encerramento e espera dos leitores.

## Resultados observados

| Indicador | Resultado |
|---|---:|
| Equipamentos online | 10/10 |
| Peers no inventário | 50 |
| Métricas históricas | 1.066 |
| Requisições REST do simulador | 579 |
| Leituras do overview | 111 |
| Erros de coleta / leitura registrados | 0 / 0 |
| Incidentes abertos | 0 |
| P95 de leitura do overview | 47,214495 ms |
| P95 event loop | 21,200895 ms |
| Banco completo | 9.510.247 bytes |
| Relação histórica incluindo índices | 401.408 bytes |
| Memória de pico do cgroup | 168.243.200 bytes |
| RSS do runner/engine no final | 79.147.008 bytes |
| CPU acumulada cgroup | 12.439.452 us |
| Períodos com throttling / total | 71 / 1656 |
| Eventos OOM / OOM kill | 0 / 0 |

A CPU acumulada inclui inicialização; dividida pela duração do runner
resulta em aproximadamente 6,7% de um núcleo (estimativa, não média
instrumentada de todo o ciclo). Entre amostras 23:25:55.010 e
23:26:25.052, o consumo foi aproximadamente 4,2% de um núcleo.
O desenvolvedor observou pico de 100% na construção da imagem
e CPU total do host em torno de até 25% durante o ensaio.

## Cadência das coletas

| Métrica representativa | Intervalo configurado | P95 observado | Máximo observado |
|---|---:|---:|---:|
| CPU | 60 s | 68,05 s | 68,08 s |
| Pacotes enviados WAN | 30 s | 39,92 s | 40,01 s |
| Handshake WireGuard | 60 s | 66,39 s | 67,92 s |

Todas as 13 séries presentes no relatório cobriram os dez equipamentos.
A última amostra com Scheduler em execução apresentou idade máxima de
status de 12,18 s. Os 17,13 s da amostra final incluem o encerramento
do Scheduler; não representam a cadência em regime. O pool tinha zero
espera nas amostras fornecidas, não necessariamente durante todo o ensaio.

O Scheduler limita três equipamentos simultâneos, reavalia a fila
a cada dois segundos e agenda coletas a partir da conclusão anterior.
As sondagens WAN são sequenciais por equipamento. Duas WANs com dois
destinos cada exigem aproximadamente 4 x (80 + 750) ms só de resposta
sintética dos pings. Há evidência de desvio de cadência antes da
saturação média de CPU; é hipótese de gargalo de agendamento/I/O, a
confirmar com mais carga. Houve throttling em alguns períodos.

A mensagem final "Session terminated, killing shell... ...killed."
ocorreu após o registro end e o encerramento do Scheduler, compatível
com a finalização do runuser do simulador no trap EXIT. O código de saída
do container não foi fornecido. Não comprova OOM, nem garante que todos
os passos de limpeza terminaram normalmente.

## Conclusão e próximo ensaio

Aprovado funcionalmente como smoke test; não aprovado como comprovação
de cumprimento estrito das cadências ou capacidade comercial. Próxima
etapa proposta: 25 dispositivos com as mesmas condições de CPU, RAM,
WANs, peers, latência e leitores, duração de 300 s para mais amostras.
Não mudar a concorrência do engine antes de obter uma segunda referência.

O banco começa vazio e o ensaio é curto: tamanho total não equivale a
crescimento por dia, não mede retenção de 2/30/365 dias. Leitores chamam
o serviço real de overview, não o HTTP Fastify completo. Simulador
compartilha o limite de CPU/RAM com o banco e o engine. As amostras são
cumulativas e os p95 de intervalos ainda têm poucas observações.

Fonte: trecho final de logs e observações visuais fornecidos pelo
desenvolvedor; não houve acesso SSH ou execução independente pelo
assistente.
