"use strict";
const PageLayouts = (() => {
  function initials(name){
    const words=(name||"CV").trim().split(/\s+/);
    return (words.length>1?words[0][0]+words.at(-1)[0]:words[0].slice(0,2)).toUpperCase();
  }
  function portrait(p,el){
    const box=el("div","design-photo");
    if(p.photo){
      const img=el("img","design-photo-img");img.src=p.photo;img.alt="Profielfoto";box.append(img);
    }else{
      box.classList.add("monogram-photo");box.append(el("span","photo-letters",initials(p.name)));
    }
    box.dataset.person="true";return box;
  }
  function identity(d,el){
    const p=d.person,part=el("header","design-id");part.dataset.person="true";
    const name=el("h2","design-name"),words=(p.name||"Je naam").trim().split(/\s+/);
    if(d.template==="signaal"&&words.length>1){
      name.append(el("span","given-name",words.shift()+" "),el("strong","family-name",words.join(" ")));
    }else name.textContent=p.name||"Je naam";
    part.append(name);if(p.role)part.append(el("p","design-role",p.role));
    if(!d.sections.some(s=>s.type==="contact")){
      const contacts=[p.address,p.location,p.phone,p.email,p.website].filter(Boolean);
      if(contacts.length){const line=el("div","design-contacts");for(const value of contacts)line.append(el("span","",value));part.append(line)}
    }
    return part;
  }
  function header(d,el,lead){
    const band=el("div","design-header"),id=identity(d,el),pic=portrait(d.person,el);
    if(d.template==="signaal"){band.append(el("span","vertical-cv","CV"),pic,id)}
    else{band.append(id,el("span","seal",initials(d.person.name)))}
    if(d.template==="meridiaan"||lead){
      const intro=el("div","design-intro");
      if(d.template==="meridiaan")intro.append(pic);
      if(lead){
        const zone=el("div","paper-col lead-area");zone.dataset.area="main";
        const title=el("h3","cv-heading",lead.title);title.dataset.section=lead.id;
        const text=el("p","cv-text",lead.text);text.dataset.section=lead.id;zone.append(title,text);intro.append(zone);
      }
      band.append(intro);
    }
    return band;
  }
  function build(d,index,el,lead){
    const info=Designs.collection[d.template],sheet=el("article","sheet collection-sheet "+d.template);
    Designs.paint(sheet,Designs.palettes[Designs.scheme(d)]);
    sheet.style.setProperty("--tone",Folio.tone(d));sheet.dataset.page=String(index+1);
    const content=el("div","paper-content"),main=el("div","paper-col main"),side=el("div","paper-col side");
    main.dataset.area="main";side.dataset.area="side";content.append(main,side);
    if(index===0){
      switch(info.layout){
        case "band":case "timeline":sheet.append(header(d,el,lead));break;
        case "split":main.append(identity(d,el));side.append(portrait(d.person,el));break;
        case "name-first":side.append(identity(d,el),portrait(d.person,el));break;
        default:side.append(portrait(d.person,el),identity(d,el));break;
      }
    }else sheet.append(el("div","design-running",d.person.name||d.title));
    sheet.append(content);
    const foot=el("footer","paper-footer");foot.append(el("span","",d.person.name),el("span","page-no",String(index+1)));sheet.append(foot);
    return {sheet,main,side};
  }
  return {build};
})();
