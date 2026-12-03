"use strict";
const FolioAccounts=(()=>{
  const enc=new TextEncoder(),dec=new TextDecoder(),rounds=600000;
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const emailKey=value=>String(value).trim().toLowerCase();
  const codeKey=value=>String(value).replace(/[\s-]/g,"").toLowerCase();
  const recoveryCode=()=>Array.from(random(20),n=>n.toString(16).padStart(2,"0")).join("").match(/.{5}/g).join("-");
  const aad=(...parts)=>enc.encode(JSON.stringify(["folio.accounts.v1",...parts]));
  const wrong="Het e-mailadres of wachtwoord klopt niet.";
  let connection;
  function database(){
    if(!globalThis.crypto?.subtle||!globalThis.indexedDB)throw Error("Deze browser kan je account hier niet veilig openen. Open Folio in een normaal browservenster vanaf dit bestand of via HTTPS.");
    if(!connection)connection=new Promise((resolve,reject)=>{
      const req=indexedDB.open("folio-private-accounts-v1",1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore("profiles",{keyPath:"email"});
        req.result.createObjectStore("papers",{keyPath:["owner","id"]}).createIndex("owner","owner");
      };
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();connection=null};resolve(db)};
      req.onerror=()=>reject(Error("De lokale accountopslag is niet beschikbaar. Controleer of je browser opslag toestaat."));
    }).catch(error=>{connection=null;throw error});
    return connection;
  }
  function read(db,table,fn){
    return new Promise((resolve,reject)=>{
      const req=fn(db.transaction(table).objectStore(table));
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  function write(db,table,fn,withProfile=false){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(withProfile?[table,"profiles"]:table,"readwrite");let reason;
      tx.oncomplete=resolve;tx.onabort=()=>reject(reason||tx.error||Error("Opslaan is mislukt."));
      fn(tx.objectStore(table),error=>{reason=error;tx.abort()},tx);
    });
  }
  async function passwordKey(secret,salt){
    const material=await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);
    return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:rounds,salt},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }
  const dataKey=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
  async function seal(key,data,context){
    const iv=random(12);
    return {iv,cipher:await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:context},key,data)};
  }
  const unseal=(key,box,context)=>crypto.subtle.decrypt({name:"AES-GCM",iv:box.iv,additionalData:context},key,box.cipher);
  async function wrap(secret,raw,owner,purpose){
    const salt=random(16),key=await passwordKey(secret,salt);
    return {salt,...await seal(key,raw,aad(owner,purpose))};
  }
  async function unwrap(secret,profile,purpose){
    const box=profile[purpose],key=await passwordKey(secret,box.salt);
    return new Uint8Array(await unseal(key,box,aad(profile.id,purpose)));
  }
  function checkPassword(pw){if(typeof pw!=="string"||pw.length<12||pw.length>256)throw Error("Gebruik een wachtwoord van 12 tot 256 tekens.")}
  async function access(db,profile,raw){
    const owner=profile.id;let key;
    try{key=await dataKey(raw)}finally{raw.fill(0)}
    function unlocked(){if(!key)throw Error("Log opnieuw in om je cv’s te openen.");return key}
    function current(row){return !!key&&row?.id===owner&&row.version===profile.version}
    async function checkSession(){
      unlocked();
      if(!current(await read(db,"profiles",s=>s.get(profile.email)))){key=null;unlocked()}
    }
    async function decode(row){
      if(!row)return;
      const bytes=await unseal(unlocked(),row,aad(owner,row.id,row.rev));unlocked();
      return JSON.parse(dec.decode(bytes));
    }
    async function commit(d,remove){
      unlocked();const saved={...d,rev:d.rev+1,updated:Date.now()};
      const box=remove?null:await seal(key,enc.encode(JSON.stringify(saved)),aad(owner,d.id,saved.rev));unlocked();
      await write(db,"papers",(store,abort,tx)=>{
        const account=tx.objectStore("profiles").get(profile.email);
        account.onsuccess=()=>{
          if(!current(account.result))return abort(Error("Log opnieuw in om je cv’s te wijzigen."));
          const req=store.get([owner,d.id]);
          req.onsuccess=()=>{
            if(!key)return abort(Error("Je bent uitgelogd."));
            if((req.result?.rev||0)!==d.rev)return abort(Error("Dit cv is intussen gewijzigd. Bewaar een kopie en open het cv opnieuw."));
            if(remove)store.delete([owner,d.id]);else store.put({owner,id:d.id,rev:saved.rev,...box});
          };
        };
      },true);
      return saved;
    }
    const repository={
      async takeWelcome(){
        unlocked();if(profile.welcomePending!==true)return false;let first=false;
        await write(db,"profiles",(store,abort)=>{
          const req=store.get(profile.email);req.onsuccess=()=>{
            if(!current(req.result))return abort(Error("Log opnieuw in om je werkruimte te openen."));
            if(req.result.welcomePending===true){store.put({...req.result,welcomePending:false});first=true}
          };
        });
        return first;
      },
      async all(){await checkSession();const rows=await read(db,"papers",s=>s.index("owner").getAll(owner));unlocked();return Promise.all(rows.map(decode))},
      async get(id){await checkSession();return decode(await read(db,"papers",s=>s.get([owner,id])))},
      save:d=>commit(d,false),remove:d=>commit(d,true),lock(){key=null}
    };
    return {id:owner,email:profile.email,repository};
  }
  async function register(email,pw){
    email=emailKey(email);checkPassword(pw);
    if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split("@").length!==2)throw Error("Vul een geldig e-mailadres in.");
    const db=await database(),id=Folio.uid(),raw=random(32),code=recoveryCode();
    try{
      const [password,recovery]=await Promise.all([wrap(pw,raw,id,"password"),wrap(codeKey(code),raw,id,"recovery")]);
      const profile={id,email,password,recovery,version:1,welcomePending:true};
      try{await write(db,"profiles",store=>store.add(profile))}catch(e){if(e.name==="ConstraintError")throw Error("Dit e-mailadres heeft hier al een account. Log in of gebruik je herstelcode.");throw e}
      return {...await access(db,profile,raw),code};
    }finally{raw.fill(0)}
  }
  async function login(email,pw){
    const db=await database(),profile=await read(db,"profiles",s=>s.get(emailKey(email)));
    if(!profile)throw Error(wrong);
    let raw;try{raw=await unwrap(pw,profile,"password")}catch{throw Error(wrong)}
    return access(db,profile,raw);
  }
  async function recover(email,code,pw){
    checkPassword(pw);const db=await database(),profile=await read(db,"profiles",s=>s.get(emailKey(email)));
    const message="Het e-mailadres of de herstelcode klopt niet.";
    if(!profile)throw Error(message);
    let raw;try{raw=await unwrap(codeKey(code),profile,"recovery")}catch{throw Error(message)}
    try{
      const nextCode=recoveryCode();
      const [password,recovery]=await Promise.all([wrap(pw,raw,profile.id,"password"),wrap(codeKey(nextCode),raw,profile.id,"recovery")]);
      const updated={...profile,password,recovery,version:profile.version+1};
      await write(db,"profiles",(store,abort)=>{
        const req=store.get(profile.email);req.onsuccess=()=>{
          if(req.result?.version!==profile.version)return abort(Error("Dit account is intussen gewijzigd. Probeer het opnieuw."));
          store.put({...req.result,password,recovery,version:updated.version});
        };
      });
      return {...await access(db,updated,raw),code:nextCode};
    }finally{raw.fill(0)}
  }
  return {register,login,recover};
})();
