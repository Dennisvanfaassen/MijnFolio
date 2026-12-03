"use strict";
(() => {
  const {esc,copy,templates,colors,presets}=Folio;
  const $=selector=>document.querySelector(selector);
  let repo=null,account=null,accountChannel=null;
  const st={doc:null,dirty:false,tab:"content",zoom:null,scale:1,view:"editor",busy:false,drag:null};
  const itemGroups=new Map();
  let quick=null;
  const paths={
    "edit-file":"M5 3h9l5 5v3 M5 3v18h7 M14 3v6h5 M13 18l6-6 2 2-6 6-3 1z",
    sliders:"M3 7h3m5 0h10 M3 17h10m5 0h3 M8.5 4.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5 M15.5 14.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5",
    expand:"M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6",
    collapse:"M4 10h6V4 M14 4v6h6 M20 14h-6v6 M10 20v-6H4",
    pencil:"M4 20l5-1 11-11-4-4L5 15z M13 7l4 4",dots:"M5 11h.01 M12 11h.01 M19 11h.01",download:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
    sheets:"M8 3h10l3 3v14H8z M4 7v15h12",minus:"M5 12h14",plus:"M12 5v14 M5 12h14",x:"M6 6l12 12M18 6 6 18",
    device:"M3 4h18v13H3z M9 21h6m-3-4v4",user:"M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0 M4 20c0-7 16-7 16 0",briefcase:"M3 8h18v12H3zM8 8V5h8v3 M3 12c5 3 13 3 18 0",book:"M3 5q5-2 9 2 4-4 9-2v13q-5-2-9 2-4-4-9-2z M12 7v13",grid:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",folder:"M3 7V5h7l3 3h8v12H3V7",globe:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3q7 9 0 18-7-9 0-18",image:"M3 4h18v16H3z M3 17l5-5 4 3 4-6 5 7 M8 8h.1",text:"M3 5h18 M3 10h14 M3 15h18 M3 20h10",
    grip:"M9 5h.01 M15 5h.01 M9 12h.01 M15 12h.01 M9 19h.01 M15 19h.01",check:"m4 12 5 5L20 6",copy:"M8 8h12v13H8z M4 16V3h12",file:"M5 3h9l5 5v13H5z M14 3v6h5",upload:"M12 16V4m-5 5 5-5 5 5 M4 17v4h16v-4",
    trash:"M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 10v8 M14 10v8",up:"m5 14 7-7 7 7",down:"m5 10 7 7 7-7",save:"M4 3h13l4 4v14H4z M8 3v6h8V3 M8 21v-8h9v8",spark:"m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",layers:"m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5"
  };
  function ico(name){return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path '+(["dots","grip"].includes(name)?'style="stroke-width:3.2" ':'')+'d="'+(paths[name]||paths.file)+'"/></svg>'}
  document.querySelectorAll("[data-icon]").forEach(n=>n.innerHTML=ico(n.dataset.icon));
  let modalSave=null,toastTimer,lastRemoval=null;
  function toast(msg,undo=false){
    const t=$("#toast");t.textContent=msg;
    if(undo){
      const b=document.createElement("button");b.type="button";b.dataset.action="undo-remove";b.dataset.doc=st.doc.id;b.textContent="Ongedaan maken";t.append(b);
    }
    t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,undo?10000:4200);
  }
  function status(msg,problem=false){$("#save-status").textContent=msg;$("#save-status").classList.toggle("problem",problem)}
  const narrowScreen=matchMedia("(max-width:760px)");
  function positionStatus(){const host=narrowScreen.matches?$("#mobile-status-slot"):$(".side-status");host.append($("#save-status"))}
  positionStatus();narrowScreen.addEventListener("change",positionStatus);
  async function persist(){
    st.dirty=true;status("Bezig met opslaan…");
    try{
      st.doc=await repo.save(st.doc);st.dirty=false;storageStatus();return true
    }catch(error){status("Niet opgeslagen",true);toast(error.message||"Opslaan mislukt. Maak een bewerkbare kopie.");return false}
  }
  function storageStatus(){status("Lokaal opgeslagen")}
  function canLeave(){return !st.dirty||confirm("Je laatste wijzigingen zijn nog niet opgeslagen. Wil je dit cv toch verlaten? Via Opties kun je eerst een bewerkbare kopie downloaden.")}
  function view(name){st.view=name;$("#workspace").hidden=name!=="editor";$("#library-view").hidden=name!=="home";
    for(const key of ["home","editor"]){const button=$("#nav-"+key);button.classList.toggle("selected",name===key);
      if(name===key)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current")}
  }
  function mobilePane(pane){
    $("#workspace").dataset.mobile=pane;
    document.querySelectorAll(".mobile-switch button").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.pane===pane)));
    if(pane==="preview")requestAnimationFrame(fit);
  }
  function focusCanvas(){
    const active=$("#workspace").classList.toggle("canvas-focus"),button=$(".focus-button");
    const label=active?"Bewerkpaneel tonen":"Werkvlak vergroten";button.setAttribute("aria-pressed",String(active));button.setAttribute("aria-label",label);button.title=label;button.innerHTML=ico(active?"collapse":"expand");requestAnimationFrame(fit);
  }
  function fit(){
    if(st.view!=="editor")return;const viewport=$("#viewport"),wrap=$("#pages .page-wrap");if(!wrap)return;
    const sheet=wrap.firstElementChild,w=sheet.offsetWidth,h=sheet.offsetHeight;
    if(!w||!viewport.clientWidth||!viewport.clientHeight)return;
    const styles=getComputedStyle($("#pages"));
    const width=viewport.clientWidth-parseFloat(styles.paddingLeft)-parseFloat(styles.paddingRight);
    const height=viewport.clientHeight-parseFloat(styles.paddingTop)-parseFloat(styles.paddingBottom);
    st.scale=st.zoom??Math.max(.15,Math.min(1,width/w,narrowScreen.matches?1:height/h));
    $("#zoom-label").textContent=Math.round(st.scale*100)+"%";
    document.querySelector('[data-action="zoom-out"]').disabled=st.scale<=.2;
    document.querySelector('[data-action="zoom-in"]').disabled=st.scale>=1.6;
    $("#pages").querySelectorAll(".page-wrap").forEach(frame=>{frame.style.width=(w*st.scale)+"px";frame.style.height=(h*st.scale)+"px";frame.firstElementChild.style.transform="scale("+st.scale+")"});
    positionQuick();
  }
  function itemRows(s){return s.type==="tags"?Folio.ratings(s):s.entries}
  function itemNoun(s){return ({briefcase:"Baan",book:"Opleiding",folder:"Project",globe:"Taal",grid:"Vaardigheid"})[s.icon]||"Onderdeel"}
  function itemKey(id,index){return id+":"+index}
  function registerItems(sheet,sections){
    for(const host of sheet.querySelectorAll("[data-item-index]")){
      const id=host.closest("[data-section]").dataset.section,index=Number(host.dataset.itemIndex);
      const key=itemKey(id,index),{section,rows}=sections.get(id);
      let group=itemGroups.get(key);
      if(!group){
        const row=rows[index],label=(row.label||[row.title,row.organization,row.period].filter(Boolean).join(" · ")||row.body||section.title).slice(0,160);
        group={id,index,label,noun:itemNoun(section),hosts:[]};itemGroups.set(key,group);
        host.tabIndex=0;host.setAttribute("role","group");host.setAttribute("aria-label",group.noun+" · "+label);
      }
      host.dataset.itemKey=key;group.hosts.push(host);
    }
  }
  function hideQuick(){
    if(!quick)return;
    const {tools,group,host}=quick;quick=null;tools.remove();host.classList.remove("tools-host");
    for(const part of group.hosts)part.classList.remove("item-active");
  }
  function positionQuick(){
    if(!quick)return;
    const {host,tools}=quick,rect=host.getBoundingClientRect();
    const view=$("#viewport").getBoundingClientRect(),page=host.closest(".page-wrap").getBoundingClientRect();
    const left=Math.max(view.left,page.left)+2,right=Math.min(view.right,page.right)-2;
    const top=Math.max(view.top,page.top)+2,bottom=Math.min(view.bottom,page.bottom)-2;
    const w=tools.offsetWidth,h=tools.offsetHeight;
    const x=Math.max(left,Math.min(rect.right-w,right-w));
    const y=rect.top-h>=top?rect.top-h+1:Math.max(top,Math.min(rect.bottom-1,bottom-h));
    tools.style.left=(x-rect.left)/st.scale-host.clientLeft+"px";
    tools.style.top=(y-rect.top)/st.scale-host.clientTop+"px";
    tools.style.transform="scale("+1/st.scale+")";
  }
  function showQuick(host){
    if(quick?.host===host||st.drag)return;
    const group=itemGroups.get(host.dataset.itemKey);if(!group)return;
    hideQuick();
    const tools=document.createElement("span");tools.className="item-toolbar";
    tools.setAttribute("role","group");tools.setAttribute("aria-label",group.noun+" · "+group.label);
    for(const [action,icon,verb] of [["edit-item","pencil","Bewerk"],["delete-item","x","Verwijder"]]){
      const b=document.createElement("button");b.type="button";b.dataset.action=action;b.dataset.id=group.id;b.dataset.index=group.index;
      b.title=verb+" "+group.label;b.setAttribute("aria-label",b.title);b.innerHTML=ico(icon);tools.append(b);
    }
    for(const part of group.hosts)part.classList.add("item-active");
    host.classList.add("tools-host");host.append(tools);quick={host,group,tools};positionQuick();
  }
  function focusItem(id,index){
    const host=itemGroups.get(itemKey(id,index))?.hosts[0]||itemGroups.get(itemKey(id,index-1))?.hosts[0];
    const heading=()=>[...$("#pages").querySelectorAll(".paper-block-menu")].find(b=>b.dataset.id===id);
    (host||heading())?.focus({preventScroll:true});
  }
  function renderPaper(){hideQuick();itemGroups.clear();const sheets=Paper.render(st.doc),pages=$("#pages"),print=$("#print-pages");pages.replaceChildren();print.replaceChildren();
    const sections=new Map(st.doc.sections.filter(s=>s.type==="entries"||s.type==="tags").map(section=>[section.id,{section,rows:itemRows(section)}]));
    for(const s of sheets){
      const frame=document.createElement("div");frame.className="page-wrap";print.append(s.cloneNode(true));
      registerItems(s,sections);
      s.querySelectorAll("[data-section]").forEach(n=>{n.draggable=true});
      s.querySelectorAll(".cv-heading").forEach(h=>{
        const menu=document.createElement("button");menu.type="button";menu.className="paper-block-menu";menu.dataset.action="section-options";menu.dataset.id=h.dataset.section;
        menu.title="Blokopties";menu.setAttribute("aria-label","Opties voor "+h.textContent);menu.innerHTML=ico("dots");h.append(menu);
      });
      frame.append(s);pages.append(frame)
    }
    $("#page-count").textContent=sheets.length+(sheets.length===1?" pagina":" pagina’s");$("#canvas-design").textContent=templates[st.doc.template][0];fit();
  }
  function initials(p){return (p.name||"CV").trim().split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase()}
  function sectionRow(s){
    return '<div class="section-row" draggable="true" data-id="'+s.id+'" data-icon-kind="'+s.icon+'"><span class="grip" aria-hidden="true">'+ico("grip")+'</span><button class="section-edit" data-action="section" data-id="'+s.id+'"><span class="tile-icon">'+ico(s.icon)+'</span><span class="section-name">'+esc(s.title)+'</span></button><button class="mini-tool" data-action="section-options" data-id="'+s.id+'" aria-label="Opties voor '+esc(s.title)+'">'+ico("dots")+'</button></div>';
  }
  function blockList(d){
    if(!Folio.twoColumns(d.template))return '<div class="section-list">'+d.sections.map(sectionRow).join("")+'</div>';
    const groups=Designs.sideFirst(d.template)?["side","main"]:["main","side"];
    return groups.map(area=>{
      const items=d.sections.filter(s=>s.area===area);
      return '<div class="panel-zone" data-area="'+area+'"><h3>'+(area==="main"?"Hoofdkolom":"Zijbalk")+'</h3><div class="section-list">'+items.map(sectionRow).join("")+'</div>'+
        (!items.length?'<div class="empty-zone">Sleep hier een blok</div>':'')+'</div>';
    }).join("");
  }
  function renderPanel(){
    const d=st.doc;document.querySelectorAll(".tabs button").forEach(b=>{b.classList.toggle("active",b.dataset.tab===st.tab);b.setAttribute("aria-pressed",String(b.dataset.tab===st.tab))});
    if(st.tab==="design"){
      const current=templates[d.template],scheme=Designs.scheme(d),legacy=!Designs.isNew(d.template);
      $("#panel").innerHTML='<div class="panel-head"><h2>Ontwerp</h2></div><button class="current-design" data-action="gallery"><span class="current-design-art">'+Gallery.stage(d.template)+'</span><span><strong>'+esc(current[0])+'</strong><small>Ontwerp wijzigen</small></span>'+ico("layers")+'</button>'+
        '<div class="panel-head"><h3>Kleurenschema</h3></div>'+Gallery.choices(scheme,true,legacy)+
        (legacy&&!scheme?'<details class="original-accents"><summary>Accentkleur aanpassen</summary><div class="accents">'+Object.entries(colors).map(([name,value])=>'<button class="accent-choice '+(value===Folio.tone(d)?'chosen':'')+'" style="--swatch:'+value+'" data-action="color" data-key="'+value+'" title="'+name+'" aria-label="'+name+'" aria-pressed="'+(value===Folio.tone(d))+'"><i></i></button>').join("")+'</div></details>':"");
      Gallery.mount($("#panel .mini-stage"),d);Gallery.observeVisible();return
    }
    const p=d.person;
    $("#panel").innerHTML='<div class="panel-head"><h2>Persoonsgegevens</h2></div><button class="person-card" data-action="person"><span class="avatar">'+(p.photo?'<img alt="" src="'+p.photo+'">':esc(initials(p)))+'</span><span><strong>'+esc(p.name||"Naam toevoegen")+'</strong><small>'+esc(p.role||"Contactgegevens en foto")+'</small></span>'+ico("pencil")+'</button>'+
      '<div class="panel-head block-heading"><h2>Blokken</h2><button class="add-section" data-action="add" aria-label="Blok toevoegen" aria-expanded="false">'+ico("plus")+'Toevoegen</button></div>'+
      (lastRemoval?.doc===d.id?'<button class="text-btn" data-action="undo-remove">Verwijdering ongedaan maken</button>':'')+
      blockList(d)+'<div class="side-footer"><button class="text-btn" data-action="vacancy">'+ico("spark")+'Afstemmen op een vacature</button></div>';
  }
  function render(){if(!st.doc)return;view("editor");$("#doc-title").textContent=st.doc.title;document.title=st.doc.title+" — MijnFolio";renderPanel();renderPaper()}
  async function home(){
    if(!canLeave())return;
    hideQuick();if($("#toast [data-action=undo-remove]"))$("#toast").hidden=true;
    const docs=(await repo.all()).filter(d=>d.id!=="base").sort((a,b)=>b.updated-a.updated);
    view("home");document.title="Mijn cv’s — MijnFolio";
    $("#library-view").innerHTML='<div class="library-head"><div><span class="crumb">Mijn werkruimte</span><h1>Mijn cv’s</h1><p class="hint">'+docs.length+' '+(docs.length===1?'document':'documenten')+' op dit apparaat</p></div><div class="library-actions"><button class="btn secondary" data-action="guide">'+ico("book")+'Starthulp</button><button class="btn secondary" data-action="import">'+ico("upload")+'Importeren</button><button class="btn primary" data-action="new">'+ico("plus")+'Nieuw cv</button></div></div><div class="cv-grid">'+
      docs.map(d=>{
        const draft=Guide.isDraft(d),attr=' data-id="'+esc(d.id)+'"';
        const detail=draft?'Hervatten · Stap '+(d.guideStep+1)+' van 6':templates[d.template][0]+' · '+esc(new Date(d.updated).toLocaleDateString("nl-NL",{day:"numeric",month:"short",year:"numeric"}));
        const card='<button class="doc-card" data-action="'+(draft?'guided-cv':'open-doc')+'"'+attr+'><span class="card-preview actual-cover">'+Gallery.stage(d.template)+'</span><span class="card-text"><strong>'+esc(d.title)+'</strong><small>'+detail+'</small></span></button>';
        return draft?'<div class="draft-card">'+card+'<button class="text-btn" data-action="unguided-cv"'+attr+'>Verder in de editor</button></div>':card;
      }).join("")+'</div>'+
      (!docs.length?'<div class="account-empty">'+ico("sheets")+'<h2>Je eerste cv</h2><p>Kies <strong>Nieuw cv</strong> om met een ontwerp te beginnen, of importeer een bewerkbare Folio-kopie.</p></div>':'');
    $("#library-view").querySelectorAll(".mini-stage").forEach((host,i)=>Gallery.mount(host,Guide.isDraft(docs[i])?Guide.readyDoc(docs[i]):docs[i]));Gallery.observeVisible();
  }
  function showWelcome(focus=true){
    if(!$(".guide-welcome")){
      $(".library-head").insertAdjacentHTML("afterend",Guide.welcome(ico));
      const empty=$(".account-empty");if(empty)empty.hidden=true;
      Gallery.mount($(".welcome-art .mini-stage"),Gallery.example("maison"));
    }
    if(focus)$("#welcome-title").focus();
  }
  function dismissWelcome(focus=false){
    $(".guide-welcome")?.remove();const empty=$(".account-empty");if(empty)empty.hidden=false;
    if(focus)$('[data-action="guide"]')?.focus();Gallery.observeVisible();
  }
  function showSaved(doc){
    st.doc=doc;st.dirty=false;st.zoom=null;st.tab="content";storageStatus();render();mobilePane("preview");$("#viewport").scrollTop=0;
  }
  async function guidedCv(id){
    if(!canLeave())return;
    const existing=id?await repo.get(id):(await repo.all()).filter(Guide.isDraft).sort((a,b)=>b.updated-a.updated)[0];
    if(id&&!Guide.isDraft(existing)){if(existing)await openDoc(id);else await home();return}
    dismissWelcome();
    Guide.wizard({existing,repository:repo,done:saved=>run(async()=>{
      if(saved)showSaved(saved);else{await home();$('[data-action="guide"]').focus()}
    })});
  }
  function guidedTour(){
    dismissWelcome();
    const before={doc:st.doc,tab:st.tab,zoom:st.zoom,dirty:st.dirty,pane:$("#workspace").dataset.mobile,focus:$("#workspace").classList.contains("canvas-focus"),removal:lastRemoval};
    const demo=Gallery.example("maison");demo.title="Voorbeeld-cv · Rondleiding";
    if(before.focus)focusCanvas();lastRemoval=null;
    Guide.tour({startWizard:()=>run(()=>guidedCv()),show(index){
      hideQuick();
      if(index===0){view("home");return $('.library-actions [data-action="new"]')}
      st.doc=demo;st.dirty=false;st.zoom=null;st.tab=index===1?"design":"content";mobilePane(index<3?"edit":"preview");
      render();fit();
      if(index===1)return $(".current-design");
      if(index===2)return $(".add-section");
      if(index===3){
        const host=$("#pages .entry-block[data-item-key]");host.scrollIntoView({block:"nearest",behavior:"instant"});showQuick(host);return host;
      }
      return $('.doc-actions [data-action="print"]');
    },finish(){
      hideQuick();st.doc=before.doc;st.tab=before.tab;st.zoom=before.zoom;st.dirty=before.dirty;lastRemoval=before.removal;
      if(before.focus)focusCanvas();mobilePane(before.pane);
      if(st.doc)render();else{itemGroups.clear();for(const id of ["#panel","#pages","#print-pages","#measure"])$(id).replaceChildren()}
      view("home");document.title="Mijn cv’s — MijnFolio";Gallery.observeVisible();$('[data-action="guide"]').focus();
    }});
  }
  async function openDoc(id){if(!canLeave())return;const d=await repo.get(id);if(!d){await home();return}st.doc=d;st.dirty=false;st.zoom=null;st.tab="content";storageStatus();render();$("#viewport").scrollTop=0}
  function close(){if($("#dialog").open)$("#dialog").close();modalSave=null;Gallery.observeVisible()}
  const input=(key,label,value="",opts={})=>'<label class="field">'+esc(label)+(opts.area?'<textarea name="'+key+'" rows="'+(opts.rows||4)+'" maxlength="'+(opts.max||40000)+'">'+esc(value)+'</textarea>':'<input type="text" name="'+key+'" maxlength="'+(opts.max||500)+'" value="'+esc(value)+'">')+'</label>';
  const option=(action,icon,title,sub="",extra="")=>'<button type="button" class="action-choice" data-action="'+action+'" '+extra+'><span class="tile-icon">'+ico(icon)+'</span><span><strong>'+esc(title)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
  function modal(title,body,save=null,label="Opslaan"){
    modalSave=save;$("#modal-title").textContent=title;$("#modal-body").innerHTML=body+'<p class="modal-error" role="alert" hidden></p>';
    $("#modal-foot").innerHTML=save?'<button type="button" class="btn secondary" data-action="close">Annuleren</button><button class="btn primary" type="submit">'+esc(label)+'</button>':"";
    if(!$("#dialog").open)$("#dialog").showModal();$("#modal-body").scrollTop=0;
    const focus=$("#modal-body input:not([type=file]), #modal-body textarea, #modal-body button");if(focus)focus.focus()
  }
  const val=(form,key)=>String(new FormData(form).get(key)||"").trim();
  function required(s,label){if(!s.trim())throw Error("Vul "+label+" in.");return s}
  function fileInput(name,existing,label){
    return (existing?'<img class="thumb-media" alt="Huidige afbeelding" src="'+existing+'"><label class="check"><input type="checkbox" name="remove-image">Afbeelding verwijderen</label>':"")+'<label class="field">'+label+'<input name="'+name+'" type="file" accept="image/png,image/jpeg,image/webp"></label>';
  }
  async function imageFrom(form,old){
    const f=form.elements.picture?.files[0];if(!f)return form.elements["remove-image"]?.checked?"":old;
    if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>18*1024*1024)throw Error("Kies een JPG-, PNG- of WebP-bestand tot 18 MB.");
    const url=URL.createObjectURL(f);try{
      const img=new Image();img.src=url;await img.decode();
      const ratio=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL("image/jpeg",.85)
    }catch{throw Error("Deze afbeelding kan niet worden geopend.")}finally{URL.revokeObjectURL(url)}
  }
  function person(){
    const p=st.doc.person;
    modal("Persoonsgegevens",input("name","Volledige naam",p.name)+input("role","Functietitel",p.role)+contactFields(p)+fileInput("picture",p.photo,"Profielfoto kiezen"),async f=>{
      const next={...p,photo:await imageFrom(f,p.photo)};for(const k of ["name","role","email","phone","address","location","website"])next[k]=val(f,k);
      st.doc.person=next;await finishEdit()
    });
  }
  const contactFields=p=>'<div class="inline-pair">'+input("email","E-mailadres",p.email)+input("phone","Telefoon",p.phone)+'</div>'+input("address","Straat en huisnummer",p.address)+input("location","Postcode en woonplaats",p.location)+input("website","Website of portfolio",p.website);
  async function finishEdit(){close();await persist();render()}
  function entryFields(e){
    return input("entry-title","Functie, opleiding of project",e.title)+'<div class="inline-pair">'+input("entry-org","Organisatie",e.organization)+input("entry-period","Periode",e.period,{max:200})+'</div>'+input("entry-body","Toelichting",e.body,{area:true,rows:3});
  }
  function readEntry(container){
    const get=key=>container.querySelector('[name="entry-'+key+'"]').value.trim();
    return {title:get("title"),organization:get("org"),period:get("period"),body:get("body")};
  }
  function changeItem(s,index,count,...items){
    const rows=itemRows(s).slice();
    if(!Number.isInteger(index)||index<0||index+count>rows.length)return false;
    rows.splice(index,count,...items);
    if(s.type==="entries")s.entries=rows;
    else {s.ratings=rows;s.text=rows.map(r=>r.label).join("\n")}
    return true;
  }
  function editItem(s,index){
    const row=itemRows(s)[index];if(!row)return;
    const isRating=s.type==="tags";
    modal(itemNoun(s)+" bewerken",isRating?RatingEditor.single(row,s,st.doc.template):entryFields(row),async form=>{
      const next=isRating?RatingEditor.readRow(form):readEntry(form);
      if(isRating)required(next.label,"een naam");
      else if(!Object.values(next).some(Boolean))throw Error("Vul ten minste één veld in.");
      changeItem(s,index,1,next);await finishEdit();focusItem(s.id,index);
    });
  }
  async function deleteItem(s,index){
    const row=itemRows(s)[index];if(!row)return;
    lastRemoval={doc:st.doc.id,sectionId:s.id,index,item:copy(row)};
    changeItem(s,index,1);await finishEdit();focusItem(s.id,index);
    if(!st.dirty)toast("‘"+(row.label||row.title||row.organization||itemNoun(s)).slice(0,70)+"’ verwijderd.",true);
  }
  async function undoRemoval(){
    const removed=lastRemoval;if(!removed||removed.doc!==st.doc?.id||st.view!=="editor")return;
    if(removed.block)st.doc.sections.splice(removed.index,0,removed.block);
    else{
      const section=st.doc.sections.find(s=>s.id===removed.sectionId);if(!section)return;
      changeItem(section,Math.min(removed.index,itemRows(section).length),0,removed.item);
    }
    lastRemoval=null;$("#toast").hidden=true;await finishEdit();
    if(removed.sectionId)focusItem(removed.sectionId,removed.index);
  }
  function entryForm(e,open=false){return '<details class="entry-form" '+(open?'open':'')+'><summary>'+esc(e.title||"Nieuw onderdeel")+'</summary>'+entryFields(e)+'<button type="button" class="text-btn danger" data-action="remove-entry">'+ico("trash")+'Verwijderen</button></details>'}
  function editSection(s,isNew=false,beforeId=null){
    let body=input("title","Sectietitel",s.title,{max:200});
    if(s.type==="entries")body+='<div id="entry-list">'+(s.entries.length?s.entries:[Folio.entry()]).map((e,i)=>entryForm(e,i===0)).join("")+'</div><button type="button" class="text-btn" data-action="add-entry">'+ico("plus")+'Onderdeel toevoegen</button>';
    if(s.type==="text")body+=input("text","Tekst",s.text,{area:true,rows:7});
    if(s.type==="tags")body+=RatingEditor.form(s,st.doc.template);
    if(s.type==="contact")body+=contactFields(st.doc.person);
    if(s.type==="image")body+=fileInput("picture",s.image,"Afbeelding kiezen")+input("caption","Bijschrift",s.caption,{max:2000});
    if(Folio.twoColumns(st.doc.template))body+='<label class="field">Plaats op het cv<select name="placement"><option value="main">Hoofdkolom</option><option value="side" '+(s.area==="side"?"selected":"")+'>Zijbalk</option></select></label>';
    modal(isNew?"Sectie toevoegen":s.title+" bewerken",body,async f=>{
      const next={...s,title:required(val(f,"title"),"een sectietitel"),area:f.elements.placement?.value||s.area};
      if(s.type==="image"){next.image=await imageFrom(f,s.image);next.caption=val(f,"caption");if(!next.image)throw Error("Kies een afbeelding voor deze sectie.")}
      if(s.type==="text")next.text=val(f,"text");
      if(s.type==="tags")Object.assign(next,RatingEditor.read(f));
      if(s.type==="contact")for(const k of ["email","phone","address","location","website"])st.doc.person[k]=val(f,k);
      if(s.type==="entries")next.entries=Array.from(f.querySelectorAll(".entry-form"),readEntry).filter(e=>Object.values(e).some(Boolean));
      if(isNew){const index=st.doc.sections.findIndex(x=>x.id===beforeId);st.doc.sections.splice(index<0?st.doc.sections.length:index,0,next)}
      else st.doc.sections[st.doc.sections.findIndex(x=>x.id===s.id)]=next;
      await finishEdit()
    },isNew?"Toevoegen":"Opslaan");
    if(s.type==="tags")RatingEditor.refresh();
  }
  function add(){
    const old=$("#palette"),button=$(".add-section");button.setAttribute("aria-expanded",String(!old));if(old){old.remove();return}
    $(".block-heading").insertAdjacentHTML("afterend",'<div id="palette"><p class="hint">Kies een blok of sleep het op je cv.</p><div class="block-list">'+presets.map((p,i)=>'<button type="button" class="block-tile" draggable="true" data-action="preset" data-index="'+i+'">'+ico(p[2])+esc(p[0])+'</button>').join("")+'</div></div>');
    $("#palette").scrollIntoView({block:"nearest"})
  }
  function peerBlocks(s){return st.doc.sections.filter(x=>!Folio.twoColumns(st.doc.template)||x.area===s.area)}
  function sectionOptions(id){const s=st.doc.sections.find(item=>item.id===id);if(!s)return;
    const peers=peerBlocks(s),j=peers.indexOf(s);
    const attr='data-id="'+id+'"';modal(s.title,'<div class="choice-grid">'+option("section",s.icon,"Bewerken","",attr)+
      option("move-up","up","Omhoog verplaatsen","",attr+(j===0?" disabled":""))+option("move-down","down","Omlaag verplaatsen","",attr+(j===peers.length-1?" disabled":""))+
      (Folio.twoColumns(st.doc.template)?option("move-col","layers",s.area==="side"?"Naar hoofdkolom verplaatsen":"Naar zijbalk verplaatsen","",attr):"")+
      (s.type!=="contact"?option("copy-block","copy","Blok dupliceren","",attr):"")+
      option("remove-section","trash","Sectie verwijderen","",attr)+'</div>')}
  function options(){modal("Documentopties",'<div class="choice-grid">'+
    option("duplicate","copy","Cv dupliceren","Maak een aparte versie voor een sollicitatie.")+
    option("base","user","Bewaar als basisprofiel","Gebruik de inhoud als startpunt voor nieuwe cv’s.")+
    option("backup","download","Bewerkbare kopie downloaden","Bewaar tekst, afbeeldingen en vormgeving in één bestand.")+
    option("import","upload","Cv importeren","Open een eerder gedownloade bewerkbare kopie.")+
    option("rename","pencil","Cv hernoemen")+option("delete","trash","Cv verwijderen")+'</div>')}
  function backup(){
    const data={...copy(st.doc)};delete data.id;delete data.rev;delete data.updated;
    const blob=new Blob([JSON.stringify({format:"folio-cv",version:1,document:data},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(st.doc.title.replace(/[<>:"/\\|?*\x00-\x1F]/g,"-")||"Mijn-cv")+".folio.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);close()
  }
  async function newCv(duplicate=false){
    const base=await repo.get("base"),source=duplicate?st.doc:base;
    const chosen=source?.template||"profielblauw";
    modal(duplicate?"Cv dupliceren":"Nieuw cv",input("name","Documentnaam",duplicate?(st.doc.title.slice(0,178)+" – kopie"):"Mijn cv",{max:200})+
      (!duplicate?Gallery.markup(chosen,source):"")+
      (!duplicate&&base?'<label class="check"><input name="use-base" type="checkbox" checked>Begin met mijn basisprofiel</label>':""),
      async f=>{
        const title=required(val(f,"name"),"een documentnaam");if(!canLeave())return;
        const selected=duplicate?chosen:val(f,"new-template");
        const d=source&&(duplicate||f.elements["use-base"]?.checked)?Folio.selectTemplate(copy(source),selected):Folio.starter(title,selected);
        if(!duplicate)Gallery.apply(d,selected,val(f,"new-scheme"));
        d.title=title;d.id=Folio.uid();d.rev=0;st.doc=d;st.tab="content";st.zoom=null;await finishEdit();$("#viewport").scrollTop=0;
      },duplicate?"Kopie maken":"Cv maken");
    if(!duplicate)Gallery.hydrate($("#modal-body"));
  }
  function chooseDesign(){
    modal("Ontwerp kiezen",Gallery.markup(st.doc.template,st.doc),async f=>{
      Gallery.apply(st.doc,val(f,"new-template"),val(f,"new-scheme"));await finishEdit();if(narrowScreen.matches)mobilePane("preview")
    },"Toepassen");
    Gallery.hydrate($("#modal-body"));
  }
  function vacancy(){
    modal("Afstemmen op een vacature",'<p class="hint" style="margin:0 0 12px">Maak een opdracht met de vacature en je cv-tekst. Je kunt de opdracht zelf in ChatGPT plakken. De aparte contactvelden en afbeeldingen worden overgeslagen.</p>'+
      input("vacancy","Vacaturetekst","",{area:true,rows:6}),async f=>{
        const vacancyText=required(val(f,"vacancy"),"een vacaturetekst"),d=st.doc;
        const sections=d.sections.filter(s=>!["image","contact"].includes(s.type)).map(s=>s.title+"\n"+(s.type==="entries"?s.entries.map(e=>[e.title,e.organization,e.period,e.body].filter(Boolean).join(" · ")).join("\n"):s.type==="tags"?Folio.ratings(s).map(r=>[r.label,r.detail].filter(Boolean).join(" – ")).join("\n"):s.text)).join("\n\n");
        const prompt="Help mijn cv af te stemmen op deze vacature. Gebruik alleen de onderstaande ervaring. Stel een korte profieltekst, een sectievolgorde en maximaal vijf concrete tekstwijzigingen voor. Verzin geen cijfers, vaardigheden of verantwoordelijkheden. Benoem ontbrekende informatie als vraag.\n\nVACATURE\n"+vacancyText+"\n\nMIJN CV\n"+d.person.role+"\n\n"+sections;
        modal("Opdracht voor ChatGPT",input("prompt","Kopieer deze opdracht",prompt,{area:true,rows:12,max:1000000}),async form=>{
          const field=form.elements.prompt;try{await navigator.clipboard.writeText(field.value);close();toast("Opdracht gekopieerd.")}catch{field.focus();field.select();toast("Druk op Ctrl+C om de geselecteerde tekst te kopiëren.")}
        },"Kopiëren");
      },"Opdracht maken");
  }
  async function action(a,b){
    const id=b.dataset.id,s=st.doc?.sections.find(x=>x.id===id);
    switch(a){
      case "close":close();break;
      case "account":if(account)modal(account.onDevice?"Mijn werkruimte":"Mijn account",'<p class="account-details">'+esc(account.email)+'</p><div class="choice-grid">'+option("logout","user",account.onDevice?"Werkruimte sluiten":"Uitloggen","Sluit je persoonlijke werkruimte op dit apparaat.")+'</div>');break;
      case "logout":if(account&&canLeave()){notifyLock(account.id);lockWorkspace()}break;
      case "home":await home();break;
      case "guide":showWelcome();break;
      case "dismiss-guide":dismissWelcome(true);break;
      case "guided-tour":guidedTour();break;
      case "guided-cv":await guidedCv(id);break;
      case "unguided-cv":{
        if(!canLeave())break;
        const d=await repo.get(id);
        if(d)showSaved(Guide.isDraft(d)?await repo.save(Guide.readyDoc(d)):d);else await home();break;
      }
      case "editor":if(st.doc)render();else await newCv();break;
      case "open-doc":await openDoc(id);break;
      case "new":await newCv();break;
      case "person":person();break;
      case "add":add();break;
      case "preset":editSection(Folio.section(presets[Number(b.dataset.index)]),true);break;
      case "section":if(s)editSection(s);break;
      case "section-options":sectionOptions(id);break;
      case "edit-item":if(s)editItem(s,Number(b.dataset.index));break;
      case "delete-item":if(s)await deleteItem(s,Number(b.dataset.index));break;
      case "add-entry":$("#entry-list").insertAdjacentHTML("beforeend",entryForm(Folio.entry(),true));$("#entry-list").lastElementChild.querySelector("input").focus();break;
      case "remove-entry":b.closest("details").remove();break;
      case "add-rating":{
        const list=$("#rating-rows");list.insertAdjacentHTML("beforeend",RatingEditor.addRow({label:"",detail:"",level:null},$("#rating-editor").dataset.language==="true"));
        list.lastElementChild.querySelector("input").focus();RatingEditor.refresh();break
      }
      case "remove-rating":b.closest(".rating-fields").remove();RatingEditor.refresh();break;
      case "move-up":case "move-down":{
        const peers=peerBlocks(s),j=peers.indexOf(s),offset=a==="move-up"?-1:2;
        if(Folio.moveBlock(st.doc,id,s.area,peers[j+offset]?.id))await finishEdit();break
      }
      case "copy-block":{const duplicate=copy(s);duplicate.id=Folio.uid();duplicate.title=s.title.slice(0,190)+" (kopie)";st.doc.sections.splice(st.doc.sections.indexOf(s)+1,0,duplicate);await finishEdit();break}
      case "move-col":s.area=s.area==="side"?"main":"side";await finishEdit();break;
      case "remove-section":modal("Blok verwijderen","<p>Wil je “"+esc(s.title)+"” uit dit cv verwijderen?</p>",async()=>{
        lastRemoval={doc:st.doc.id,block:copy(s),index:st.doc.sections.indexOf(s)};
        st.doc.sections=st.doc.sections.filter(x=>x.id!==id);await finishEdit();
        if(!st.dirty)toast("‘"+s.title.slice(0,70)+"’ verwijderd.",true);
      },"Verwijderen");break;
      case "undo-remove":if(!b.dataset.doc||b.dataset.doc===st.doc?.id)await undoRemoval();break;
      case "tab":st.tab=b.dataset.tab;renderPanel();break;
      case "mobile-pane":mobilePane(b.dataset.pane);break;
      case "focus-canvas":focusCanvas();break;
      case "gallery":chooseDesign();break;
      case "scheme":Gallery.apply(st.doc,st.doc.template,b.dataset.key);await finishEdit();break;
      case "color":st.doc[st.doc.template==="profielblauw"?"profileColor":"color"]=b.dataset.key;await finishEdit();break;
      case "options":options();break;
      case "rename":modal("Cv hernoemen",input("name","Documentnaam",st.doc.title,{max:200}),async f=>{st.doc.title=required(val(f,"name"),"een documentnaam");await finishEdit()});break;
      case "duplicate":await newCv(true);break;
      case "base":{
        const old=await repo.get("base");
        modal("Basisprofiel bewaren","<p>"+(old?"Het bestaande basisprofiel wordt vervangen door dit cv.":"Nieuwe cv’s kunnen beginnen met de gegevens, secties en vormgeving uit dit cv.")+"</p>",async()=>{
          await repo.save({...copy(st.doc),id:"base",rev:old?.rev||0});close();toast("Basisprofiel bewaard.")
        },"Bewaren");break}
      case "backup":backup();break;
      case "import":if(canLeave())$("#import-file").click();break;
      case "delete":modal("Cv verwijderen","<p>Wil je “"+esc(st.doc.title)+"” van dit apparaat verwijderen?</p>",async()=>{
        await repo.remove(st.doc);st.doc=null;st.dirty=false;close();await home()
      },"Verwijderen");break;
      case "vacancy":vacancy();break;
      case "zoom-in":case "zoom-out":st.zoom=Math.max(.2,Math.min(1.6,st.scale+(a==="zoom-in"?.1:-.1)));fit();break;
      case "zoom-fit":st.zoom=null;fit();break;
      case "print":renderPaper();await Promise.all([...$("#print-pages").querySelectorAll("img")].map(img=>img.decode().catch(()=>{})));window.print();break;
    }
  }
  function report(error){const message=error.message||"Deze actie is mislukt.";if($("#dialog").open){const el=$(".modal-error");el.hidden=false;el.textContent=message}else toast(message)}
  async function run(fn){if(!repo||st.busy)return;st.busy=true;try{await fn()}catch(error){report(error)}finally{st.busy=false}}
  const liveItem=target=>target?.closest?.("#pages [data-item-key]");
  const pages=$("#pages");
  let pressedQuickButton=false;
  document.addEventListener("pointerdown",e=>{pressedQuickButton=!!e.target.closest(".item-toolbar")});
  pages.addEventListener("pointerover",e=>{
    const host=liveItem(e.target);
    if(e.pointerType==="mouse"&&host)showQuick(host);
  });
  pages.addEventListener("pointerout",e=>{
    if(e.pointerType==="mouse"&&quick&&!quick.host.contains(e.relatedTarget)&&!quick.tools.contains(document.activeElement))hideQuick();
  });
  document.addEventListener("focusin",e=>{
    if($("#guide-tour").open)return;
    const host=liveItem(e.target);
    if(host)showQuick(host);else if(!$("#dialog").open)hideQuick();
  });
  pages.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&e.target.matches("[data-item-key]")){
      e.preventDefault();const host=e.target;showQuick(host);quick?.tools.firstElementChild.click();
    }
  });
  $("#viewport").addEventListener("scroll",()=>{
    if(!quick)return;
    const rect=quick.host.getBoundingClientRect(),v=$("#viewport").getBoundingClientRect();
    if(rect.bottom<=v.top||rect.top>=v.bottom||rect.right<=v.left||rect.left>=v.right)hideQuick();else positionQuick();
  },{passive:true});
  document.addEventListener("click",event=>{
    if($("#guide-tour").open||$("#guide-wizard").open)return;
    const b=event.target.closest("[data-action]");if(b){event.preventDefault();run(()=>action(b.dataset.action,b));return}
    const host=liveItem(event.target);
    if(host){
      showQuick(host);
      if(event.pointerType==="touch"||event.pointerType==="pen"||(event.detail&&matchMedia("(hover:none)").matches))return;
      const group=itemGroups.get(host.dataset.itemKey),section=st.doc.sections.find(s=>s.id===group.id);
      if(section)run(()=>editItem(section,group.index));return;
    }
    hideQuick();
    const target=event.target.closest("#pages [data-section],#pages [data-person]");
    if(target)run(()=>{if(target.dataset.person)person();else{const s=st.doc.sections.find(x=>x.id===target.dataset.section);if(s)editSection(s)}});
  });
  $("#dialog-form").addEventListener("submit",event=>{event.preventDefault();if(modalSave)run(()=>modalSave(event.target))});
  $("#dialog-form").addEventListener("input",event=>{if(event.target.closest("#rating-editor"))RatingEditor.refresh(event.target)});
  $("#dialog-form").addEventListener("change",event=>Gallery.change(event.target));
  $("#dialog").addEventListener("cancel",()=>{modalSave=null});
  $("#import-file").addEventListener("change",event=>{const f=event.target.files[0];event.target.value="";if(!f)return;run(async()=>{
    if(f.size>40*1024*1024)throw Error("Dit bestand is groter dan 40 MB.");let raw;try{raw=JSON.parse(await f.text())}catch{throw Error("Dit is geen leesbaar JSON-bestand.")}
    if(raw.format!=="folio-cv"||raw.version!==1)throw Error("Kies een .folio.json-bestand dat uit Folio is geëxporteerd.");
    const d=Folio.validate(raw.document);st.doc=d;st.tab="content";st.zoom=null;await finishEdit();if(!st.dirty)toast("Cv als nieuw document geïmporteerd.")
  })});
  document.addEventListener("dragstart",e=>{
    if(pressedQuickButton||e.target.closest(".item-toolbar")){e.preventDefault();return}
    const r=e.target.closest(".section-row,.block-tile,#pages [data-section]");if(!r)return;
    hideQuick();
    const id=r.dataset.id||r.dataset.section;st.drag=id?{id}:{preset:Number(r.dataset.index)};
    e.dataTransfer.setData("text/plain",r.textContent.trim());e.dataTransfer.effectAllowed=id?"move":"copy";
    r.classList.add("dragging");$("#pages").classList.add("drop-enabled")
  });
  function clearMarks(){document.querySelectorAll(".drop-hover,.insert-before,.insert-after").forEach(n=>n.classList.remove("drop-hover","insert-before","insert-after"))}
  function clearDrag(){st.drag=null;$("#pages").classList.remove("drop-enabled");document.querySelectorAll(".dragging").forEach(n=>n.classList.remove("dragging"));clearMarks()}
  function dropPosition(e){
    const zone=e.target.closest("#pages .paper-col,.panel-zone,#panel .section-list");if(!zone)return null;
    const area=zone.closest("[data-area]")?.dataset.area;
    const block=e.target.closest("[data-section],.section-row"),id=block?.dataset.section||block?.dataset.id;
    let before=id,marker=block,after=false;
    if(id){
      const parts=[...zone.querySelectorAll("[data-section],.section-row")].filter(n=>(n.dataset.section||n.dataset.id)===id);
      const first=parts[0],last=parts[parts.length-1];
      after=e.clientY>(first.getBoundingClientRect().top+last.getBoundingClientRect().bottom)/2;
      marker=after?last:first;
      if(after){const peers=peerBlocks(st.doc.sections.find(s=>s.id===id));before=peers[peers.findIndex(s=>s.id===id)+1]?.id}
    }
    return {zone,area,marker,after,before};
  }
  document.addEventListener("dragover",e=>{
    if(!st.drag&&!e.dataTransfer.types.includes("Files"))return;
    const pos=dropPosition(e);if(!pos)return;
    e.preventDefault();clearMarks();pos.zone.classList.add("drop-hover");pos.marker?.classList.add(pos.after?"insert-after":"insert-before");
  });
  document.addEventListener("dragleave",e=>{if(!e.relatedTarget||!e.relatedTarget.closest?.("#pages,#panel"))clearMarks()});
  document.addEventListener("dragend",clearDrag);
  document.addEventListener("drop",e=>{
    const payload=st.drag,file=e.dataTransfer.files[0];if(!payload&&!file)return;
    const pos=dropPosition(e);if(!pos)return;
    e.preventDefault();clearDrag();run(async()=>{
      if(payload?.id){if(Folio.moveBlock(st.doc,payload.id,pos.area,pos.before))await finishEdit();return}
      const s=Folio.section(presets[file?6:payload.preset]);if(Folio.twoColumns(st.doc.template)&&pos.area)s.area=pos.area;
      if(file)s.image=await imageFrom({elements:{picture:{files:[file]}}},"");editSection(s,true,pos.before);
    });
  });
  window.addEventListener("beforeunload",e=>{if(st.dirty){e.preventDefault();e.returnValue=""}});
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape"||$("#dialog").open||$("#guide-wizard").open||$("#guide-tour").open)return;
    if(st.view==="home"&&$(".guide-welcome"))dismissWelcome(true);
    else if(st.view==="editor"&&!narrowScreen.matches&&$("#workspace").classList.contains("canvas-focus")){focusCanvas();$(".focus-button").focus()}
  });
  new ResizeObserver(fit).observe($("#viewport"));
  function notifyLock(id){accountChannel?.postMessage({lock:id})}
  function lockWorkspace(){
    Guide.abort();
    repo?.lock();repo=null;account=null;st.doc=null;st.dirty=false;lastRemoval=null;modalSave=null;
    $("#shell").hidden=true;$("#print-pages").replaceChildren();$("#measure").replaceChildren();if($("#dialog").open)$("#dialog").close();
    location.reload();
  }
  async function openWorkspace(session){
    account={id:session.id,email:session.email,onDevice:session.onDevice===true};repo=session.repository;
    try{
      await home();const first=await repo.takeWelcome().catch(()=>false);const accountButton=$("#nav-account");
      accountButton.title=account.onDevice?"Mijn werkruimte":"Mijn account · "+account.email;
      accountButton.setAttribute("aria-label",account.onDevice?"Mijn werkruimte":"Mijn account");
      $("#account-gate").hidden=true;$("#shell").hidden=false;document.body.classList.remove("locked");
      Gallery.observeVisible();$("#library-view h1").tabIndex=-1;$("#library-view h1").focus();storageStatus();
      if(first)showWelcome(false);
    }catch(error){
      repo?.lock();repo=null;account=null;$("#shell").hidden=true;$("#account-gate").hidden=false;
      $("#library-view").replaceChildren();document.body.classList.add("locked");throw error;
    }
  }
  function start(){
    try{accountChannel=new BroadcastChannel("folio-private-account-events");accountChannel.onmessage=e=>{if(account&&e.data?.lock===account.id)lockWorkspace()}}catch{}
    window.addEventListener("pagehide",()=>{if(account){Guide.abort();repo?.lock();$("#shell").hidden=true;$("#print-pages").replaceChildren()}});
    window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
    SignIn.init(openWorkspace,notifyLock);
  }
  start();
})();
