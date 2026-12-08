# Resiliência — perfil de filiais

Execução em 07/12/2026 BRT (08/12 UTC), API ecaf5bd, simulador
158bd26, 100 equipamentos/3 WANs/1 peer, 135 ms, 0,5 vCPU,
768 MiB, 360 s nominais. Duração 366,656563044 s, saída 0.
22924 métricas, 14003 requisições, 219 leituras, P95 leitura 84,28 ms,
11 chamadas logError (categorias não fornecidas), zero erros de
leitura/locks, OOM zero. CPU aproximada 26,0% de um núcleo incluindo
inicialização; pico RAM 291,98 MiB. 100 online efetivos nas duas últimas
amostras, nenhum incidente aberto, 3127 locks adquiridos e 3126
devolvidos antes de soltar lock global. Pool final 21/20 ociosas/0 espera.
P95 hardware/WAN/WG 69,50/36,04/70,86 s, máximos 136,71/147,41/147,23 s.
Idade máxima status na última amostra ativa 17,53 s, acima de 12 s.
Não há métricas separadas dos 96 equipamentos saudáveis neste relatório.

Falhas iniciadas aproximadamente 01:49:17 UTC por 90 s:
SIM-001 reboot, incidente equipment_unreachable de 01:49:17.719
até 01:50:54.830; SIM-002 timeout, equipment_unreachable de
01:49:29.471 até 01:50:57.101; SIM-004 auth_error,
equipment_auth_error de 01:49:26.125 até 01:50:56.076.
Recuperações efetivas cerca de 7,82 / 10,09 / 9,07 s após fim
injetado, respectivamente; timestamps representam primeira observação
da sequência confirmada, não instante exato de exibição. Os três
incidentes foram observados encerrados em 01:51:07.901.
SIM-003 ficou online, sem incidente WAN. Inspeção da API confirma
linkDiscoveryService.discoverLink retorna pathVerified:false
intencionalmente; linkCollector só classifica internetStatus com caminho
verificado; linkEventService exige pathVerified:true para qualidade.
Não é evidência de falha da máquina de estados; é limitação funcional
de isolamento WAN ainda não implementado. Não forçar true no simulador
ou produção; validar isolamento real antes de habilitar alertas de
perda, latência e internet down. Não há amostras individuais de perda
no trecho fornecido, nem classificação das 11 chamadas logError.
Resiliência de disponibilidade aprovada nos casos observados; alertas
WAN e cadências sob falha não integralmente homologados.

## Ensaio de retenção
Modo BENCH_MODE=retention, PostgreSQL descartável, sem simulador,
Scheduler ou credenciais reais. 100 equipamentos, 3 WANs/1 peer,
43 registros nominais por equipamento/minuto, 1.040.600 linhas
sintéticas: 516000 de 31 dias, 516000 de 3 dias, 4300 de 400 dias,
4300 recentes. Janela de 120 minutos em cada grupo intermediário.
Executa política real 2/30/365 e lotes padrão até drenar backlog,
máximo 40 rodadas. Confere preservação de count/sum/min/max por série,
expiração, conservação de registros recentes e idempotência. Mede
tempos e tamanhos físicos (DELETE não reduz necessariamente arquivo).
Não equivale a retenção contínua em produção nem mede concorrência
com coleta, WAL de longo prazo, ou capacidade de disco de 365 dias.
Código do novo modo ainda não executado. Nenhuma alteração na API.
Fonte: logs do desenvolvedor e inspeção do código GitHub.
