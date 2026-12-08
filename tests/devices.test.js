const {test}=require('node:test');
const assert=require('node:assert/strict');
const {makeFleet,ENDPOINTS}=require('../src/devices');
test('100 devices, two WANs and five peers; all endpoints',()=>{
    const fleet=makeFleet({count:100});
    for(let id=1;id<=100;id++){
        for(const endpoint of ENDPOINTS){
            const result=fleet.response(id,endpoint,{interface:'wan1',address:'8.8.8.8',count:'3','src-address':'192.0.2.2'});
            assert.ok(result);
        }
        assert.equal(fleet.response(id,'/interface').length,4);
        assert.equal(fleet.response(id,'/interface/wireguard/peers').length,5);
    }
    assert.equal(fleet.get(101),null);
});
test('counter growth and reboot reset',()=>{
    let time=100000000;const fleet=makeFleet({now:()=>time});
    const rx=()=>BigInt(fleet.response(1,'/interface')[0]['rx-byte']);
    const a=rx();time+=1000;assert.ok(rx()>a);
    fleet.change(1,'reboot',2);assert.equal(fleet.get(1).mode,'reboot');
    time+=2000;assert.equal(fleet.get(1).mode,'online');assert.equal(rx(),0n);
    assert.equal(fleet.response(1,'/system/resource').uptime,'0s');
});
test('loss and bounded settings',()=>{
    const fleet=makeFleet();fleet.change(1,'degraded',0,100);
    const result=fleet.response(1,'/ping',{interface:'wan1',address:'8.8.8.8',count:'3','src-address':'192.0.2.2'});
    assert.equal(result[0].received,'0');assert.ok(!('avg-rtt' in result[0]));
    assert.throws(()=>makeFleet({count:101}));assert.throws(()=>fleet.change(1,'unknown'));
});
test('peer keys and counters are deterministic and distinct',()=>{
    const fleet=makeFleet({count:2,now:()=>100000000});
    const a=fleet.response(1,'/interface/wireguard/peers'),b=fleet.response(2,'/interface/wireguard/peers');
    assert.notEqual(a[0]['public-key'],b[0]['public-key']);assert.equal(Buffer.from(a[0]['public-key'],'base64').length,32);
    assert.match(a[0].rx,/^\d+$/);assert.ok(!('private-key' in a[0]));
});

test('Branch profile: 3 WANs, 2 physical LANs, optional VLANs and 1 peer',()=>{
    const fleet=makeFleet({count:100,wans:3,peers:1,lans:2,vlans:2,vlanEvery:3});
    let interfaces=0;
    for(let id=1;id<=100;id++){
        const rows=fleet.response(id,'/interface');
        interfaces+=rows.length;
        assert.equal(rows.length,id%3===0?9:7);
        assert.equal(rows.filter(r=>r.name.startsWith('lan')&&r.type==='ether').length,2);
        assert.equal(rows.filter(r=>r.type==='vlan').length,id%3===0?2:0);
        assert.equal(new Set(rows.map(r=>r['.id'])).size,rows.length);
        const wg=fleet.response(id,'/interface/wireguard')[0];
        assert.equal(rows.find(r=>r.name==='wg-lab')['.id'],wg['.id']);
        assert.equal(fleet.response(id,'/interface/wireguard/peers').length,1);
        const addresses=fleet.response(id,'/ip/address');
        assert.equal(addresses.length,id%3===0?6:4);
        for(let i=1;i<=3;i++){
            const result=fleet.response(id,'/ping',{interface:'wan'+i,address:'8.8.8.8',count:'3','src-address':'192.0.2.'+((i-1)*4+2)});
            assert.equal(result[0].received,'3');
        }
    }
    assert.equal(interfaces,766);
    assert.throws(()=>makeFleet({lans:9}));
    assert.throws(()=>makeFleet({vlans:9}));
    assert.throws(()=>makeFleet({vlanEvery:0}));
});
