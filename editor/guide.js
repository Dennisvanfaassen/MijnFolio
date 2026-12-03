"use strict";
const Guide=(()=>{
  const $=s=>document.querySelector(s),esc=Folio.esc;
  const steps=["Kies je ontwerp","Wie ben je?","Werkervaring","Opleiding","Vaardigheden","Bekijk je cv"];
  const tourSteps=[
    ["Je cv’s bij elkaar","Met Nieuw cv begin je een document. Hier vind je ook je concepten, bewerkbare kopieën en de starthulp."],
    ["Vind je stijl","Onder Vormgeving kies je een ontwerp en kleurenschema. Je kunt later wisselen terwijl je inhoud behouden blijft."],
    ["Bouw met blokken","Met Toevoegen plaats je bijvoorbeeld een opleiding of een afbeelding. Versleep een blok om de volgorde te veranderen."],
    ["Bewerk één regel","Beweeg over een baan of vaardigheid, of tik erop. Met het potlood bewerk je die regel. Met het kruisje verwijder je hem."],
    ["Neem je cv mee","Met Exporteer PDF open je het afdrukvenster. Kies daar Opslaan als PDF. Je bewerkbare cv blijft in Mijn cv’s staan."]
  ];
  let abortActive=null;
  const isDraft=d=>Number.isInteger(d?.guideStep)&&d.guideStep>=0&&d.guideStep<steps.length;
  function welcome(ico){
    return '<section class="guide-welcome" aria-labelledby="welcome-title"><button type="button" class="icon-btn guide-dismiss" data-action="dismiss-guide" aria-label="Welkom sluiten">'+ico("x")+'</button>'+
      '<div class="welcome-content"><h2 id="welcome-title" tabindex="-1">Welkom bij Folio</h2><p>Maak stap voor stap je eerste cv, of verken de editor met een voorbeeld.</p><div class="welcome-routes"><button class="btn primary" data-action="guided-cv">'+ico("edit-file")+'Eerste cv maken</button><button class="btn secondary" data-action="guided-tour">'+ico("layers")+'Rondleiding</button></div><button class="text-btn welcome-skip" data-action="dismiss-guide">Ik ontdek het zelf</button></div>'+
      '<div class="welcome-art" aria-hidden="true">'+Gallery.stage("maison")+'</div></section>';
  }
  function readyDoc(doc){
    const d=Folio.copy(doc);delete d.guideStep;
    d.sections=d.sections.filter(s=>s.type==="entries"?s.entries.length:s.type==="tags"?Folio.ratings(s).length:s.type==="contact"?["email","phone","location","address","website"].some(k=>d.person[k]):s.text||s.image);
    return d;
  }
  function section(d,index){
    const preset=Folio.presets[index];let s=d.sections.find(s=>s.type===preset[1]&&s.icon===preset[2]);
    if(!s){s=Folio.section(preset);d.sections.push(s)}
    return s;
  }
  function field(key,label,value="",opts={}){
    const attrs=' name="'+key+'" maxlength="'+(opts.max||500)+'"';
    return '<label class="field">'+esc(label)+(opts.area?'<textarea'+attrs+' rows="3">'+esc(value)+'</textarea>':'<input type="text"'+attrs+' value="'+esc(value)+'">')+'</label>';
  }
  function entryFields(row,job){
    return '<fieldset class="guide-entry"><legend>'+(job?'Baan':'Opleiding')+'</legend><button type="button" class="guide-remove" data-guide="remove" aria-label="'+(job?'Baan':'Opleiding')+' verwijderen">×</button>'+
      field("entry-title",job?"Functietitel":"Opleiding of diploma",row.title)+'<div class="inline-pair">'+field("entry-org",job?"Werkgever":"Onderwijsinstelling",row.organization)+field("entry-period","Periode",row.period,{max:200})+'</div>'+field("entry-body",job?"Wat deed of bereikte je?":"Toelichting",row.body,{area:true,max:40000})+'</fieldset>';
  }
  function skillField(item={}){
    const levels=[["","Geen niveau"],...Array.from({length:11},(_,i)=>[String(i*10),i*10+"%"])];
    if(item.level!=null&&!levels.some(([value])=>value===String(item.level)))levels.push([String(item.level),item.level+"%"]);
    return '<div class="guide-skill">'+field("skill","Vaardigheid",item.label)+'<label class="field skill-level">Niveau<select name="skill-level">'+choices(levels,String(item.level??""))+'</select></label><button type="button" class="guide-remove" data-guide="remove" aria-label="Vaardigheid verwijderen">×</button></div>';
  }
  const choices=(items,selected)=>items.map(([value,name])=>'<option value="'+esc(value)+'"'+(selected===value?' selected':'')+'>'+esc(name)+'</option>').join("");
  function wizard({existing,repository,done}){
    const doc=existing?Folio.copy(existing):Folio.starter("Mijn cv","maison");
    let step=existing?.guideStep??0,revision=doc.rev,edits=0,written=0,tail=Promise.resolve(),timer,ending=false,closed=false;
    const dialog=$("#guide-wizard"),form=$("#wizard-form"),body=$("#wizard-body"),error=$("#wizard-error");
    const events=new AbortController(),on=(el,event,fn)=>el.addEventListener(event,fn,{signal:events.signal});
    const value=name=>form.elements.namedItem(name)?.value.trim()||"";
    function showError(reason){
      if(closed)return;error.textContent=reason.message||"Opslaan is mislukt.";error.hidden=false;
      const b=document.createElement("button");b.type="button";b.className="text-btn";b.dataset.guide="discard";b.textContent="Sluiten zonder laatste wijzigingen";error.append(" ",b);
    }
    function capture(){
      if(step===0){
        doc.title=value("document-name")||"Mijn cv";
        const key=value("template"),palette=value("palette");Gallery.apply(doc,key,palette);
        const defaults=Folio.starter(doc.title,key);
        for(const s of doc.sections){const standard=defaults.sections.find(x=>x.type===s.type&&x.icon===s.icon);s.area=standard?.area||Folio.presets.find(p=>p[1]===s.type&&p[2]===s.icon)?.[3]||s.area}
      }else if(step===1){
        for(const k of ["name","role","email","phone","location"])doc.person[k]=value(k);
        section(doc,0).text=value("profile");
      }else if(step===2||step===3){
        section(doc,step===2?1:2).entries=Array.from(body.querySelectorAll(".guide-entry"),el=>{
          const v=k=>el.querySelector('[name="entry-'+k+'"]').value.trim();
          return {title:v("title"),organization:v("org"),period:v("period"),body:v("body")};
        }).filter(e=>Object.values(e).some(Boolean));
      }else if(step===4){
        const s=section(doc,3);s.mode=value("skill-mode");s.ratings=Array.from(body.querySelectorAll(".guide-skill"),row=>{
          const label=row.querySelector('[name="skill"]').value.trim(),level=row.querySelector('[name="skill-level"]').value;
          return {label,detail:"",level:level===""?null:Number(level)};
        }).filter(r=>r.label);s.text=s.ratings.map(r=>r.label).join("\n");
      }
    }
    function write(snapshot,sequence,final=false){
      const task=tail.then(async()=>{
        if(closed||(!final&&sequence<=written))return;
        snapshot.rev=revision;const saved=await repository.save(snapshot);revision=saved.rev;written=sequence;
        if(!closed)error.hidden=true;return saved;
      });
      tail=task.catch(()=>{});return task;
    }
    function checkpoint(){
      capture();doc.guideStep=step;
      return write(Folio.copy(doc),edits);
    }
    function changed(){
      edits++;clearTimeout(timer);timer=setTimeout(()=>{if(!ending&&!closed)checkpoint().catch(showError)},550);
    }
    function previewDesign(){
      const key=value("template");Gallery.mount(body.querySelector(".mini-stage"),Gallery.example(key,value("palette")));
    }
    function render(){
      $("#wizard-title").textContent=steps[step];$("#wizard-progress").textContent="Eerste cv · Stap "+(step+1)+" van "+steps.length;
      dialog.querySelector(".guide-meter i").style.width=(step+1)/steps.length*100+"%";
      dialog.querySelector('[data-guide="back"]').hidden=step===0;
      $("#wizard-next").textContent=step===steps.length-1?"Open mijn cv in de editor":"Volgende";
      if(step===0){
        const scheme=Designs.scheme(doc,doc.template)||"";
        body.innerHTML='<div class="wizard-split"><div>'+field("document-name","Naam in Mijn cv’s",doc.title,{max:200})+'<label class="field">Ontwerp<select name="template">'+choices(Object.entries(Folio.templates).map(([v,t])=>[v,t[0]]),doc.template)+'</select></label><label class="field">Kleurenschema<select name="palette">'+paletteOptions(doc.template,scheme)+'</select></label><p class="hint">Je kunt de vormgeving later wijzigen.</p></div><figure class="wizard-preview">'+Gallery.stage(doc.template)+'<figcaption>Voorbeeld met fictieve gegevens</figcaption></figure></div>';previewDesign();
      }else if(step===1){
        const p=doc.person;body.innerHTML='<div class="inline-pair">'+field("name","Volledige naam",p.name)+field("role","Functietitel",p.role)+'</div><div class="inline-pair">'+field("email","E-mailadres op je cv",p.email)+field("phone","Telefoonnummer",p.phone)+'</div>'+field("location","Woonplaats",p.location)+field("profile","Kort profiel",section(doc,0).text,{area:true,max:40000});
      }else if(step===2||step===3){
        const job=step===2,rows=section(doc,job?1:2).entries;
        body.innerHTML='<p class="guide-tip">'+(job?'Begin met je recentste baan, stage of vrijwilligerswerk.':'Begin met je recentste opleiding of cursus.')+' Je kunt deze stap overslaan met Volgende.</p><div id="guide-rows">'+(rows.length?rows:[Folio.entry()]).map(r=>entryFields(r,job)).join("")+'</div><button type="button" class="text-btn" data-guide="add">+ '+(job?'Baan toevoegen':'Opleiding toevoegen')+'</button>';
      }else if(step===4){
        const s=section(doc,3),items=Folio.ratings(s),mode=Folio.mode(s,doc.template);
        body.innerHTML='<p class="guide-tip">Welke vaardigheden wil je laten zien? Bij balkjes en stippen kun je per vaardigheid een niveau kiezen.</p><label class="field">Weergave<select name="skill-mode">'+choices(Object.entries(Folio.modes),mode)+'</select></label><div id="guide-rows" data-mode="'+mode+'">'+(items.length?items:[{}]).map(skillField).join("")+'</div><button type="button" class="text-btn" data-guide="add">+ Vaardigheid toevoegen</button>';
      }else{
        const ready=readyDoc(doc);body.innerHTML='<div class="wizard-split"><div class="wizard-review"><h3>'+esc(ready.title)+'</h3><p>'+esc([ready.person.name,ready.person.role].filter(Boolean).join(" · ")||"Je kunt je persoonsgegevens in de editor aanvullen.")+'</p><dl><dt>Ontwerp</dt><dd>'+esc(Folio.templates[ready.template][0])+'</dd><dt>Secties</dt><dd>'+esc(ready.sections.map(s=>s.title).join(", ")||"Nog geen secties")+'</dd></dl><p class="hint">In de editor kun je blokken verplaatsen, een foto toevoegen en je cv als PDF exporteren.</p></div><figure class="wizard-preview">'+Gallery.stage(doc.template)+'<figcaption>Eerste pagina van jouw cv</figcaption></figure></div>';
        Gallery.mount(body.querySelector(".mini-stage"),ready,{firstPage:true});
      }
      body.scrollTop=0;$("#wizard-title").focus({preventScroll:true});
    }
    function paletteOptions(key,scheme){
      const colors=Object.entries(Designs.palettes).map(([k,p])=>[k,p.name]);
      if(!Designs.isNew(key))colors.unshift(["","Oorspronkelijk"]);return choices(colors,scheme);
    }
    function clean(){
      closed=true;clearTimeout(timer);events.abort();abortActive=null;dialog.close();body.replaceChildren();error.hidden=true;form.inert=false;
    }
    async function exit(finish=false,discard=false){
      if(ending||closed)return;ending=true;clearTimeout(timer);form.inert=true;
      let saved;
      try{
        if(!discard){capture();doc.guideStep=step;
          if(finish)saved=await write(readyDoc(doc),++edits,true);
          else if(edits>written)await write(Folio.copy(doc),edits);
        }
        await tail;if(closed)return;
      }catch(e){ending=false;form.inert=false;showError(e);return}
      clean();await done(saved);
    }
    function navigate(direction){
      if(ending)return;
      clearTimeout(timer);capture();step+=direction;doc.guideStep=step;
      write(Folio.copy(doc),++edits).catch(showError);render();
    }
    on(form,"input",changed);
    on(form,"change",e=>{
      changed();if(e.target.name==="skill-mode")$("#guide-rows").dataset.mode=e.target.value;
      if(step!==0)return;
      if(e.target.name==="template"){
        const key=value("template");form.elements.palette.innerHTML=paletteOptions(key,Designs.scheme(doc,key)||"");
      }
      if(["template","palette"].includes(e.target.name))previewDesign();
    });
    on(form,"submit",e=>{e.preventDefault();if(step===steps.length-1)exit(true);else navigate(1)});
    on(dialog,"cancel",e=>{e.preventDefault();exit()});
    on(dialog,"click",e=>{
      if(ending)return;
      const b=e.target.closest("[data-guide]"),key=b?.dataset.guide;
      if(!b){if(e.target===dialog&&outside(e,dialog))exit();return}
      if(key==="exit"||key==="discard")exit(false,key==="discard");
      if(key==="back"&&step>0)navigate(-1);
      if(key==="remove"){const rows=$("#guide-rows");b.closest(".guide-entry,.guide-skill").remove();(rows.querySelector("input")||body.querySelector('[data-guide="add"]')).focus();changed()}
      if(key==="add"){
        const rows=$("#guide-rows");if(rows.children.length>=(step===4?500:150))return;
        rows.insertAdjacentHTML("beforeend",step===4?skillField():entryFields(Folio.entry(),step===2));rows.lastElementChild.querySelector("input").focus();changed();
      }
    });
    abortActive=clean;dialog.showModal();render();
  }
  function outside(e,el){const r=el.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
  function tour({show,finish,startWizard}){
    const dialog=$("#guide-tour"),card=dialog.querySelector(".tour-card"),ring=dialog.querySelector(".tour-ring");
    const events=new AbortController();let step=0,target=null,frame=0;
    function position(){
      if(!target||!dialog.open)return;
      const r=target.getBoundingClientRect(),width=dialog.clientWidth,height=dialog.clientHeight,margin=10,gap=12;
      const tools=target.querySelector(".item-toolbar")?.getBoundingClientRect()||r;
      const x=Math.max(4,Math.min(r.left,tools.left)-4),y=Math.max(4,Math.min(r.top,tools.top)-4);
      const right=Math.min(width-4,Math.max(r.right,tools.right)+4),bottom=Math.min(height-4,Math.max(r.bottom,tools.bottom)+4);
      ring.hidden=right<=x||bottom<=y;
      Object.assign(ring.style,{left:x+"px",top:y+"px",width:Math.max(0,right-x)+"px",height:Math.max(0,bottom-y)+"px"});
      const w=card.offsetWidth,h=card.offsetHeight;
      let left=x,top=bottom+gap;
      if(right+gap+w<=width-margin&&height>410){left=right+gap;top=(y+bottom-h)/2}
      else if(top+h>height-margin&&y-h-gap>=margin)top=y-h-gap;
      else if(top+h>height-margin)top=y>height/2?margin:height-h-margin;
      card.style.left=Math.max(margin,Math.min(width-w-margin,left))+"px";card.style.top=Math.max(margin,Math.min(height-h-margin,top))+"px";
    }
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(position)}
    function render(){
      const [title,copy]=tourSteps[step];$("#tour-progress").textContent="Rondleiding · "+(step+1)+" van "+tourSteps.length;
      $("#tour-title").textContent=title;$("#tour-copy").textContent=copy;
      dialog.querySelector('[data-tour="create"]').hidden=step!==tourSteps.length-1;
      dialog.querySelector('[data-tour="back"]').hidden=step===0;dialog.querySelector('[data-tour="next"]').textContent=step===tourSteps.length-1?"Afronden":"Volgende";
      target=show(step);target?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
      $("#tour-title").focus({preventScroll:true});position();schedule();
    }
    function end(restore=true){cancelAnimationFrame(frame);events.abort();abortActive=null;dialog.close();if(restore)finish()}
    dialog.addEventListener("cancel",e=>{e.preventDefault();end()},{signal:events.signal});
    dialog.addEventListener("click",e=>{
      const key=e.target.closest("[data-tour]")?.dataset.tour;
      if(key==="create"){end();startWizard();return}
      if(key==="exit"||!card.contains(e.target)||(key==="next"&&step===tourSteps.length-1)){end();return}
      if(key==="next"||key==="back"){step+=key==="next"?1:-1;render()}
    },{signal:events.signal});
    window.addEventListener("resize",schedule,{signal:events.signal});document.addEventListener("scroll",schedule,{capture:true,signal:events.signal});
    abortActive=()=>end(false);dialog.showModal();render();
  }
  return {welcome,wizard,tour,isDraft,readyDoc,abort(){abortActive?.()}};
})();
