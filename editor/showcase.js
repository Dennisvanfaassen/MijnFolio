"use strict";
const Showcase=(()=>{
  const $=selector=>document.querySelector(selector);
  function init(){
    const art=$(".auth-art"),stage=$("#art-stage"),deck=$("#art-deck"),shadow=$("#art-shadow");
    const dialog=$("#showcase-dialog"),scroll=$("#reader-scroll"),colors=$("#reader-colors");
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    let active=0,captionAnimation,readerAnimation;
    const cards=PaperDeck.order.map(key=>{
      const card=document.createElement("div"),paper=document.createElement("span"),light=document.createElement("span");
      card.className="specimen-card";paper.className="mini-stage";paper.inert=true;light.className="paper-light";
      card.append(paper);card.append(light);deck.append(card);
      return {key,card,paper,light,sample:null};
    });
    const swatches=Object.entries(Designs.palettes).map(([key,palette])=>{
      const b=document.createElement("button");b.type="button";b.dataset.scheme=key;
      b.title=palette.name;b.setAttribute("aria-label",palette.name);
      b.style.setProperty("--swatch",palette.accent);colors.append(b);return b;
    });
    function showScheme(scheme){
      $("#reader-scheme").textContent="Kleur · "+Designs.palettes[scheme].name;
      swatches.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.scheme===scheme)));
    }
    function renderReader(){
      const {key,sample}=cards[active],design=Designs.collection[key];
      $("#reader-title").textContent=design.name;$("#reader-description").textContent=design.description;
      showScheme(Designs.scheme(sample,key));Gallery.mount($("#reader-paper"),sample,{firstPage:true});
    }
    function mountSample(item){
      if(item.sample)return;
      item.sample=Gallery.example(item.key);Gallery.mount(item.paper,item.sample);
    }
    function selected(index,direction){
      active=index;
      const caption=$("#art-name"),name=Designs.collection[cards[active].key].name;
      if(caption.textContent!==name&&!reduce.matches){
        captionAnimation?.cancel();
        captionAnimation=caption.animate?.([{opacity:.55,transform:"translateY(3px)"},{opacity:1,transform:"none"}],{duration:200,easing:"ease-out"});
      }
      caption.textContent=name;
      $("#art-count").textContent=String(active+1).padStart(2,"0")+" / "+String(cards.length).padStart(2,"0");
      if(dialog.open){
        renderReader();scroll.scrollTop=0;scroll.scrollLeft=0;
        readerAnimation?.cancel();
        if(!reduce.matches&&direction)readerAnimation=$("#reader-paper").animate?.([
          {opacity:.78,transform:"translateX("+direction*9+"px)"},{opacity:1,transform:"none"}
        ],{duration:230,easing:"cubic-bezier(.2,.8,.2,1)"});
      }
    }
    function setZoom(actual){
      dialog.classList.toggle("actual-size",actual);
      $("#reader-zoom").setAttribute("aria-pressed",String(actual));
      scroll.scrollTop=0;scroll.scrollLeft=0;
    }
    function openReader(){
      if(dialog.open)return;
      motion.settle();setZoom(false);dialog.showModal();renderReader();
    }
    function applyColor(b){
      const {key,sample,paper}=cards[active],scheme=b.dataset.scheme;
      Designs.applyScheme(sample,key,scheme);
      for(const sheet of [paper.firstElementChild,$("#reader-paper").firstElementChild]){
        Designs.paint(sheet,Designs.palettes[scheme]);sheet.style.setProperty("--tone",Folio.tone(sample));
      }
      showScheme(scheme);
    }
    $("#art-expand").addEventListener("click",openReader);
    $("#reader-close").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
    dialog.addEventListener("close",()=>$("#art-expand").focus({preventScroll:true}));
    $("#reader-zoom").addEventListener("click",()=>setZoom(!dialog.classList.contains("actual-size")));
    colors.addEventListener("click",e=>{const b=e.target.closest("[data-scheme]");if(b)applyColor(b)});
    for(const prefix of ["art","reader"]){
      $("#"+prefix+"-prev").addEventListener("click",()=>motion.step(-1));
      $("#"+prefix+"-next").addEventListener("click",()=>motion.step(1));
    }
    function keys(e){
      if(e.altKey||e.ctrlKey||e.metaKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
      if(e.target===scroll&&dialog.classList.contains("actual-size"))return;
      e.preventDefault();const step=e.key==="ArrowLeft"?-1:1;
      if(colors.contains(e.target)){
        const i=swatches.indexOf(e.target),b=swatches[(i+step+swatches.length)%swatches.length];
        b.focus();applyColor(b);
      }else motion.step(step);
    }
    art.addEventListener("keydown",keys);dialog.addEventListener("keydown",keys);

    const motion=PaperDeck.mount({
      stage,deck,shadow,cards,mountSample,onSelect:selected,openFront:openReader,modalOpen:()=>dialog.open,
      onReduce(){captionAnimation?.cancel();readerAnimation?.cancel()}
    });
    if(globalThis.requestIdleCallback){
      const warm=()=>{
        const next=cards.find(item=>!item.sample);if(!next)return;
        mountSample(next);
        if(cards.some(item=>!item.sample))requestIdleCallback(warm);
      };
      requestIdleCallback(warm);
    }
  }
  return {init};
})();
