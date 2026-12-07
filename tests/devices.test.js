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
