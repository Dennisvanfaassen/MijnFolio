import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createCipheriv,createDecipheriv,createHmac,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const derive=promisify(scrypt);
export function fail(status,message){throw Object.assign(new Error(message),{status})}
export const token=()=>randomBytes(32).toString('base64url');
export function matches(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y)}
export async function hashPassword(value){
  if(typeof value!=='string'||value.length<12||value.length>256)fail(400,'Gebruik een wachtwoord van 12 tot 256 tekens.');
  const salt=randomBytes(16).toString('hex'),hash=await derive(value,salt,64,{N:32768,maxmem:64*1024*1024});
  return salt+'.'+hash.toString('hex');
}
export async function passwordOK(value,record){
  if(typeof value!=='string'||value.length>256)return false;
  const [salt,hash]=record.split('.');return matches((await derive(value,salt,64,{N:32768,maxmem:64*1024*1024})).toString('hex'),hash);
}
export function openStorage(dir,live){
  mkdirSync(dir,{recursive:true});
  let encoded=process.env.FOLIO_DATA_KEY;
  if(!encoded){
    if(live)throw Error('Stel FOLIO_DATA_KEY in voor deze omgeving.');
    const keyfile=join(dir,'local.key');
    try{writeFileSync(keyfile,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
    encoded=readFileSync(keyfile,'utf8').trim();
  }
  if(!/^[a-f0-9]{64}$/i.test(encoded))throw Error('FOLIO_DATA_KEY vereist 32 bytes als hex.');
  const key=Buffer.from(encoded,'hex'),db=new DatabaseSync(join(dir,'mijnfolio.sqlite'));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,pw TEXT NOT NULL,recovery TEXT NOT NULL,welcome INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY,email TEXT NOT NULL,mode TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'open',payment TEXT UNIQUE,checkout TEXT,owner TEXT REFERENCES accounts(id),created INTEGER NOT NULL,mailed INTEGER NOT NULL DEFAULT 0);
  CREATE INDEX IF NOT EXISTS order_access ON orders(owner,mode,state);
  CREATE INDEX IF NOT EXISTS order_email ON orders(email,mode,state);
  CREATE TABLE IF NOT EXISTS acceptances (order_id TEXT PRIMARY KEY REFERENCES orders(id),terms_url TEXT NOT NULL,accepted_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS papers (owner TEXT NOT NULL REFERENCES accounts(id),id TEXT NOT NULL,rev INTEGER NOT NULL,body BLOB NOT NULL,PRIMARY KEY(owner,id));
  CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY,email TEXT NOT NULL,subject TEXT NOT NULL,message TEXT NOT NULL,created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY,hits INTEGER NOT NULL,until INTEGER NOT NULL);`);
  const q=sql=>db.prepare(sql);
  const sign=value=>createHmac('sha256',key).update(value).digest('hex');
  function enc(doc,owner){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from([owner,doc.id,doc.rev].join('/')));const b=Buffer.concat([c.update(JSON.stringify(doc),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),b])}
  function dec(row){const b=Buffer.from(row.body),c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));c.setAAD(Buffer.from([row.owner,row.id,row.rev].join('/')));c.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]))}
  function tx(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}}
  function limit(id,max,windowMs){const now=Date.now(),k=sign(id);q('DELETE FROM limits WHERE until<=?').run(now);const r=q('INSERT INTO limits VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits').get(k,now+windowMs);if(r.hits>max)fail(429,'Probeer het over een paar minuten opnieuw.')}
  return {q,sign,tx,limit,enc,dec};
}
