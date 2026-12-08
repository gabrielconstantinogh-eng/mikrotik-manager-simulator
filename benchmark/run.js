const assert=require('node:assert/strict');
const {performance,monitorEventLoopDelay}=require('node:perf_hooks');
const {setTimeout:sleep}=require('node:timers/promises');
const fs=require('node:fs');
const {control}=require('./control');
const {integer}=require('../src/devices');
const api='/opt/api/src/';
const apiRevision=fs.readFileSync(__dirname+'/api-revision.txt','utf8').trim();
if(process.env.DB_NAME!=='sim_benchmark'||process.env.DB_HOST!=='/lab/socket'||process.env.SIM_HOST!=='10.10.0.2')throw Error('Disposable lab environment required');
const pool=require(api+'config/database');
const Scheduler=require(api+'modules/monitoring/engine/monitoringScheduler');
const {acquireMonitoringLock,getLockStats}=require(api+'modules/monitoring/engine/monitoringLockService');
const poolEvents={connect:0,remove:0};
pool.on('connect',()=>poolEvents.connect++);
pool.on('remove',()=>poolEvents.remove++);
const {saveSettings}=require(api+'modules/monitoring/configuration/monitoringRepository');
const {createMonitoringReadService}=require(api+'modules/monitoring/read/monitoringReadService');
const {createMonitoringReadRepository}=require(api+'modules/monitoring/read/monitoringReadRepository');
const n=integer(process.env.SIM_COUNT??10,1,100,'count'),wans=integer(process.env.SIM_WANS??2,1,5,'wans');
const duration=integer(process.env.BENCH_SECONDS??180,60,1800,'duration');
const clients=integer(process.env.BENCH_CLIENTS??3,0,10,'clients');
const scenario=process.env.BENCH_SCENARIO??'healthy';
if(!['healthy','mixed'].includes(scenario))throw Error('Invalid scenario');
if(scenario==='mixed'&&(n<4||duration<300))throw Error('Mixed scenario requires at least 4 devices and 300 seconds');
const eventLoop=monitorEventLoopDelay({resolution:20});
let scheduler,lock,stop=false,readTimes=[],readErrors=0,collectionErrors=0;
const log=(kind,value)=>console.log(JSON.stringify({kind,time:new Date().toISOString(),...value}));
const faultTargets=[{id:1,mode:'reboot',seconds:90},{id:2,mode:'timeout',seconds:90},{id:3,mode:'degraded',seconds:90,loss:67},{id:4,mode:'auth_error',seconds:90}];
const faultHistory=[],faultInjection=[];
let previousFaultState='';
async function observeFaults(){
  const {rows:states}=await pool.query("SELECT e.name,s.status,s.last_check_at,s.last_success_at FROM monitoring_settings s JOIN equipments e ON e.id=s.equipment_id WHERE e.name IN ('SIM-001','SIM-002','SIM-003','SIM-004') ORDER BY e.name");
  const {rows:events}=await pool.query("SELECT e.name,v.interface_id,v.event_type,v.started_at,v.resolved_at FROM monitoring_events v JOIN equipments e ON e.id=v.equipment_id ORDER BY v.started_at,v.id");
  const state=JSON.stringify({states:states.map(x=>[x.name,x.status]),events:events.map(x=>[x.name,x.interface_id,x.event_type,x.started_at,x.resolved_at])});
  if(state!==previousFaultState){
    previousFaultState=state;
    faultHistory.push({time:new Date().toISOString(),states,events});
  }
  return {states,events};
}
const pct=(a,p)=>a.length?[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:null;
async function seed(){
  const {rows}=await pool.query('SELECT count(*)::int AS n FROM equipments');
  assert.equal(rows[0].n,0,'Refusing nonempty database');
  for(let i=1;i<=n;i++){
    const {rows:[row]}=await pool.query("INSERT INTO equipments(name,host,username) VALUES($1,'10.10.0.2','sim-monitor') RETURNING id",['SIM-'+String(i).padStart(3,'0')]);
    await saveSettings(row.id,{enabled:true,restPort:18443+i,username:'sim-monitor',password:process.env.SIM_PASSWORD});
    // Pre-classification is deterministic; real collector replaces counters
    // and timestamps, preserving classifications.
    for(let j=1;j<=wans;j++)await pool.query("INSERT INTO monitoring_interfaces(equipment_id,routeros_id,name,type,classification,alerts_enabled) VALUES($1,$2,$3,'ether',$4,true)",[row.id,'*'+j,'wan'+j,j===1?'wan_primary':'wan_secondary']);
  }
}
async function sample(){
  const {rows:[db]}=await pool.query("SELECT pg_database_size(current_database())::bigint AS bytes, pg_total_relation_size('monitoring_metrics')::bigint AS metric_bytes, (SELECT count(*) FROM monitoring_metrics) AS metrics, (SELECT count(*) FROM monitoring_settings WHERE status='online') AS online, (SELECT count(*) FROM monitoring_settings WHERE last_check_at IS NULL) AS unchecked, (SELECT max(extract(epoch FROM now()-last_check_at)) FROM monitoring_settings) AS max_status_age_s, (SELECT count(*) FROM monitoring_wireguard_peers) AS peers, (SELECT count(*) FROM monitoring_events WHERE resolved_at IS NULL) AS open_events");
  const {rows:gaps}=await pool.query("WITH samples AS (SELECT equipment_id,interface_id,peer_id,metric_type,collected_at,extract(epoch FROM collected_at-lag(collected_at) OVER(PARTITION BY equipment_id,interface_id,peer_id,metric_type ORDER BY collected_at,id)) AS gap FROM monitoring_metrics WHERE metric_type IN ('cpu_load','probe_packets_sent','wireguard_handshake_age')) SELECT metric_type,count(gap)::int AS intervals,round(percentile_cont(0.95) WITHIN GROUP(ORDER BY gap)::numeric,2) AS p95_s,round(max(gap)::numeric,2) AS max_s FROM samples GROUP BY metric_type ORDER BY metric_type");
  const {rows:coverage}=await pool.query("SELECT metric_type,count(DISTINCT equipment_id)::int AS equipment_coverage FROM monitoring_metrics GROUP BY metric_type ORDER BY metric_type");
  const effective=(await createMonitoringReadService(createMonitoringReadRepository(pool)).getOverview({limit:100,offset:0})).summary;
  let cgroup={};for(const key of ['cpu.stat','memory.current','memory.peak','memory.events']){try{cgroup[key]=fs.readFileSync('/sys/fs/cgroup/'+key,'utf8').trim();}catch{}}
  log('sample',{phase:scheduler.running?'running':'stopped',db,effective,gaps,coverage,pool:{total:pool.totalCount,idle:pool.idleCount,waiting:pool.waitingCount,...poolEvents},locks:getLockStats?.()??null,engine:{inFlight:scheduler.inFlight.size,rss:process.memoryUsage().rss,eventLoopP95Ms:eventLoop.percentile(95)/1e6,collectionErrors},read:{count:readTimes.length,errors:readErrors,p95Ms:pct(readTimes,.95)},sim:await control('/stats'),cgroup});
}
async function readLoop(service){
  while(!stop){const t=performance.now();try{await service.getOverview({limit:100,offset:0});readTimes.push(performance.now()-t);}catch{readErrors++;}await sleep(5000);}
}
async function main(){
  await seed();lock=await acquireMonitoringLock(pool,()=>process.exit(1));assert.ok(lock);
  scheduler=new Scheduler();const original=scheduler.logError.bind(scheduler);scheduler.logError=m=>{collectionErrors++;original(m);};
  eventLoop.enable();const started=performance.now();scheduler.start();
  const service=createMonitoringReadService(createMonitoringReadRepository(pool));
  const readers=Array.from({length:clients},()=>readLoop(service));
  const signals=['SIGTERM','SIGINT'];for(const sig of signals)process.once(sig,()=>{stop=true;});
  let mixed=false;
  try{
    log('start',{n,wans,peers:Number(process.env.SIM_PEERS??5),lans:Number(process.env.SIM_LANS??0),vlans:Number(process.env.SIM_VLANS??0),vlanEvery:Number(process.env.SIM_VLAN_EVERY??3),clients,duration,scenario,apiRevision,node:process.version,engineConfig:scheduler.config??{workers:3,tickMs:2000,startCadence:false,pingParallel:false},poolMax:pool.options.max,lockReuse:process.env.MONITORING_REUSE_LOCK_CONNECTIONS==='1',simLatencyMs:Number(process.env.SIM_LATENCY_MS??80),simPingMs:Number(process.env.SIM_PING_MS??750)});
    while(!stop && performance.now()-started<duration*1000){
      await sleep(10000);
      if(scenario==='mixed'&&!mixed&&performance.now()-started>=90000){
        const overview=await service.getOverview({limit:100,offset:0});
        if(overview.summary.online===n){
          await observeFaults();
          mixed=true;
          for(const target of faultTargets){
            const result=await control('/scenario',target);
            faultInjection.push({...target,requestedAt:new Date().toISOString(),result});
          }
          log('fault_injected',{targets:faultInjection});
        }else if(performance.now()-started>=120000)throw Error('Mixed scenario warmup did not reach all online');
      }
      await sample();
      if(scenario==='mixed'&&mixed)await observeFaults();
    }
  }finally{stop=true;await scheduler.stop();await Promise.allSettled(readers);await sample();if(scenario==='mixed'&&mixed){const final=await observeFaults();log('fault_summary',{injections:faultInjection,history:faultHistory,final});}eventLoop.disable();log('end',{elapsedSeconds:(performance.now()-started)/1000,readErrors,collectionErrors});}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(scheduler?.running)await scheduler.stop();if(lock)await lock.release();await pool.end();});
