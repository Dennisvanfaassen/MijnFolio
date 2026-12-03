"use strict";
const Paper = (() => {
  const element = (tag, cls, text) => {const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e};
  function makePage(d,index,lead){
    if(Designs.isNew(d.template))return PageLayouts.build(d,index,element,lead);
    const sheet=element("article","sheet "+d.template);sheet.style.setProperty("--tone",Folio.tone(d));
    const palette=Designs.palettes[Designs.scheme(d)];
    if(palette){Designs.paint(sheet,palette);sheet.classList.add("with-scheme")}
    const reference=d.template==="profielblauw";
    if(reference&&Folio.tone(d)!==Folio.colors.Profielblauw)sheet.dataset.customTone="true";
    const p=d.person;
    if(index===0){
      const header=element("header","paper-header"),identity=element("div","identity");
      const name=element("h2","cv-name",p.name||"Je naam");if(!p.name)name.classList.add("placeholder");
      identity.append(name);
      if(p.role)identity.append(element("p","cv-role",p.role));
      const contacts=[p.address,p.location,p.email,p.phone,p.website].filter(Boolean);
      if(!reference&&!d.sections.some(s=>s.type==="contact")&&contacts.length){const line=element("div","contact-line");for(const value of contacts)line.append(element("span","",value));identity.append(line)}
      header.append(identity);
      let photo;
      if(p.photo){photo=element("img","photo");photo.alt="Profielfoto";photo.src=p.photo}
      if(reference){
        const tile=element("div","portrait-cell");
        const initials=(p.name||"CV").trim().split(/\s+/).filter(Boolean).map(x=>x[0]);
        tile.append(photo||element("span","portrait-initials",initials.length>1?initials[0]+initials[initials.length-1]:initials[0]||"CV"));header.append(tile);
      }else if(photo)header.append(photo);
      header.dataset.person="true";sheet.append(header);
    }else sheet.append(element("div","continuation",[p.name,p.role].filter(Boolean).join(" · ")));
    const content=element("div","paper-content"),main=element("div","paper-col"),side=element("div","paper-col side");
    main.dataset.area="main";side.dataset.area="side";content.append(main);if(Folio.twoColumns(d.template))content.append(side);
    const foot=element("footer","paper-footer");foot.append(element("span","",p.name),element("span","page-no",String(index+1)));sheet.append(content,foot);
    return {sheet,main,side};
  }
  function blocks(sections,d){
    const items=[];
    for(const s of sections){
      const title={type:"heading",value:s.title,sid:s.id,icon:s.icon};items.push(title);
      if(s.type==="entries"){
        let group="";
        for(const [index,e] of s.entries.entries()){
          const meta=[e.organization,e.period].filter(Boolean).join("  ·  ");
          const shared=e.organization&&(group===e.organization||s.entries[index+1]?.organization===e.organization);
          if(d.template==="profielblauw"&&shared&&group!==e.organization)items.push({type:"group",value:e.organization,sid:s.id});
          group=shared?e.organization:"";
          if(e.title||meta)items.push({type:"entry",value:e.title,meta,ref:d.template==="profielblauw"||Designs.isNew(d.template),organization:d.template==="profielblauw"&&shared?"":e.organization,period:e.period,sid:s.id,index});
          if(e.body)items.push({type:"text",value:e.body,sid:s.id,index});
        }
      }else if(s.type==="tags"){
        const values=Folio.ratings(s),mode=Folio.mode(s,d.template);
        if(s.note)items.push({type:"note",value:s.note,sid:s.id});
        if(mode==="chips"){if(values.length)items.push({type:"tags",value:values.map((row,index)=>({label:row.label,index})),sid:s.id})}
        else for(const [index,row] of values.entries())items.push({type:"rating",mode,value:row.label,detail:row.detail,level:row.level,percent:s.showPercent!==false,sid:s.id,index});
      }else if(s.type==="contact"){
        const p=d.person;for(const value of [p.address,p.location,p.phone,p.email,p.website].filter(Boolean))items.push({type:"contact",value,sid:s.id});
      }else if(s.type==="image"){
        if(s.image)items.push({type:"image",value:s.image,caption:s.caption,sid:s.id});
        if(s.caption)items.push({type:"text",value:s.caption,sid:s.id});
      }else if(s.text)items.push({type:"text",value:s.text,sid:s.id});
    }
    return items;
  }
  function block(b){
    let node;
    if(b.type==="heading"){node=element("h3","cv-heading");node.append(element("span","heading-label",b.value));node.dataset.icon=b.icon}
    else if(b.type==="entry"){
      node=element("div","entry-block");
      if(b.ref){
        const line=element("div","role-line");line.append(element("div","cv-entry",b.value));if(b.period)line.append(element("span","entry-date",b.period));node.append(line);
        if(b.organization)node.append(element("div","entry-org",b.organization));
      }else{if(b.value)node.append(element("div","cv-entry",b.value));if(b.meta)node.append(element("div","cv-entry-meta",b.meta))}
    }
    else if(b.type==="rating"){
      node=element("div","rating-item "+b.mode);
      const head=element("div","rating-head");head.append(element("span","rating-name",b.value));
      const rated=b.level!==null&&b.mode!=="plain";
      if(rated&&b.percent)head.append(element("span","rating-percent",b.level+"%"));node.append(head);
      const sub=element("div","rating-sub");if(b.detail)sub.append(element("span","rating-detail",b.detail));
      if(rated){
        const indicator=element("span",b.mode==="dots"?"rating-dots":"rating-track");
        indicator.setAttribute("role","img");indicator.setAttribute("aria-label","Niveau "+b.level+" van 100");
        if(b.mode==="dots"){for(let n=0;n<5;n++)indicator.append(element("i",n<Math.round(b.level/20)?"filled":""))}
        else {const fill=element("i","rating-fill");fill.style.width=b.level+"%";indicator.append(fill)}
        sub.append(indicator);
      }
      if(sub.childNodes.length)node.append(sub);
    }
    else if(["note","group","contact"].includes(b.type))node=element("div","cv-"+b.type,b.value);
    else if(b.type==="tags"){
      node=element("div","cv-tags");
      for(const row of b.value){
        const chip=element("span","",row.label);
        if(Number.isInteger(row.index))chip.dataset.itemIndex=String(row.index);
        node.append(chip);
      }
    }
    else if(b.type==="image"){node=element("img","paper-img");node.src=b.value;node.alt=b.caption||"Projectafbeelding";node.style.height="45mm"}
    else node=element("p","cv-text",b.value);
    if(Number.isInteger(b.index))node.dataset.itemIndex=String(b.index);
    node.dataset.section=b.sid;return node;
  }
  function fits(col,node){return node.getBoundingClientRect().bottom<=col.getBoundingClientRect().bottom-parseFloat(getComputedStyle(col).paddingBottom)+.35}
  function fillColumn(col,queue){
    while(queue.length){
      let item=queue[0],node=block(item);col.append(node);
      if(fits(col,node)){
        // Keep a heading or role with at least the first line of its content.
        const next=queue[1];
        if(["heading","entry","group"].includes(item.type) && next && next.sid===item.sid && col.firstChild!==node){
          const probe=block(next.type==="text"?{...next,value:next.value.slice(0,52)}:next.type==="tags"?{...next,value:next.value.slice(0,1)}:next);
          col.append(probe);const ok=fits(col,probe);probe.remove();if(!ok){node.remove();break}
        }
        queue.shift();continue;
      }
      node.remove();
      if(item.type==="text"||item.type==="tags"){
        let low=0,high=item.value.length;
        while(low<high){
          const mid=Math.ceil((low+high)/2);const test=block({...item,value:item.value.slice(0,mid)});col.append(test);
          if(fits(col,test))low=mid;else high=mid-1;test.remove();
        }
        if(low>0){
          if(item.type==="text" && low<item.value.length){
            const candidate=item.value.slice(0,low),word=candidate.search(/\s+\S*$/);
            if(word>Math.max(0,low-80))low=word+1;
            if(low>0 && /[\uD800-\uDBFF]/.test(item.value[low-1]))low--;
          }
          if(low>0){col.append(block({...item,value:item.value.slice(0,low)}));queue[0]={...item,value:item.value.slice(low)};if(!queue[0].value.length)queue.shift()}
        }
      }
      break;
    }
  }
  function queues(d){
    const isTwo=Folio.twoColumns(d.template),mainSections=d.sections.filter(s=>!isTwo||s.area!=="side"),first=mainSections[0];
    const lead=["signaal","meridiaan"].includes(d.template)&&first?.icon==="user"&&first.type==="text"&&first.text.length<=480&&first.text.trim()?mainSections.shift():null;
    return {lead,main:blocks(mainSections,d),side:blocks(isTwo?d.sections.filter(s=>s.area==="side"):[],d)};
  }
  function decoratePoster(col){
    const children=Array.from(col.children);
    for(let i=0;i<children.length;i++){
      const heading=children[i];if(heading.className!=="cv-heading")continue;
      let end=i;while(end+1<children.length&&children[end+1].dataset.section===heading.dataset.section)end++;
      const height=children[end].getBoundingClientRect().bottom-heading.getBoundingClientRect().top;
      const label=heading.firstChild;
      if(height>=label.getBoundingClientRect().width+12)heading.classList.add("vertical-title");
    }
  }
  function flowOversized(queue){
    const first=queue.shift();
    if(first.type==="tags"){
      const [row,...rest]=first.value;
      if(rest.length)queue.unshift({...first,value:rest});
      queue.unshift({type:"text",sid:first.sid,index:row.index,value:row.label});
    }else queue.unshift({...first,type:"text",value:String(first.value)+" "+(first.meta||"")});
  }
  function render(d){
    const {lead,main,side}=queues(d);
    const measure=document.querySelector("#measure");measure.replaceChildren();
    const result=[];
    do{
      const page=makePage(d,result.length,lead);measure.append(page.sheet);
      const first=main[0],other=side[0];fillColumn(page.main,main);if(side.length)fillColumn(page.side,side);
      // An exceptionally long indivisible heading can be treated as flowing text.
      if(result.length && first && first===main[0] && !page.main.childNodes.length)flowOversized(main);
      if(result.length && other && other===side[0] && !page.side.childNodes.length)flowOversized(side);
      if(d.template==="raster")decoratePoster(page.main);
      result.push(page.sheet);
    }while(main.length||side.length);
    result.forEach((s,i)=>s.querySelector(".page-no").textContent=(i+1)+" / "+result.length);
    return result;
  }
  // Gallery cards use the document components and crop only the thumbnail.
  function cover(d){
    const {lead,main,side}=queues(d),page=makePage(d,0,lead);
    for(const b of main)page.main.append(block(b));for(const b of side)page.side.append(block(b));
    return page.sheet;
  }
  function ratingPreview(row,mode,percent){
    return block(mode==="chips"?{type:"tags",value:[row],sid:"preview"}:
      {type:"rating",mode,percent,value:row.label,detail:row.detail,level:row.level,sid:"preview"});
  }
  return {render,cover,decoratePoster,ratingPreview};
})();
