const { createHash } = require('node:crypto');
const ENDPOINTS = Object.freeze(['/system/identity','/system/resource','/interface','/ip/address','/ip/route','/interface/wireguard','/interface/wireguard/peers','/ping']);
function integer(value, min, max, name) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw new Error('Invalid '+name);
    return n;
}
function makeFleet({ count = 10, wans = 2, peers = 5, lans = 0, vlans = 0, vlanEvery = 3, latencyMs = 80, pingMs = 750, seed = 1, now = Date.now } = {}) {
    count = integer(count,1,100,'count'); wans = integer(wans,1,5,'wans');
    peers = integer(peers,0,20,'peers'); latencyMs = integer(latencyMs,0,1000,'latencyMs');
    pingMs = integer(pingMs,0,5000,'pingMs'); seed = integer(seed,0,2147483647,'seed');
    lans = integer(lans,0,8,'lans'); vlans = integer(vlans,0,8,'vlans');
    vlanEvery = integer(vlanEvery,1,100,'vlanEvery');
    const started = now();
    const devices = Array.from({length: count},(_,i)=>({ id:i+1, boot:started-86400000-i*1000, mode:'online', until:0, reboot:false, loss:0 }));
    const str = String;
    const key = (id, peer) => createHash('sha256').update(seed+':'+id+':'+peer).digest('base64');
    function get(id) {
        const d = devices[id-1];
        if (!d || d.id !== id) return null;
        if (d.until && now() >= d.until) {
            if (d.reboot) d.boot=d.until;
            d.mode='online'; d.until=0; d.reboot=false;
        }
        return d;
    }
    function change(id, mode, seconds=0, loss=0) {
        const d=get(id); if(!d) throw new Error('Unknown device');
        if(!['online','offline','timeout','auth_error','api_error','slow','reboot','degraded'].includes(mode)) throw new Error('Invalid mode');
        seconds=integer(seconds,0,3600,'seconds'); loss=integer(loss,0,100,'loss');
        if(mode==='reboot'&&!seconds) throw new Error('Reboot needs duration');
        d.mode=mode; d.until=seconds?now()+seconds*1000:0; d.reboot=mode==='reboot'; d.loss=loss;
        return {id,mode,until:d.until};
    }
    function response(id,endpoint,body={}) {
        const d=get(id); if(!d) throw new Error('Unknown device');
        const age=Math.max(0,Math.floor((now()-d.boot)/1000));
        const wave=(age+d.id*17+seed)%120;
        const countBytes=(index,rate)=>str(BigInt(age)*BigInt(rate+index*7919+d.id*13));
        const names=Array.from({length:wans},(_,i)=>'wan'+(i+1));
        // Append LANs/VLANs after existing interfaces to preserve WAN/WG IDs.
        const lanNames=Array.from({length:lans},(_,i)=>'lan'+(i+1));
        const vlanNames=d.id%vlanEvery===0?Array.from({length:vlans},(_,i)=>'vlan'+(100+i)):[];
        switch(endpoint) {
        case '/system/identity':return {name:'SIM-'+str(id).padStart(3,'0')};
        case '/system/resource':return {'board-name':'SIM-hEX','architecture-name':'arm','version':'7.20.1',platform:'MikroTik',cpu:'simulated','cpu-count':'4','cpu-frequency':'880','cpu-load':str(5+wave%55),'total-memory':'268435456','free-memory':str(160000000+wave*100000),'total-hdd-space':'16777216','free-hdd-space':'8388608',uptime:age+'s'};
        case '/interface':return [...names,'bridge-lan','wg-lab',...lanNames,...vlanNames].map((name,i)=>({'.id':'*'+(i+1),name,type:name==='wg-lab'?'wg':name==='bridge-lan'?'bridge':vlanNames.includes(name)?'vlan':'ether',comment:'synthetic',running:'true',disabled:'false','rx-byte':countBytes(i,800000),'tx-byte':countBytes(i,200000),'rx-error':'0','tx-error':'0'}));
        case '/ip/address':return [
            ...names.map((name,i)=>({address:'192.0.2.'+(i*4+2)+'/30',interface:name,'actual-interface':name,disabled:'false',invalid:'false'})),
            ...(lans?[{address:'192.168.10.1/24',interface:'bridge-lan','actual-interface':'bridge-lan',disabled:'false',invalid:'false'}]:[]),
            ...vlanNames.map((name,i)=>({address:'172.16.'+(100+i)+'.1/24',interface:name,'actual-interface':name,disabled:'false',invalid:'false'}))
        ];
        case '/ip/route':return names.map((name,i)=>({'dst-address':'0.0.0.0/0',gateway:'192.0.2.'+(i*4+1),'immediate-gw':'192.0.2.'+(i*4+1)+'%'+name,'routing-table':'main',distance:str(i+1),active:'true',dynamic:'false',disabled:'false'}));
        case '/interface/wireguard':return [{'.id':'*'+(wans+2),name:'wg-lab',comment:'synthetic',disabled:'false',running:'true',mtu:'1420','listen-port':'51820','public-key':key(id,0)}];
        case '/interface/wireguard/peers':return Array.from({length:peers},(_,i)=>({'.id':'*'+(i+101),interface:'wg-lab','public-key':key(id,i+1),name:'peer-'+(i+1),comment:'synthetic',disabled:'false','allowed-address':'198.51.100.'+(i+1)+'/32','endpoint-address':'203.0.113.'+(i+1),'endpoint-port':'51820','current-endpoint-address':'203.0.113.'+(i+1),'current-endpoint-port':'51820','persistent-keepalive':'25s','last-handshake':(age%25)+'s',rx:countBytes(i,12000),tx:countBytes(i,8000)}));
        case '/ping':{
            if(!names.includes(body.interface)||!['8.8.8.8','1.1.1.1'].includes(body.address)||body.count!=='3'||body['src-address']!=='192.0.2.'+(names.indexOf(body.interface)*4+2))throw new Error('Invalid synthetic ping');
            const received=d.mode==='degraded'?3-Math.round(3*d.loss/100):3;
            const ms=12+wave%30;
            return [{sent:'3',received:str(received),...(received?{'avg-rtt':ms+'ms','min-rtt':(ms-2)+'ms','max-rtt':(ms+2)+'ms'}:{})}];
        }
        default:throw new Error('Unknown endpoint');
        }
    }
    return {count,wans,peers,lans,vlans,vlanEvery,latencyMs,pingMs,get,change,response};
}
module.exports={makeFleet,integer,ENDPOINTS};
