// Bounded synthetic retention test; never point at a host database.
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
assert.equal(process.env.BENCH_MODE,'retention');
assert.equal(process.env.DB_HOST,'/lab/socket');
assert.equal(process.env.DB_NAME,'sim_benchmark');
const pool=require('/opt/api/src/config/database');
const {runMetricRetention,calculateCutoffs}=require('/opt/api/src/modules/monitoring/retention/metricRetentionService');
const log=(kind,data)=>console.log(JSON.stringify({kind,time:new Date().toISOString(),...data}));
const day=86400000;
const now=new Date();
const hour=Math.floor(now.getTime()/3600000)*3600000;
const windows=[
 {days:400,minutes:1,expected:4300},
 {days:31,minutes:120,expected:516000},
 {days:3,minutes:120,expected:516000},
 {days:0,minutes:1,expected:4300}
].map(w=>({...w,start:new Date(hour-(w.days? w.days*day:3600000)).toISOString()}));
const seedSql=`
WITH series AS (
 SELECT e.id AS equipment_id,NULL::bigint AS interface_id,NULL::bigint AS peer_id,
 m.metric_type,m.unit,60 AS step_s,m.value
 FROM equipments e CROSS JOIN (VALUES
 ('cpu_load','percent',35),('memory_usage','percent',40),('disk_usage','percent',50),('uptime','seconds',86400)
 ) AS m(metric_type,unit,value)
 UNION ALL
 SELECT i.equipment_id,i.id,NULL::bigint,m.metric_type,m.unit,30,m.value
 FROM monitoring_interfaces i CROSS JOIN (VALUES
 ('rx_rate','bps',800000),('tx_rate','bps',200000),('probe_latency_avg','ms',25),
 ('probe_packet_loss','percent',0),('probe_packets_sent','packets',6),('probe_packets_received','packets',6)
 ) AS m(metric_type,unit,value)
 WHERE i.classification IN ('wan_primary','wan_secondary')
 UNION ALL
 SELECT p.equipment_id,p.interface_id,p.id,m.metric_type,m.unit,60,m.value
 FROM monitoring_wireguard_peers p CROSS JOIN (VALUES
 ('wireguard_handshake_age','seconds',15),('wireguard_rx_rate','bps',10000),('wireguard_tx_rate','bps',5000)
 ) AS m(metric_type,unit,value)
)
INSERT INTO monitoring_metrics(equipment_id,interface_id,peer_id,metric_type,unit,value,collected_at)
SELECT equipment_id,interface_id,peer_id,metric_type,unit,value::double precision,
       $1::timestamptz + (g.n*step_s)*interval '1 second'
FROM series CROSS JOIN LATERAL generate_series(0,($2::int*60/step_s)-1) AS g(n)`;
const range=(w)=>[w.start,new Date(Date.parse(w.start)+w.minutes*60000).toISOString()];
async function aggregate(w,resolution=0){
 const args=range(w);
 const fields='equipment_id,interface_id,peer_id,metric_type,unit';
 const sql=resolution===0?
 `SELECT ${fields},count(*)::bigint AS samples,sum(value) AS total,min(value) AS minimum,max(value) AS maximum
 FROM monitoring_metrics WHERE collected_at >= $1 AND collected_at < $2 GROUP BY ${fields} ORDER BY ${fields}`:
 `SELECT ${fields},sum(sample_count)::bigint AS samples,sum(value_sum) AS total,min(value_min) AS minimum,max(value_max) AS maximum
 FROM monitoring_metric_rollups WHERE bucket_start >= $1 AND bucket_start < $2 AND resolution_seconds=$3
 GROUP BY ${fields} ORDER BY ${fields}`;
 return (await pool.query(sql,resolution?[...args,resolution]:args)).rows;
}
async function stats(){
 const {rows:[r]}=await pool.query(`SELECT
 (SELECT count(*) FROM monitoring_metrics) AS raw_rows,
 (SELECT count(*) FROM monitoring_metric_rollups WHERE resolution_seconds=300) AS five_rows,
 (SELECT count(*) FROM monitoring_metric_rollups WHERE resolution_seconds=3600) AS hourly_rows,
 (SELECT coalesce(sum(sample_count),0) FROM monitoring_metric_rollups WHERE resolution_seconds=300) AS five_samples,
 (SELECT coalesce(sum(sample_count),0) FROM monitoring_metric_rollups WHERE resolution_seconds=3600) AS hourly_samples,
 pg_total_relation_size('monitoring_metrics') AS raw_bytes,
 pg_total_relation_size('monitoring_metric_rollups') AS rollup_bytes,
 pg_database_size(current_database()) AS db_bytes`);
 return r;
}
async function main(){
 const {rows:[db]}=await pool.query("SELECT current_database() AS db,current_setting('data_directory') AS dir,(SELECT count(*)::int FROM equipments) AS n");
 assert.equal(db.db,'sim_benchmark');assert.equal(db.dir,'/lab/pg');assert.equal(db.n,0);
 log('retention_start',{apiRevision:fs.readFileSync(__dirname+'/api-revision.txt','utf8').trim(),now,windows,cutoffs:calculateCutoffs(now)});
 await pool.query("INSERT INTO equipments(name,host,username) SELECT 'RET-'||n,'10.10.0.2','synthetic' FROM generate_series(1,100) n");
 await pool.query(`INSERT INTO monitoring_interfaces(equipment_id,routeros_id,name,type,classification,running)
 SELECT e.id,'*'||n,CASE WHEN n=4 THEN 'wg-lab' ELSE 'wan'||n END,
 CASE WHEN n=4 THEN 'wg' ELSE 'ether' END,
 CASE WHEN n=4 THEN 'wireguard' WHEN n=1 THEN 'wan_primary' ELSE 'wan_secondary' END,true
 FROM equipments e CROSS JOIN generate_series(1,4) n`);
 const wg=(await pool.query("SELECT equipment_id,id FROM monitoring_interfaces WHERE classification='wireguard'")).rows;
 for(const row of wg){
   const key=createHash('sha256').update('retention:'+row.equipment_id).digest('base64');
   await pool.query("INSERT INTO monitoring_wireguard_peers(equipment_id,interface_id,routeros_id,public_key,status) VALUES($1,$2,'*101',$3,'active')",[row.equipment_id,row.id,key]);
 }
 const start=performance.now();
 let inserted=0;
 for(const w of windows){
   let count=0;
   for(let m=0;m<w.minutes;m+=10){
     const minutes=Math.min(10,w.minutes-m);
     const ts=new Date(Date.parse(w.start)+m*60000).toISOString();
     count+=(await pool.query(seedSql,[ts,minutes])).rowCount;
   }
   assert.equal(count,w.expected);inserted+=count;
   log('retention_seed',{days:w.days,rows:count,total:inserted,elapsedMs:performance.now()-start});
 }
 await pool.query('ANALYZE monitoring_metrics');
 const before=await stats();
 assert.equal(Number(before.raw_rows),1040600);
 const expected=[];
 for(const w of windows)expected.push(await aggregate(w));
 log('retention_before',before);
 let processed=0,stageMs=0;
 const began=performance.now();
 for(let run=1;run<=40;run++){
   const result=await runMetricRetention({now});
   assert.equal(result.skipped,false);
   processed+=result.raw.sourceRows;stageMs+=result.durationMs;
   log('retention_run',{run,processed,raw:result.raw,fiveMinute:result.fiveMinute,hourly:result.hourly,durationMs:result.durationMs});
   if(!result.raw.limitReached&&!result.fiveMinute.limitReached&&!result.hourly.limitReached)break;
   assert.ok(run<40,'Retention did not drain bounded backlog');
 }
 const after=await stats();
 assert.equal(processed,1036300);
 assert.equal(Number(after.raw_rows),4300);
 assert.equal(Number(after.five_samples),516000);
 assert.equal(Number(after.hourly_samples),516000);
 assert.deepEqual(await aggregate(windows[3]),expected[3]);
 assert.deepEqual(await aggregate(windows[2],300),expected[2]);
 assert.deepEqual(await aggregate(windows[1],3600),expected[1]);
 assert.equal((await aggregate(windows[0],3600)).length,0);
 const repeat=await runMetricRetention({now});
 assert.equal(repeat.raw.sourceRows,0);assert.equal(repeat.fiveMinute.sourceRows,0);assert.equal(repeat.hourly.deletedRows,0);
 log('retention_end',{ok:true,inserted,processed,stageMs,elapsedMs:performance.now()-began,before,after,repeat,checks:'recent raw preserved; sample count/sum/min/max by series preserved at both resolutions; old hourly expired; rerun idempotent'});
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>pool.end());
