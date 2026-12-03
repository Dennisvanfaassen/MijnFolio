"use strict";
const SignIn=(()=>{
  async function connect(){
    const db=await new Promise((ok,no)=>{
      const request=indexedDB.open('mijnfolio-pages-demo-v1',1);
      request.onupgradeneeded=()=>{
        const papers=request.result.createObjectStore('papers',{keyPath:'id'});
        const sample=Gallery.example('maison');sample.rev=1;papers.add(sample);
        const flags=request.result.createObjectStore('flags');flags.put(true,'welcome');
      };
      request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error);
    });
    function run(table,mode,operation){
      return new Promise((ok,no)=>{
        const tx=db.transaction(table,mode),store=tx.objectStore(table);
        let value,problem;
        const output=result=>{value=result};
        const reject=message=>{problem=Error(message);tx.abort()};
        tx.oncomplete=()=>ok(value);tx.onabort=()=>no(problem||tx.error||Error('Opslaan is mislukt.'));
        operation(store,output,reject);
      });
    }
    function read(table,key,all=false){return run(table,'readonly',(s,out)=>{
      const r=all?s.getAll():s.get(key);r.onsuccess=()=>out(r.result);
    })}
    function edit(doc,remove){return run('papers','readwrite',(s,out,reject)=>{
      const r=s.get(doc.id);r.onsuccess=()=>{
        if((r.result?.rev||0)!==doc.rev)return reject('Dit cv is in een ander venster gewijzigd. Open het opnieuw.');
        if(remove){s.delete(doc.id);return}
        const saved={...doc,rev:doc.rev+1,updated:Date.now()};s.put(saved);out(saved);
      };
    })}
    return {all:()=>read('papers',null,true),get:id=>read('papers',id),save:d=>edit(d,false),remove:d=>edit(d,true),
      takeWelcome:()=>run('flags','readwrite',(s,out)=>{const r=s.get('welcome');r.onsuccess=()=>{out(r.result===true);s.delete('welcome')}}),
      lock:()=>db.close()};
  }
  function init(open){
    Showcase.init();const btn=document.querySelector('#demo-enter'),error=document.querySelector('#demo-error');
    btn.onclick=async()=>{btn.disabled=true;error.hidden=true;let repository;try{
      repository=await connect();await open({id:'mijnfolio-pages',onDevice:true,email:'Je cv’s worden in deze browser op dit apparaat bewaard.',repository});
    }catch{repository?.lock();error.textContent='De browseropslag kon niet worden geopend. Sta lokale opslag toe in je browser en open de studio opnieuw.';error.hidden=false}finally{btn.disabled=false}};
  }
  return {init};
})();
