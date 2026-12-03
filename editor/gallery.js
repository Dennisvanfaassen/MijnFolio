"use strict";
const Gallery = (() => {
  const {esc,templates}=Folio;
  const resize=new ResizeObserver(entries=>{
    for(const entry of entries){
      const sheet=entry.target.firstElementChild;
      if(sheet && sheet.offsetWidth)sheet.style.transform="scale("+entry.contentRect.width/sheet.offsetWidth+")";
    }
  });
  let draft={},source=null;
  function colors(key){
    const p=Designs.palettes[key];
    return '<span class="scheme-dots" aria-hidden="true">'+[p.rail,p.accent,p.tint].map(c=>'<i style="background:'+c+'"></i>').join("")+'</span>';
  }
  function choices(selected,asButtons=false,legacy=false){
    const opts=Object.entries(Designs.palettes).map(([key,p])=>[key,p.name,colors(key)]);
    if(legacy)opts.unshift(["","Oorspronkelijk",'<span class="original-chip" aria-hidden="true"></span>']);
    return '<div class="scheme-options">'+opts.map(([key,label,swatches])=>asButtons?
      '<button class="scheme-button" data-action="scheme" data-key="'+key+'" aria-pressed="'+(key===(selected||""))+'">'+swatches+esc(label)+'</button>':
      '<label class="scheme-option"><input type="radio" name="new-scheme" value="'+key+'" '+(key===(selected||"")?"checked":"")+'>'+swatches+esc(label)+'</label>').join("")+'</div>';
  }
  function stage(key){
    return '<span class="mini-stage" aria-hidden="true" inert data-cover="'+esc(key)+'"></span>';
  }
  function mount(host,doc,{firstPage=false}={}){
    const sheet=firstPage?Paper.render(doc)[0]:Paper.cover(doc);
    host.replaceChildren(sheet);resize.observe(host);
    if(firstPage)document.querySelector("#measure").replaceChildren();
    else if(doc.template==="raster")Paper.decoratePoster(sheet.querySelector(".paper-col.main"));
    if(sheet.offsetWidth)sheet.style.transform="scale("+host.clientWidth/sheet.offsetWidth+")";
  }
  function observeVisible(){
    resize.disconnect();document.querySelectorAll(".mini-stage").forEach(host=>{if(host.isConnected&&host.offsetWidth)resize.observe(host)});
  }
  function example(key,scheme){
    const d=Folio.sample();
    d.person.photo=typeof galleryPortrait==="string"?galleryPortrait:"";
    Folio.selectTemplate(d,key);
    if(scheme)Designs.applyScheme(d,key,scheme);
    if(key==="portret")d.sections.find(s=>s.icon==="user"&&s.type==="text").area="side";
    if(["maison","nocturne","raster"].includes(key))d.sections.find(s=>s.icon==="book").area="main";
    return d;
  }
  function selectedScheme(key){
    return Object.hasOwn(draft,key)?draft[key]:Designs.scheme(source||{},key);
  }
  function markup(current,doc){
    draft={};source=doc||null;
    return '<div class="design-browser"><fieldset class="gallery-schemes"><legend>Kleurenschema</legend><div class="gallery-colors">'+choices(selectedScheme(current),false,!Designs.isNew(current))+'</div></fieldset>'+
      '<fieldset class="gallery-designs"><legend>Ontwerp</legend><div class="cover-grid">'+Object.entries(templates).map(([key,info])=>
        '<label class="cover-card"><input type="radio" name="new-template" value="'+key+'" '+(key===current?"checked":"")+'><span class="cover-art">'+stage(key)+'</span><span class="cover-caption"><strong>'+esc(info[0])+'</strong><span class="cover-check" aria-hidden="true">✓</span></span><small>'+esc(info[1])+'</small></label>').join("")+'</div></fieldset></div>';
  }
  function hydrate(root){
    root.querySelectorAll(".mini-stage").forEach(host=>{const key=host.dataset.cover;mount(host,example(key,selectedScheme(key)))});
    observeVisible();
  }
  function change(input){
    const root=input.closest(".design-browser");if(!root)return;
    const key=root.querySelector('[name="new-template"]:checked').value;
    if(input.name==="new-template")root.querySelector(".gallery-colors").innerHTML=choices(selectedScheme(key),false,!Designs.isNew(key));
    if(input.name==="new-scheme"){draft[key]=input.value;mount(root.querySelector('[data-cover="'+key+'"]'),example(key,input.value))}
  }
  function apply(doc,key,scheme){
    Folio.selectTemplate(doc,key);
    if(scheme)Designs.applyScheme(doc,key,scheme);
    else if(doc.schemes)delete doc.schemes[key];
  }
  return {choices,stage,mount,observeVisible,markup,hydrate,change,apply,example};
})();
