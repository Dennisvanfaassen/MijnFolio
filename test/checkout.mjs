import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {request} from './request.mjs';
const mode=process.argv.includes('--provider')?'test':'local',provider=mode==='test';
const site=provider?'https://mijnfolio.test':'http://127.0.0.1:4178',base=provider?'https://app.mijnfolio.test':site;
Object.assign(process.env,{FOLIO_MODE:mode,SITE_ORIGIN:site,APP_ORIGIN:base,FOLIO_DATA_DIR:mkdtempSync(join(tmpdir(),'folio-qa-')),FOLIO_DATA_KEY:randomBytes(32).toString('hex'),LIFETIME_OPEN:'true'});
let transfer,letter,mailCount=0;
if(provider){
  Object.assign(process.env,{MOLLIE_API_KEY:'test_fixture',RESEND_API_KEY:'fixture',MAIL_FROM:'studio@example.test',TERMS_URL:site+'/terms',PRIVACY_URL:site+'/privacy'});
  globalThis.fetch=async(url,opt)=>{
    if(url==='https://api.resend.com/emails'){mailCount++;letter=JSON.parse(opt.body);return Response.json({id:'msg_fixture'})}
    if(url==='https://api.mollie.com/v2/payments'){const body=JSON.parse(opt.body);transfer={id:'tr_fixture',mode:'test',amount:body.amount,metadata:body.metadata,status:'open',_links:{checkout:{href:'https://checkout.example.test/fixture'}}};return Response.json(transfer)}
    if(url==='https://api.mollie.com/v2/payments/tr_fixture')return Response.json(transfer);
    throw Error('Onverwachte externe aanvraag.');
  };
}
const {handleRequest}=await import('../server.mjs');
function client(){
  const jar=new Map();
  return async(path,body,origin=base)=>{
    const r=await request(handleRequest,origin+path,{method:body===undefined?'GET':'POST',headers:{origin,'content-type':'application/json',cookie:[...jar].map(x=>x.join('=')).join('; ')},body:body===undefined?'':JSON.stringify(body)});
    for(const v of r.headers['set-cookie']||[]){const pair=v.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1))}
    return {...r,data:r.headers['content-type']?.includes('json')?JSON.parse(r.body):null};
  };
}
const buyer=client(),other=client(),password='Alleen voor deze lokale test';
assert.equal((await buyer('/studio')).status,303);assert.equal((await buyer('/api/cv')).status,401);
const email='koper@example.test',orderData={requestId:randomUUID(),email,accepted:true};
let r=await buyer('/api/order',orderData);assert.equal(r.status,200);
const id=provider?transfer.metadata.order:new URL(r.data.checkout).searchParams.get('order');
assert.equal((await buyer('/api/order',orderData)).data.checkout,r.data.checkout);
assert.equal((await buyer('/api/order',{...orderData,requestId:randomUUID()})).data.checkout,r.data.checkout);
assert.equal((await buyer('/api/activate',{order:id,password})).status,403);
assert.equal((await other('/api/order-status?order='+id)).status,403);
if(provider){
  const webhook=()=>request(handleRequest,base+'/api/mollie-webhook',{method:'POST',body:'id=tr_fixture'});
  transfer.status='paid';await webhook();await webhook();assert.equal(mailCount,1);assert.equal(letter.to[0],email);
  assert.equal((await buyer('/api/order-status?order='+id)).data.verified,false);
  const activationURL=new URL(letter.text.match(/https:\/\/[^\s]+/)[0]);
  const t=new URLSearchParams(activationURL.hash.slice(1)).get('activatie');
  assert.equal((await buyer('/api/claim',{order:id,token:t})).status,200);
}else{
  assert.equal((await buyer('/api/simulation',{order:id,outcome:'paid'})).status,200);
  const canceled=await other('/api/order',{requestId:randomUUID(),email:'tweede@example.test'}),second=new URL(canceled.data.checkout).searchParams.get('order');
  await other('/api/simulation',{order:second,outcome:'canceled'});assert.equal((await other('/api/activate',{order:second,password})).status,403);
}
r=await buyer('/api/activate',{order:id,password});assert.equal(r.status,201);const code=r.data.code;
assert.equal((await buyer('/api/order',{...orderData,requestId:randomUUID()})).status,409);
assert.equal((await buyer('/api/welcome',{})).data,true);assert.equal((await buyer('/api/welcome',{})).data,false);
assert.equal((await buyer('/studio')).status,200);assert.equal((await buyer('/api/cv')).data.length,0);
const doc={schema:1,id:randomUUID(),rev:0,title:'Mijn cv',template:'maison',person:{name:'Demo',role:'',email:'',phone:'',location:'',website:'',photo:''},sections:[]};
r=await buyer('/api/cv',doc);assert.equal(r.status,200);assert.equal(r.data.rev,1);assert.equal((await buyer('/api/cv',doc)).status,409);
assert.equal((await other('/api/cv?id='+doc.id)).status,401);
if(!provider){
  const second=client(),secondEmail='anderekoper@example.test',buy=await second('/api/order',{requestId:randomUUID(),email:secondEmail});
  const n=new URL(buy.data.checkout).searchParams.get('order');await second('/api/simulation',{order:n,outcome:'paid'});await second('/api/activate',{order:n,password});
  assert.equal((await second('/api/cv?id='+doc.id)).data,null);assert.deepEqual((await second('/api/cv')).data,[]);
  process.env.LIFETIME_OPEN='false';
  assert.equal((await second('/api/order',{requestId:randomUUID(),email:secondEmail})).status,409);
  assert.equal((await buyer('/api/cv')).data.length,1);
}
await buyer('/api/logout',{});assert.equal((await buyer('/studio')).status,303);
assert.equal((await buyer('/api/login',{email,password})).status,200);assert.equal((await buyer('/api/cv')).data[0].person.name,'Demo');
assert.equal((await other('/api/recover',{email,code,password:password+'2'})).status,200);assert.equal((await buyer('/api/cv')).status,401);
assert.equal((await other('/api/contact',{email,subject:'maandabonnement',message:''},site)).status,201);
if(provider){transfer.amountRefunded={currency:'EUR',value:'10.00'};await request(handleRequest,base+'/api/mollie-webhook',{method:'POST',body:'id=tr_fixture'});assert.equal((await other('/api/cv')).status,401)}
console.log('Verified '+mode+' order, payment state, access, recovery, revisions and contact.');
