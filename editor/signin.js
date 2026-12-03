"use strict";
const SignIn=(()=>{
  const $=s=>document.querySelector(s);
  const labels={
    login:["Welkom terug.","Log in om verder te werken aan je cv’s.","Inloggen","Nog geen account?","Account aanmaken"],
    register:["Account aanmaken.","Maak een eigen werkruimte voor je cv’s op dit apparaat.","Account aanmaken","Al een account?","Inloggen"],
    recover:["Wachtwoord herstellen.","Gebruik de herstelcode die je bij registratie hebt gekregen.","Nieuw wachtwoord opslaan","Weet je je wachtwoord weer?","Inloggen"]
  };
  const eye=hidden=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="2.7"/>'+(hidden?'':'<path d="m3 3 18 18"/>')+'</svg>';
  function init(openWorkspace,notifyReset){
    let mode="login",busy=false,pending=null;
    const form=$("#account-form"),password=$("#gate-password"),email=$("#gate-email"),code=$("#gate-code"),error=$("#gate-error"),submit=$("#gate-submit");
    const showPassword=visible=>{
      password.type=visible?"text":"password";const b=$("#toggle-password");
      b.innerHTML=eye(!visible);b.setAttribute("aria-label",visible?"Wachtwoord verbergen":"Wachtwoord tonen");b.setAttribute("aria-pressed",String(visible));
    };
    function setMode(next,focus=true){
      mode=next;const [title,subtitle,verb,intro,link]=labels[mode];
      $("#gate-title").textContent=title;$("#gate-intro").textContent=subtitle;submit.firstElementChild.textContent=verb;
      $("#gate-switch span").textContent=intro;$("#gate-switch button").textContent=link;$("#gate-switch").hidden=false;
      $("#password-label").textContent=mode==="recover"?"Nieuw wachtwoord":"Wachtwoord";
      password.autocomplete=mode==="login"?"current-password":"new-password";password.minLength=mode==="login"?1:12;
      $("#password-hint").hidden=mode==="login";$("#forgot-action").hidden=mode!=="login";
      $("#recovery-field").hidden=mode!=="recover";code.required=mode==="recover";
      password.value="";code.value="";showPassword(false);error.hidden=true;form.hidden=false;$("#save-code").hidden=true;
      document.title=verb+" — MijnFolio";if(focus)email.focus();
    }
    function problem(e){error.textContent=e.message||"Openen is mislukt. Probeer het opnieuw.";error.hidden=false}
    function setBusy(state){
      busy=state;submit.disabled=state;form.setAttribute("aria-busy",String(state));$("#enter-account").disabled=state;
    }
    async function enter(account){
      await openWorkspace(account);form.reset();password.value="";code.value="";$("#issued-code").value="";pending=null;
    }
    function receipt(account){
      pending=account;$("#gate-title").textContent="Je herstelcode.";
      $("#gate-intro").textContent="Bewaar deze code op een veilige plek. Hiermee kun je een nieuw wachtwoord instellen en je cv’s terugkrijgen.";
      form.reset();form.hidden=true;$("#gate-switch").hidden=true;$("#save-code").hidden=false;$("#issued-code").value=account.code;
      document.title="Herstelcode — MijnFolio";$("#download-code").focus();
    }
    $("#toggle-password").addEventListener("click",()=>showPassword(password.type==="password"));
    $("#gate-switch button").addEventListener("click",()=>{if(!busy)setMode(mode==="login"?"register":"login")});
    $("#forgot-action").addEventListener("click",()=>{if(!busy)setMode("recover")});
    form.addEventListener("submit",async e=>{
      e.preventDefault();if(busy)return;setBusy(true);error.hidden=true;
      try{
        if(mode==="login"){const account=await FolioAccounts.login(email.value,password.value);await enter(account)}
        else{
          const account=mode==="register"?await FolioAccounts.register(email.value,password.value):await FolioAccounts.recover(email.value,code.value,password.value);
          if(mode==="recover")notifyReset(account.id);
          receipt(account);
        }
      }catch(e){problem(e)}finally{setBusy(false)}
    });
    $("#enter-account").addEventListener("click",async()=>{
      if(!pending||busy)return;setBusy(true);
      try{await enter(pending)}catch(e){pending?.repository.lock();pending=null;$("#issued-code").value="";setMode("login");problem(e)}finally{setBusy(false)}
    });
    $("#download-code").addEventListener("click",()=>{
      if(!pending)return;
      const body="Folio CV Studio · herstelcode\r\n\r\nAccount: "+pending.email+"\r\nCode: "+pending.code+"\r\n\r\nGebruik deze code bij Wachtwoord vergeten in dezelfde lokale werkruimte. Bewaar de code privé.";
      const url=URL.createObjectURL(new Blob([body],{type:"text/plain;charset=utf-8"}));
      const a=document.createElement("a");a.href=url;a.download="Folio-herstelcode.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    setMode("login",false);Showcase.init();
  }
  return {init};
})();
