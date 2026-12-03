import {fail} from './storage.mjs';
export async function mollie(path,body,orderId){
  let response;try{
    response=await fetch('https://api.mollie.com/v2/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+process.env.MOLLIE_API_KEY,'Content-Type':'application/json',...(orderId?{'Idempotency-Key':orderId}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
  }catch{fail(503,'De betaaldienst is tijdelijk onbereikbaar. Probeer het opnieuw.')}
  if(!response.ok)fail(502,'De betaaldienst kon deze bestelling nog niet verwerken. Probeer het opnieuw.');return response.json();
}
export async function sendActivation(c,order,claim){
  const url=c.app+'/bevestiging?order='+order.id+'#activatie='+claim;
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'activation-'+order.id},body:JSON.stringify({from:process.env.MAIL_FROM,to:[order.email],subject:'Je lifetime-toegang tot MijnFolio',text:'Je betaling van €10 voor MijnFolio Lifetime is bevestigd. Open deze persoonlijke link om een wachtwoord te kiezen en je cv-studio te openen.\n\n'+url+'\n\nDeel deze link niet. Heb je vragen? '+c.site+'/contact'}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)fail(503,'De activatiemail staat nog klaar voor verzending. Probeer het straks opnieuw.');
}
