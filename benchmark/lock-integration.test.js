const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setTimeout:sleep}=require('node:timers/promises');
const {Pool}=require('/opt/api/node_modules/pg');
const {acquireMonitoringLock,MONITORING_LOCK_ID,getLockStats}=require('/opt/api/src/modules/monitoring/engine/monitoringLockService');
const {lockConfigWrite,equipmentLockKey}=require('/opt/api/src/modules/monitoring/configuration/monitoringConfigGuard');

assert.equal(process.env.BENCH_MODE,'integration');
assert.equal(process.env.DB_HOST,'/lab/socket');
assert.equal(process.env.DB_NAME,'sim_benchmark');

async function withPools(work) {
    const config={host:'/lab/socket',port:5432,database:'sim_benchmark',user:'postgres',password:'',
        connectionTimeoutMillis:3000,query_timeout:3000,idleTimeoutMillis:10000};
    const primary=new Pool({...config,max:1});
    const peer=new Pool({...config,max:2});
    const handles=[];
    let client;
    let physical=0;
    primary.on('connect',()=>physical++);
    primary.on('error',()=>{});
    peer.on('error',()=>{});
    const database={connect:async()=>{client=await primary.connect();return client;}};
    const acquire=async(id,callback=()=>{},reuse=true,db=database)=>{
        const lock=await acquireMonitoringLock(db,callback,id,{reuse});
        if(lock)handles.push(lock);
        return lock;
    };
    try{
        const {rows:[row]}=await primary.query("SELECT current_database() AS db, current_setting('data_directory') AS dir");
        assert.equal(row.db,'sim_benchmark');
        assert.equal(row.dir,'/lab/pg');
        await work({primary,peer,acquire,client:()=>client,physical:()=>physical});
    }finally{
        for(const handle of handles.reverse())await handle.release().catch(()=>{});
        await Promise.all([primary.end(),peer.end()]);
    }
}

test('Reutiliza o mesmo backend após unlock confirmado e mantém exclusão mútua', {timeout:15000}, async()=>{
    await withPools(async({primary,peer,acquire,client,physical})=>{
        const id=equipmentLockKey('42'),before=getLockStats();
        const first=await acquire(id);assert.ok(first);
        const pid=client().processID;
        assert.equal(await acquire(id,()=>{},true,peer),null);
        await first.release();
        const other=await acquire(id,()=>{},true,peer);assert.ok(other);await other.release();
        const second=await acquire(id);assert.ok(second);
        assert.equal(client().processID,pid);
        assert.equal(physical(),1);
        await second.release();
        const {rows:[row]}=await primary.query("SELECT count(*)::int AS n FROM pg_locks WHERE pid=pg_backend_pid() AND locktype='advisory'");
        assert.equal(row.n,0);
        assert.equal(getLockStats().returned-before.returned,3);
    });
});

test('Lock da coleta exclui alteração de configuração e vice-versa', {timeout:15000}, async()=>{
    await withPools(async({peer,acquire})=>{
        const id=equipmentLockKey('43');
        const lock=await acquire(id);assert.ok(lock);
        const c=await peer.connect();
        try{
            await c.query('BEGIN');
            await assert.rejects(lockConfigWrite(c,'43'),{code:'MONITOR_CONFIG_BUSY'});
            await c.query('ROLLBACK');
            await lock.release();
            await c.query('BEGIN');
            await lockConfigWrite(c,'43');
            assert.equal(await acquire(id),null);
            await c.query('COMMIT');
            const next=await acquire(id);assert.ok(next);await next.release();
        }finally{try{await c.query('ROLLBACK');}finally{c.release();}}
    });
});

test('Lock global permanece exclusivo e sessão é descartada', {timeout:15000}, async()=>{
    await withPools(async({primary,peer,acquire,physical})=>{
        const first=await acquire(MONITORING_LOCK_ID);assert.ok(first);
        assert.equal(await acquire(MONITORING_LOCK_ID,()=>{},true,peer),null);
        const before=getLockStats();
        await first.release();
        assert.equal(getLockStats().discarded-before.discarded,1);
        assert.equal(primary.totalCount,0);
        await primary.query('SELECT 1');
        assert.equal(physical(),2);
    });
});

test('Lock reentrante residual força descarte da sessão', {timeout:15000}, async()=>{
    await withPools(async({primary,peer,acquire,client})=>{
        const id=equipmentLockKey('44');
        const lock=await acquire(id);assert.ok(lock);
        const {rows:[row]}=await client().query('SELECT pg_try_advisory_lock($1::bigint) AS acquired',[id]);
        assert.equal(row.acquired,true);
        await assert.rejects(lock.release(),/Sessão do lock não está limpa/);
        assert.equal(primary.totalCount,0);
        let next=null;
        for(let attempt=0;attempt<30&&!next;attempt++){
            next=await acquire(id,()=>{},true,peer);
            if(!next)await sleep(50);
        }
        assert.ok(next,'Lock residual deve desaparecer quando o backend termina');
        await next.release();
    });
});

test('Perda real do backend notifica uma vez e não reutiliza conexão', {timeout:15000}, async()=>{
    await withPools(async({primary,peer,acquire,client,physical})=>{
        const id=equipmentLockKey('45');
        let losses=0;
        const lock=await acquire(id,()=>losses++);assert.ok(lock);
        const pid=client().processID;
        const {rows:[row]}=await peer.query('SELECT pg_terminate_backend($1) AS terminated',[pid]);
        assert.equal(row.terminated,true);
        for(let attempt=0;attempt<60&&!losses;attempt++)await sleep(50);
        assert.equal(losses,1);
        await lock.release();
        assert.equal(primary.totalCount,0);
        const next=await acquire(id);assert.ok(next);
        assert.equal(physical(),2);
        await next.release();
        assert.equal(losses,1);
    });
});
