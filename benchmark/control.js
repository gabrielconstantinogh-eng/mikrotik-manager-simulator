const https=require('node:https');
const fs=require('node:fs');
function control(path,body){
  return new Promise((resolve,reject)=>{
    const req=https.request({hostname:'10.10.0.2',port:18443,path,method:body?'POST':'GET',ca:fs.readFileSync(process.env.SIM_TLS_CERT),headers:{Authorization:'Bearer '+process.env.SIM_ADMIN_TOKEN,'Content-Type':'application/json'}},res=>{
      let s='';res.on('data',c=>s+=c);res.on('end',()=>{try{if(res.statusCode!==200)throw Error('Admin HTTP '+res.statusCode);resolve(JSON.parse(s));}catch(e){reject(e);}});
    });req.setTimeout(3000,()=>req.destroy(Error('Admin timeout')));req.on('error',reject);req.end(body?JSON.stringify(body):undefined);
  });
}
if(require.main===module)control('/stats').then(async s=>{
  if(process.argv[2]==='ready'){
    const last=Number(process.env.SIM_COUNT||10);
    await new Promise((resolve,reject)=>{
      const req=https.get({hostname:'10.10.0.2',port:18443+last,path:'/rest/system/identity',ca:fs.readFileSync(process.env.SIM_TLS_CERT),headers:{Authorization:'Basic '+Buffer.from('sim-monitor:'+process.env.SIM_PASSWORD).toString('base64')}},res=>{res.resume();res.on('end',()=>res.statusCode===200?resolve():reject(Error('not ready')));});req.setTimeout(3000,()=>req.destroy());req.on('error',reject);
    });
  }else console.log(JSON.stringify(s));
}).catch(()=>process.exitCode=1);
module.exports={control};
