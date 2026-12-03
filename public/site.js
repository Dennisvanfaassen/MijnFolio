(() => {
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const {covers,app}=JSON.parse($('#data').textContent),preview=location.protocol==='file:';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=$('.mobile-menu');
  function setMenu(v){$('.topbar').classList.toggle('menu-open',v);menu.setAttribute('aria-expanded',v);menu.setAttribute('aria-label',v?'Menu sluiten':'Menu openen')}
  menu.onclick=()=>setMenu(menu.getAttribute('aria-expanded')!=='true');
  $('#mainnav').addEventListener('click',()=>setMenu(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus()}});
  const hero=$('#hero-art'),viewer=$('#design-view');
  const imageURL=key=>window.folioMedia?.[key]||new URL('media/'+key+'.webp',document.baseURI).href;
  if(hero){
    let design=0,front=0;
    const stage=hero.querySelector('.hero-stage'),label=$('#art-label');
    const cards=PaperDeck.order.map(key=>{
      const card=hero.querySelector('[data-design-key="'+key+'"]');
      return {card,light:card.querySelector('.paper-light'),design:covers.findIndex(c=>c[0]===key)};
    });
    let captionMotion;
    const openFront=()=>{motion.settle();showDesign(front)};
    const motion=PaperDeck.mount({
      stage,deck:hero.querySelector('.paper-deck'),shadow:hero.querySelector('.deck-shadow'),cards,
      modalOpen:()=>viewer.open,openFront,followPageWheel:true,
      onSelect(index){
        front=cards[index].design;const name=covers[front][1];
        if(label.textContent!==name&&!reduced.matches){
          captionMotion?.cancel();
          captionMotion=label.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'});
        }
        label.textContent=name;
      },
      onReduce(){captionMotion?.cancel()}
    });
    all('[data-slide]').forEach(button=>button.onclick=()=>motion.step(Number(button.dataset.slide)));
    hero.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();motion.step(e.key==='ArrowLeft'?-1:1)}
      else if(e.key==='Enter'&&e.target===stage){e.preventDefault();openFront()}
    });
    function showDesign(i){
      design=(i+covers.length)%covers.length;const [key,name,detail]=covers[design];
      $('#design-title').textContent=name;$('#design-detail').textContent=detail;$('#design-image').src=imageURL(key);$('#design-image').alt='Volledig voorbeeld-cv in '+name;
      if(!viewer.open)viewer.showModal();
    }
    all('[data-design]').forEach(b=>b.onclick=()=>showDesign(Number(b.dataset.design)));
    all('[data-gallery]').forEach(b=>b.onclick=()=>showDesign(design+Number(b.dataset.gallery)));
    $('.close-view').onclick=()=>viewer.close();
    viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close()}});
    viewer.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showDesign(design+(e.key==='ArrowRight'?1:-1))}});
    const film=$('#film');
    film.muted=true;
    let inView=false;
    function syncFilm(){
      if(inView&&!document.hidden)film.play().catch(()=>{});
      else film.pause();
    }
    function checkFilmPosition(){
      const r=film.getBoundingClientRect();
      inView=r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;
      syncFilm();
    }
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>{
        const entry=entries[entries.length-1];
        inView=entry.isIntersecting&&entry.intersectionRatio>0;syncFilm();
      },{threshold:[0,.001]});
      observer.observe(film);
    }else{
      window.addEventListener('scroll',checkFilmPosition,{passive:true});
      window.addEventListener('resize',checkFilmPosition);checkFilmPosition();
    }
    document.addEventListener('visibilitychange',checkFilmPosition);
    window.addEventListener('pageshow',checkFilmPosition);
    window.addEventListener('pagehide',()=>film.pause());
    const mainClip={src:film.querySelector('source').src,poster:film.poster};
    all('[data-clip]').forEach(button=>button.onclick=()=>{
      if(button.getAttribute('aria-pressed')==='true')return;
      const key=button.dataset.clip,asset=key==='studio-demo'?mainClip:window.folioClips?.[key]||{src:new URL('media/'+key+'.mp4',document.baseURI).href,poster:new URL('media/'+key+'.webp',document.baseURI).href};
      all('[data-clip]').forEach(el=>el.setAttribute('aria-pressed',el===button));
      film.pause();film.poster=asset.poster;film.setAttribute('aria-label',button.textContent.trim());film.src=asset.src;
      checkFilmPosition();
    });
    if('IntersectionObserver' in window&&!reduced.matches){
      const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-entering');io.unobserve(e.target)}}),{threshold:.08});
      all('.reveal').forEach(el=>io.observe(el));
    }
  }
  if(document.body.dataset.page==='browser-studio')return;
  if(preview){
    const note=$('#preview-note');
    document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;
      const href=a.getAttribute('href')||'';
      if(href.startsWith('#'))return;
      if(href==='/'||href.startsWith('/#')){e.preventDefault();if(href==='/')window.scrollTo({top:0});else location.hash=href.slice(1);return}
      e.preventDefault();note.showModal();
    });
    note.querySelector('button').onclick=()=>note.close();return;
  }
  const qs=new URLSearchParams(location.search),order=qs.get('order');
  async function api(route,body){
    const res=await fetch('/api/'+route,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
    const data=await res.json();if(!res.ok)throw Error(data.error||'Deze actie is mislukt.');return data;
  }
  function errorFor(el,error){const p=el.querySelector('.form-error')||$('.form-panel>.form-error');p.textContent=error.message||'Probeer het opnieuw.';p.hidden=false}
  async function busy(b,fn){if(b.disabled)return;b.disabled=true;try{await fn()}catch(err){errorFor(b.closest('form')||$('.form-panel'),err)}finally{b.disabled=false}}
  function success(title,body,link){
    const panel=$('.form-panel'),h=document.createElement('h2'),p=document.createElement('p');h.textContent=title;p.textContent=body;panel.replaceChildren(h,p);
    if(link){const a=document.createElement('a');a.className='btn dark below-form';a.href=link[1];a.textContent=link[0];panel.append(a)}return panel;
  }
  function receipt(code){
    const panel=success('Je account is klaar.','Bewaar je persoonlijke herstelcode. Hiermee kun je een nieuw wachtwoord kiezen.');
    const value=document.createElement('code');value.className='receipt-code';value.textContent=code;
    const a=document.createElement('a');a.href=app+'/studio';a.className='btn dark';a.textContent='Open mijn cv-studio';panel.append(value,a);
  }
  const contact=$('[data-form="contact"]');if(contact&&qs.get('onderwerp')==='maandabonnement')contact.elements.subject.value='maandabonnement';
  const requestId=crypto.randomUUID?.();
  all('form[data-form]').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();busy(f.querySelector('[type=submit]'),async()=>{
    const type=f.dataset.form,payload=Object.fromEntries(new FormData(f));if(type==='activate')payload.order=order;
    if(type==='order'){payload.requestId=requestId;payload.accepted=payload.accepted==='on';location.assign((await api(type,payload)).checkout);return}
    const result=await api(type,payload);
    if(type==='contact')success(payload.subject==='maandabonnement'?'Je interesse is genoteerd.':'Je bericht is ontvangen.',payload.subject==='maandabonnement'?'Je e-mailadres staat op de interesselijst voor het maandabonnement.':'Je bericht staat bij het MijnFolio-team. Bewaar je referentie '+result.reference+'.');
    else if(type==='login')location.assign(app+'/studio');else if(result.existing)success('Je toegang is gekoppeld.','Log in met je bestaande account.',['Naar inloggen',app+'/inloggen']);else receipt(result.code);
  })}));
  all('[data-test]').forEach(b=>b.onclick=()=>busy(b,async()=>{await api('simulation',{order,outcome:b.dataset.test});location.assign(app+'/bevestiging?order='+encodeURIComponent(order))}));
  if($('#order-status')){
    let checks=0;async function verify(){
      const el=$('#order-status');
      try{
        const activation=new URLSearchParams(location.hash.slice(1)).get('activatie');
        if(activation){await api('claim',{order,token:activation});history.replaceState(null,'',location.pathname+location.search)}
        const s=await api('order-status?order='+encodeURIComponent(order));
        if(s.claimed){success('Je account is aangemaakt.','Je kunt inloggen met het account dat bij deze bestelling hoort.',['Naar inloggen',app+'/inloggen']);return}
        if(s.state==='paid'){
          if(!s.verified){el.textContent='Je betaling is bevestigd. Open de persoonlijke activatielink die we naar je e-mailadres hebben gestuurd om je account te maken.';return}
          el.textContent='Je betaling is bevestigd. Kies een wachtwoord van minimaal 12 tekens voor je account.';
          const email=$('#activate [name="email"]');email.value=s.email;email.readOnly=true;$('#activate').hidden=false;return
        }
        if(['canceled','failed','expired','reversed'].includes(s.state)){success('Deze bestelling geeft geen toegang.','Je kunt terug naar het aanbod of contact opnemen als je een vraag hebt.',['Terug naar het aanbod',app+'/bestellen']);return}
        if(checks++<18){el.textContent='We wachten op de betaalbevestiging. Deze pagina wordt vanzelf bijgewerkt.';setTimeout(verify,3000)}
        else{el.textContent='De betaling is nog in behandeling. Ververs deze pagina om opnieuw te controleren.'}
      }catch(err){el.textContent=err.message}
    }verify();
  }
})();
