"use strict";
const RatingEditor = (() => {
  const {esc}=Folio;
  const sampleItem={label:"Vaardigheid",detail:"",level:null};
  function row(item,isLanguage,allowRemove=true){
    const level=item.level===null?"":item.level;
    return '<fieldset class="rating-fields"><div class="rating-fields-top"><label class="field">'+(isLanguage?'Taal':'Vaardigheid')+
      '<input name="rating-label" maxlength="500" value="'+esc(item.label)+'"></label>'+(allowRemove?'<button type="button" class="mini-tool" data-action="remove-rating" aria-label="Regel verwijderen">×</button>':'')+'</div>'+
      '<label class="field">'+(isLanguage?'Taalniveau (bijv. vloeiend)':'Toelichting (optioneel)')+'<input name="rating-detail" maxlength="500" value="'+esc(item.detail)+'"></label>'+
      '<div class="rating-level"><label for="level-'+item.key+'">Eigen inschatting</label><div class="rating-controls"><input type="range" min="0" max="100" step="1" value="'+(level===""?50:level)+'" aria-label="Niveau instellen">'+
      '<input type="number" id="level-'+item.key+'" name="rating-level" min="0" max="100" step="1" placeholder="–" value="'+level+'"><span>%</span></div></div></fieldset>';
  }
  function addRow(item,isLanguage){return row({...item,key:Folio.uid()},isLanguage)}
  function single(item,s,template){
    return '<div id="rating-editor" data-mode="'+Folio.mode(s,template)+'">'+row({...item,key:Folio.uid()},s.icon==="globe",false)+'</div>';
  }
  function form(s,template){
    const isLanguage=s.icon==="globe",mode=Folio.mode(s,template),items=Folio.ratings(s);
    return '<div id="rating-editor" data-mode="'+mode+'" data-language="'+isLanguage+'"><label class="field">Weergave<select name="rating-mode">'+
      Object.entries(Folio.modes).map(([v,label])=>'<option value="'+v+'" '+(v===mode?'selected':'')+'>'+label+'</option>').join("")+'</select></label>'+
      '<label class="check percentage-option"><input type="checkbox" name="show-percent" '+(s.showPercent!==false?'checked':'')+'>Percentage tonen</label>'+
      '<div class="rating-preview" aria-label="Voorbeeld van deze weergave"><small>Voorbeeld</small><div class="rating-preview-body"></div></div>'+
      '<label class="field">Ondertitel (optioneel)<input name="rating-note" maxlength="200" value="'+esc(s.note||"")+'"></label><div id="rating-rows">'+
      (items.length?items:[{...sampleItem,label:""}]).map(i=>addRow(i,isLanguage)).join("")+'</div><button type="button" class="text-btn" data-action="add-rating">+ '+(isLanguage?'Taal':'Vaardigheid')+' toevoegen</button></div>';
  }
  function readRow(el){
    const number=el.querySelector('[name="rating-level"]');
    if(!number.validity.valid)throw Error("Kies een heel niveau van 0 tot en met 100, of laat het veld leeg.");
    return {label:el.querySelector('[name="rating-label"]').value.trim(),detail:el.querySelector('[name="rating-detail"]').value.trim(),level:number.value===""?null:Number(number.value)};
  }
  function read(container){
    const items=[...container.querySelectorAll(".rating-fields")].map(readRow).filter(r=>r.label||r.level!==null||r.detail);
    if(items.some(r=>!r.label))throw Error("Geef elke ingevulde regel een naam.");
    if(items.length>500)throw Error("Gebruik maximaal 500 regels in één blok.");
    return {ratings:items,text:items.map(r=>r.label).join("\n"),mode:container.querySelector('[name="rating-mode"]').value,
      showPercent:container.querySelector('[name="show-percent"]').checked,note:container.querySelector('[name="rating-note"]').value.trim()};
  }
  function refresh(target){
    const editor=document.querySelector("#rating-editor");if(!editor)return;
    const mode=editor.querySelector('[name="rating-mode"]')?.value||editor.dataset.mode;editor.dataset.mode=mode;
    const row=target?.closest(".rating-fields");
    if(target&&row){
      const number=row.querySelector('[name="rating-level"]'),slider=row.querySelector('[type="range"]');
      if(target===slider)number.value=slider.value;
      if(target===number&&number.value!==""&&number.validity.valid)slider.value=number.value;
    }
    const preview=editor.querySelector(".rating-preview-body");if(!preview)return;
    const first=row||editor.querySelector(".rating-fields"),sample={...sampleItem};
    if(first){try{Object.assign(sample,readRow(first))}catch{return}}
    if(!sample.label)sample.label=editor.dataset.language==="true"?"Taal":"Vaardigheid";
    preview.replaceChildren(Paper.ratingPreview(sample,mode,editor.querySelector('[name="show-percent"]').checked));
  }
  return {form,single,read,readRow,refresh,addRow};
})();
