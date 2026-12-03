import http from 'node:http';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFileSync,createReadStream,statSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {page} from './pages.mjs';
import {openStorage,fail,token,matches,hashPassword,passwordOK} from './storage.mjs';
import {mollie,sendActivation} from './providers.mjs';
import {buildStudio,cleanDoc,editorAsset} from './studio.mjs';
const root=fileURLToPath(new URL('./',import.meta.url)),port=Number(process.env.PORT||4178),mode=process.env.FOLIO_MODE||'local',demo=mode==='local';
if(!['local','test','live'].includes(mode))throw Error('Onbekende FOLIO_MODE.');
function origin(value){const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.href!==u.origin+'/')throw Error('Gebruik een kale website-origin.');return u.origin}
const local='http://127.0.0.1:'+port,site=origin(process.env.SITE_ORIGIN||local),app=origin(process.env.APP_ORIGIN||local);
const until=process.env.LIFETIME_UNTIL?Date.parse(process.env.LIFETIME_UNTIL):Infinity;
if(Number.isNaN(until))throw Error('Gebruik een ISO-datum met tijdzone voor LIFETIME_UNTIL.');
const c={site,app,demo,get open(){return process.env.LIFETIME_OPEN!=='false'&&Date.now()<until},terms:process.env.TERMS_URL,privacy:process.env.PRIVACY_URL};
if(demo&&[site,app].some(s=>!['127.0.0.1','localhost'].includes(new URL(s).hostname)))throw Error('De simulatie werkt uitsluitend op loopback.');
if(!demo){
  if(![site,app].every(s=>s.startsWith('https://'))||site===app)throw Error('Configureer aparte HTTPS-origins voor site en studio.');
  if(!process.env.MOLLIE_API_KEY?.startsWith(mode+'_')||!process.env.RESEND_API_KEY||!process.env.MAIL_FROM)throw Error('Configureer Mollie en transactionele e-mail.');
  for(const u of [c.terms,c.privacy])if(!u?.startsWith('https://')||/["<>\s]/.test(u))throw Error('Configureer de URL’s voor verkoopvoorwaarden en privacy.');
}
const {q,sign,tx,limit,enc,dec}=openStorage(resolve(process.env.FOLIO_DATA_DIR||join(root,'data',mode)),!demo);
const studio=buildStudio(),dummy=await hashPassword(token());
const emailKey=v=>{if(typeof v!=='string'||v.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(v.trim())||v.split('@').length!==2)fail(400,'Vul een geldig e-mailadres in.');return v.trim().toLowerCase()};
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split('=')));
function cookie(res,key,value,age){
  const list=res.getHeader('Set-Cookie')||[];res.setHeader('Set-Cookie',[...list,key+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(demo?'':'; Secure')]);
}
function json(res,value,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
function redirect(res,url){res.writeHead(303,{Location:url,'Cache-Control':'no-store'});res.end()}
function sendHTML(res,html){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html)}
function orderBy(id){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))fail(404,'Bestelling niet gevonden.');const o=q('SELECT * FROM orders WHERE id=? AND mode=?').get(id,mode);if(!o)fail(404,'Bestelling niet gevonden.');return o}
const claim=o=>sign('activate/'+o.id),receipt=o=>sign('receipt/'+o.id);
function owns(req,o){const b=cookies(req);return matches(b['claim_'+o.id],claim(o))||matches(b['receipt_'+o.id],receipt(o))}
function auth(req){
  const sid=cookies(req).folio_session;if(!sid)return null;
  return q("SELECT a.id,a.email FROM sessions s JOIN accounts a ON a.id=s.owner WHERE s.key=? AND s.expires>? AND EXISTS(SELECT 1 FROM orders o WHERE o.owner=a.id AND o.state='paid' AND o.mode=?)").get(sign(sid),Date.now(),mode);
}
function session(res,id){const k=token();q('DELETE FROM sessions WHERE expires<=?').run(Date.now());q('INSERT INTO sessions VALUES (?,?,?)').run(sign(k),id,Date.now()+7*86400000);cookie(res,'folio_session',k,604800)}
const recovery=()=>randomBytes(20).toString('hex').match(/.{1,5}/g).join('-');
async function body(req,bytes){const chunks=[];let n=0;for await(const s of req){n+=s.length;if(n>bytes)fail(413,'Het bestand of bericht is te groot.');chunks.push(s)}return Buffer.concat(chunks).toString('utf8')}
async function sync(o){
  if(demo)return o;
  const p=await mollie('payments/'+encodeURIComponent(o.payment));if(p.id!==o.payment||p.metadata?.order!==o.id||p.amount?.currency!=='EUR'||p.amount?.value!=='10.00'||p.mode!==mode)fail(409,'De betaalgegevens komen niet overeen.');
  const reversed=[p.amountRefunded,p.amountChargedBack].some(v=>v&&Number(v.value)>0);
  const state=reversed?'reversed':p.status;
  q("UPDATE orders SET state=CASE WHEN state='reversed' OR (state='paid' AND ?!='reversed') THEN state ELSE ? END WHERE id=?").run(state,state,o.id);const updated=orderBy(o.id);
  if(updated.state==='paid'&&!updated.mailed&&!updated.owner){await sendActivation(c,updated,claim(updated));q('UPDATE orders SET mailed=1 WHERE id=?').run(o.id)}
  return orderBy(o.id);
}
const ip=req=>req.socket.remoteAddress||'unknown';
async function api(req,res,url,host){
  const path=url.pathname.slice(5),post=req.method==='POST',webhook=path==='mollie-webhook';
  if(path==='contact'?host!==new URL(site).host:host!==new URL(app).host)fail(404,'Niet gevonden.');
  if(webhook){
    if(demo||!post)fail(404,'Niet gevonden.');
    const pid=new URLSearchParams(await body(req,8192)).get('id');const o=q('SELECT * FROM orders WHERE payment=? AND mode=?').get(pid||'',mode);
    if(o)await sync(o);return json(res,{ok:true});
  }
  if(!post&&req.method!=='GET')fail(405,'Onbekende methode.');
  if(post&&req.headers.origin!==(path==='contact'?site:app))fail(403,'Ongeldige formulierherkomst.');
  if(post&&!req.headers['content-type']?.startsWith('application/json'))fail(415,'Verwacht een JSON-formulier.');
  let d={};if(post){const raw=await body(req,path==='cv'?40*1024*1024:18000);try{d=JSON.parse(raw);if(!d||Array.isArray(d)||typeof d!=='object')throw Error()}catch{fail(400,'Ongeldig formulier.')}}
  if(path==='contact'&&post){
    limit('inbox/'+ip(req),12,900000);const email=emailKey(d.email),msg=String(d.message||'').trim();
    if(!['vraag','bestelling','maandabonnement'].includes(d.subject)||msg.length>4000||(!msg&&d.subject!=='maandabonnement'))fail(400,'Kies het onderwerp en schrijf je bericht.');
    if(d.subject==='maandabonnement'){const old=q('SELECT id FROM inbox WHERE email=? AND subject=?').get(email,d.subject);if(old)return json(res,{reference:old.id})}
    const id=randomBytes(6).toString('hex');q('INSERT INTO inbox VALUES (?,?,?,?,?)').run(id,email,d.subject,msg,Date.now());return json(res,{reference:id},201);
  }
  if(path==='order'&&post){
    if(!c.open)fail(409,'De introductieverkoop is gesloten.');limit('checkout/'+ip(req),20,600000);const email=emailKey(d.email);
    if(!demo&&d.accepted!==true)fail(400,'Bevestig de verkoopvoorwaarden.');
    const reqid=d.requestId;if(typeof reqid!=='string'||!/^[a-f0-9-]{36}$/.test(reqid))fail(400,'Open de bestelpagina opnieuw.');
    const active=()=>q("SELECT * FROM orders WHERE email=? AND mode=? AND state IN ('paid','open','pending','authorized') ORDER BY (state='paid') DESC,created DESC LIMIT 1").get(email,mode);
    const previous=active();if(!demo&&previous?.payment&&previous.state!=='paid')await sync(previous);
    const id=tx(()=>{
      const current=active();
      if(current?.state==='paid')fail(409,'Voor dit adres is al betaald. Log in of open je activatielink. Neem contact op als je hulp nodig hebt.');
      if(current)return current.id;
      const id=sign('purchase/'+reqid+'/'+email).slice(0,36),now=Date.now();
      q('INSERT OR IGNORE INTO orders (id,email,mode,created) VALUES (?,?,?,?)').run(id,email,mode,now);
      if(!demo)q('INSERT OR IGNORE INTO acceptances VALUES (?,?,?)').run(id,c.terms,now);
      return id;
    });
    const o=orderBy(id);if(o.owner||!['open','pending','authorized'].includes(o.state))fail(409,'Deze bestelling is al verwerkt. Open de bestelpagina opnieuw.');
    let checkout=o.checkout;if(!checkout){
      if(demo)checkout=app+'/testbetaling?order='+id;
      else{const p=await mollie('payments',{amount:{currency:'EUR',value:'10.00'},description:'MijnFolio Lifetime',redirectUrl:app+'/bevestiging?order='+id,webhookUrl:app+'/api/mollie-webhook',metadata:{order:id}},id);
        checkout=p._links?.checkout?.href;if(!checkout?.startsWith('https://')||!p.id)fail(502,'De betaaldienst gaf geen betaalpagina terug.');q('UPDATE orders SET payment=?,checkout=? WHERE id=?').run(p.id,checkout,id)}
    }
    cookie(res,'receipt_'+id,receipt(o),86400*14);return json(res,{checkout});
  }
  if(path==='simulation'&&post&&demo){
    const o=orderBy(d.order);if(!owns(req,o)||!['paid','canceled'].includes(d.outcome))fail(403,'Open eerst je eigen testbestelling.');
    q("UPDATE orders SET state=? WHERE id=? AND state='open'").run(d.outcome,o.id);
    if(d.outcome==='paid')cookie(res,'claim_'+o.id,claim(o),86400);return json(res,{ok:true});
  }
  if(path==='claim'&&post){
    const o=orderBy(d.order);if(!matches(d.token,claim(o)))fail(403,'De activatielink is ongeldig.');cookie(res,'claim_'+o.id,claim(o),86400);return json(res,{ok:true});
  }
  if(path==='order-status'&&!post){let o=orderBy(url.searchParams.get('order'));if(!owns(req,o))fail(403,'Open de activatielink uit je mail of gebruik de browser van je bestelling.');
    if(!demo&&!o.owner)o=await sync(o);const verified=matches(cookies(req)['claim_'+o.id],claim(o));return json(res,{state:o.state,claimed:!!o.owner,verified,email:verified?o.email:undefined})}
  if(path==='activate'&&post){
    const o=orderBy(d.order);if(!matches(cookies(req)['claim_'+o.id],claim(o))||o.state!=='paid'||o.owner)fail(403,'Activeer eerst je betaalde bestelling met je persoonlijke link.');
    const code=recovery(),pw=await hashPassword(d.password),id=randomUUID();let userId=id;
    tx(()=>{const account=q('SELECT id FROM accounts WHERE email=?').get(o.email);
      if(account){userId=account.id}
      else q('INSERT INTO accounts (id,email,pw,recovery) VALUES (?,?,?,?)').run(id,o.email,pw,sign(code));
      const n=q("UPDATE orders SET owner=? WHERE id=? AND owner IS NULL AND state='paid'").run(userId,o.id);if(!n.changes)fail(409,'Deze bestelling is al verwerkt.');
    });
    cookie(res,'claim_'+o.id,'',0);if(userId!==id)return json(res,{existing:true});session(res,id);return json(res,{code},201);
  }
  if(path==='login'&&post){
    const email=emailKey(d.email);limit('login/'+ip(req)+'/'+email,12,600000);limit('logins/'+ip(req),180,600000);
    const a=q('SELECT * FROM accounts WHERE email=?').get(email);
    if(!(await passwordOK(d.password,a?.pw||dummy))||!a)fail(401,'Dit e-mailadres en wachtwoord komen niet overeen.');
    if(!q("SELECT 1 FROM orders WHERE owner=? AND mode=? AND state='paid'").get(a.id,mode))fail(403,'Er is geen actieve toegang voor dit account.');
    session(res,a.id);return json(res,{ok:true});
  }
  if(path==='recover'&&post){
    const email=emailKey(d.email);limit('recover/'+ip(req),12,600000);const a=q('SELECT * FROM accounts WHERE email=?').get(email);
    const prev=sign(String(d.code||'').trim().toLowerCase());if(!a||!matches(a.recovery,prev))fail(403,'Het e-mailadres of de herstelcode klopt niet.');
    const pw=await hashPassword(d.password),code=recovery();tx(()=>{if(!q('UPDATE accounts SET pw=?,recovery=? WHERE id=? AND recovery=?').run(pw,sign(code),a.id,prev).changes)fail(409,'De herstelcode is al gebruikt.');q('DELETE FROM sessions WHERE owner=?').run(a.id)});
    session(res,a.id);return json(res,{code});
  }
  const a=auth(req);if(!a)fail(401,'Log in met een actief account.');
  if(path==='me'&&!post)return json(res,a);
  if(path==='logout'&&post){q('DELETE FROM sessions WHERE key=?').run(sign(cookies(req).folio_session));cookie(res,'folio_session','',0);return json(res,{ok:true})}
  if(path==='welcome'&&post)return json(res,!!q('UPDATE accounts SET welcome=0 WHERE id=? AND welcome=1').run(a.id).changes);
  if(path==='cv'&&!post){const id=url.searchParams.get('id');if(id){const row=q('SELECT * FROM papers WHERE owner=? AND id=?').get(a.id,id);return json(res,row?dec(row):null)}return json(res,q('SELECT * FROM papers WHERE owner=?').all(a.id).map(dec))}
  if(path==='cv'&&post){
    let next;try{next=cleanDoc(d)}catch(e){fail(400,'Controleer de inhoud van dit cv.')}
    next.rev=d.rev+1;next.updated=Date.now();const blob=enc(next,a.id);
    tx(()=>{const row=q('SELECT rev FROM papers WHERE owner=? AND id=?').get(a.id,d.id);if((row?.rev||0)!==d.rev)fail(409,'Dit cv is in een ander venster gewijzigd. Open het opnieuw.');
      q('INSERT INTO papers VALUES (?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET rev=excluded.rev,body=excluded.body').run(a.id,d.id,next.rev,blob)});return json(res,next);
  }
  if(path==='cv-delete'&&post){if(!q('DELETE FROM papers WHERE owner=? AND id=? AND rev=?').run(a.id,d.id,d.rev).changes)fail(409,'Open het cv opnieuw.');return json(res,{ok:true})}
  fail(404,'Niet gevonden.');
}
const types={webp:'image/webp',mp4:'video/mp4',svg:'image/svg+xml',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8'};
function asset(req,res,path,file=join(root,'public',path.slice(1))){
  let info;try{info=statSync(file)}catch{fail(404,'Bestand niet gevonden.')}
  const h={'Content-Type':types[path.split('.').pop()],'Cache-Control':'public, max-age=3600','Accept-Ranges':'bytes'};
  let start=0,end=info.size-1,code=200;
  if(req.headers.range){const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(!m||Number(m[1])>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size});return res.end()}start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),end):end;if(end<start){res.writeHead(416);return res.end()}code=206;h['Content-Range']='bytes '+start+'-'+end+'/'+info.size}
  res.writeHead(code,{...h,'Content-Length':end-start+1});if(req.method==='HEAD')return res.end();const stream=createReadStream(file,{start,end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);
}
export async function handleRequest(req,res){
  try{
    const host=req.headers.host;if(![new URL(site).host,new URL(app).host].includes(host))fail(400,'Onbekend domein.');
    const url=new URL(req.url,'http://'+host),p=url.pathname;
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'"+(p==='/studio'?" 'unsafe-inline'":"")+"; media-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if(p.startsWith('/api/'))return await api(req,res,url,host);
    if(!['GET','HEAD'].includes(req.method))fail(405,'Onbekende methode.');
    if(p==='/robots.txt'){const visible=mode==='live'&&host===new URL(site).host;res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});return res.end(visible?'User-agent: *\nDisallow: /api/\nSitemap: '+site+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n')}
    if(p==='/sitemap.xml'&&host===new URL(site).host){res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'});return res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+site+'/</loc></url><url><loc>'+site+'/contact</loc></url></urlset>')}
    if(p==='/paperdeck.js'||p==='/paperdeck.css')return asset(req,res,p,editorAsset(p.slice(1)));
    if(/^\/(site\.(css|js)|mark\.svg|media\/[a-z0-9-]+\.(webp|mp4))$/.test(p))return asset(req,res,p);
    const key=p==='/'?'home':p.replace(/^\//,'');if(!['home','contact','inloggen','bestellen','herstellen','bevestiging','studio',...(demo?['testbetaling']:[])].includes(key))fail(404,'Pagina niet gevonden.');
    if(!demo&&p==='/'&&host===new URL(app).host)return redirect(res,app+(auth(req)?'/studio':'/inloggen'));
    const canonical=['home','contact'].includes(key)?site:app;if(host!==new URL(canonical).host)return redirect(res,canonical+p+url.search);
    if(key==='studio'){if(!auth(req))return redirect(res,app+'/inloggen');return sendHTML(res,studio)}
    return sendHTML(res,page(c,key));
  }catch(e){if(!res.headersSent)json(res,{error:e.status?e.message:'Er ging iets mis. Probeer het later opnieuw.'},e.status||500);else res.end()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  http.createServer(handleRequest).listen(port,'127.0.0.1',()=>console.log('MijnFolio '+mode+' · '+site));
}
