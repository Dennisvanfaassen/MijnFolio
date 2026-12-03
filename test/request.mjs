import {Readable,Writable} from 'node:stream';
import {once} from 'node:events';
// Exercise the real HTTP handler without a listening socket or external services.
export async function request(handler,url,{method='GET',headers={},body=''}={}){
  const u=new URL(url),req=Readable.from(body?[Buffer.from(body)]:[]);
  Object.assign(req,{method,url:u.pathname+u.search,headers:{host:u.host,...headers},socket:{remoteAddress:'127.0.0.1'}});
  const parts=[],out={};
  const res=new Writable({write(chunk,_encoding,cb){parts.push(Buffer.from(chunk));cb()}});
  Object.assign(res,{statusCode:200,headersSent:false,setHeader(k,v){out[k.toLowerCase()]=v},getHeader(k){return out[k.toLowerCase()]},writeHead(s,h={}){this.statusCode=s;this.headersSent=true;for(const [k,v] of Object.entries(h))this.setHeader(k,v)}});
  const complete=once(res,'finish');await handler(req,res);await complete;
  return {status:res.statusCode,headers:out,body:Buffer.concat(parts)};
}
