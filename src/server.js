const https=require('node:https');
const fs=require('node:fs');
const { timingSafeEqual }=require('node:crypto');
const {makeFleet,integer,ENDPOINTS}=require('./devices');
function equal(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);}
function createSimulator({fleet,tls,password,adminToken,host='127.0.0.1',basePort=18443}) {
    if(!password||!adminToken||password===adminToken)throw new Error('Separate nonempty lab secrets required');
    basePort=integer(basePort,1024,65435,'basePort');
    if(!['127.0.0.1','10.10.0.2'].includes(host))throw new Error('Invalid isolated lab bind address');
    const servers=[],sockets=new Set();
    const stats={requests:0,active:0,peakActive:0,byEndpoint:{},statuses:{}};
    const basic='Basic '+Buffer.from('sim-monitor:'+password).toString('base64');
    function listen(server,port){return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});}
    function serverFor(id) {
        const server=https.createServer(tls,async(req,res)=>{
            const finish=(status,data)=>{if(res.destroyed||res.writableEnded)return;stats.statuses[status]=(stats.statuses[status]||0)+1;res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));};
            const url=new URL(req.url,'https://localhost');
            if(id===0){
                if(!equal(req.headers.authorization,'Bearer '+adminToken))return finish(401,{error:'unauthorized'});
                if(req.method==='GET'&&url.pathname==='/stats')return finish(200,{...stats,count:fleet.count,wans:fleet.wans,peers:fleet.peers,lans:fleet.lans,vlans:fleet.vlans,vlanEvery:fleet.vlanEvery});
                if(req.method==='POST'&&url.pathname==='/scenario'){
                    try{const data=await readBody(req);return finish(200,fleet.change(data.id,data.mode,data.seconds,data.loss));}catch{return finish(400,{error:'invalid scenario'});}
                }
                return finish(404,{error:'not found'});
            }
            stats.requests++;stats.active++;stats.peakActive=Math.max(stats.peakActive,stats.active);
            res.once('close',()=>stats.active--);
            const endpoint=url.pathname.slice(5);
            if(!url.pathname.startsWith('/rest/')||!ENDPOINTS.includes(endpoint))return finish(404,{error:'not found'});
            stats.byEndpoint[endpoint]=(stats.byEndpoint[endpoint]||0)+1;
            if(!equal(req.headers.authorization,basic))return finish(401,{error:'unauthorized'});
            if(req.method!==(endpoint==='/ping'?'POST':'GET'))return finish(405,{error:'method'});
            const d=fleet.get(id);
            if(['offline','reboot'].includes(d.mode)){req.socket.destroy();return;}
            if(d.mode==='auth_error')return finish(403,{error:'synthetic auth error'});
            if(d.mode==='api_error')return finish(500,{error:'synthetic API error'});
            let body={};try{if(endpoint==='/ping')body=await readBody(req);}catch{return finish(400,{error:'invalid body'});}
            const delay=d.mode==='timeout'?15000:d.mode==='slow'?3000:fleet.latencyMs+(endpoint==='/ping'?fleet.pingMs:0);
            const timer=setTimeout(()=>{
                try{
                    let data=fleet.response(id,endpoint,body);
                    const props=url.searchParams.get('.proplist');
                    if(props&&Array.isArray(data)){const keys=props.split(',');data=data.map(row=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])));}
                    finish(200,data);
                }catch{finish(400,{error:'invalid request'});}
            },delay);
            res.once('close',()=>clearTimeout(timer));
        });
        server.on('connection',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket));});
        server.requestTimeout=20000;server.headersTimeout=10000;
        return server;
    }
    async function start(){
        try{for(let id=0;id<=fleet.count;id++){const server=serverFor(id);servers.push(server);await listen(server,basePort+id);}}
        catch(error){await stop();throw error;}
    }
    async function stop(){for(const socket of sockets)socket.destroy();await Promise.all(servers.map(s=>new Promise(resolve=>s.close(()=>resolve()))));}
    return {start,stop,stats};
}
async function readBody(req){
    let size=0;const chunks=[];
    for await(const chunk of req){size+=chunk.length;if(size>4096)throw new Error('body too large');chunks.push(chunk);}
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function main(){
    const e=process.env;
    const fleet=makeFleet({count:e.SIM_COUNT??10,wans:e.SIM_WANS??2,peers:e.SIM_PEERS??5,lans:e.SIM_LANS??0,vlans:e.SIM_VLANS??0,vlanEvery:e.SIM_VLAN_EVERY??3,latencyMs:e.SIM_LATENCY_MS??80,pingMs:e.SIM_PING_MS??750});
    const app=createSimulator({fleet,tls:{key:fs.readFileSync(e.SIM_TLS_KEY),cert:fs.readFileSync(e.SIM_TLS_CERT)},password:e.SIM_PASSWORD,adminToken:e.SIM_ADMIN_TOKEN,host:e.SIM_HOST??'127.0.0.1',basePort:e.SIM_BASE_PORT??18443});
    await app.start();console.log('Simulator ready on loopback: '+fleet.count+' devices');
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.stop().then(()=>process.exit(0)));
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={createSimulator};
