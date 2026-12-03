"use strict";
const SignIn=(()=>{
  async function api(path,body){
    const r=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
    if(r.status===401||r.status===403){location.replace('/inloggen');throw Error('Log opnieuw in.')}
    const d=await r.json();if(!r.ok)throw Error(d.error||'Deze actie is mislukt.');return d;
  }
  async function init(open){
    try{
      const {id,email}=await api('me');
      await open({id,email,repository:{all:()=>api('cv'),get:id=>api('cv?id='+encodeURIComponent(id)),save:d=>api('cv',d),remove:d=>api('cv-delete',{id:d.id,rev:d.rev}),takeWelcome:()=>api('welcome',{}),lock(){}}});
    }catch(error){const el=document.querySelector('#bridge-status');el.textContent=error.message+' ';const retry=document.createElement('a');retry.href='/studio';retry.textContent='Probeer opnieuw';el.append(retry)}
  }
  return {init,logout:()=>api('logout',{})};
})();
