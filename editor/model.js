// The document format is independent of the interface and the storage adapter.
"use strict";
const Folio = (() => {
  const templates = {
    ...Object.fromEntries(Object.entries(Designs.collection).map(([key,d])=>[key,[d.name,d.description]])),
    profielblauw: ["Profielblauw", "Ronde foto, blauwe kop en een linkerzijbalk"],
    redactie: ["Redactie", "Eén kolom met een klassieke kop"],
    kolom: ["Kolom", "Een hoofdkolom en een zijbalk"],
    atelier: ["Atelier", "Een uitgesproken kop voor projecten"]
  };
  const colors = {"Profielblauw":"#123c58","Bosgroen":"#245549","Inktblauw":"#293e59","Aubergine":"#583c58","Terracotta":"#8a4c34","Grafiet":"#353b38"};
  const modes = {bars:"Balkjes",dots:"Stippen",plain:"Alleen tekst",chips:"Labels"};
  const twoColumns = template => Designs.isNew(template) || template==="profielblauw" || template==="kolom";
  const tone = d => Designs.palettes[Designs.scheme(d)]?.strong || (d.template==="profielblauw" ? d.profileColor||colors.Profielblauw : d.color);
  const kinds = {
    text:["Tekst","text"], entries:["Ervaringen","briefcase"], tags:["Vaardigheden","grid"], image:["Afbeelding","image"], contact:["Contact","user"]
  };
  const presets = [
    ["Profiel","text","user","main"],["Werkervaring","entries","briefcase","main"],
    ["Opleiding","entries","book","main"],["Vaardigheden","tags","grid","side"],
    ["Projecten","entries","folder","main"],["Talen","tags","globe","side"],
    ["Afbeelding","image","image","main"],["Vrije tekst","text","text","main"],
    ["Contact","contact","user","side"],["Opleidingen en certificaten","entries","book","side"],
    ["Eerdere werkervaring","entries","briefcase","main"],["Interesses","text","text","side"]
  ];
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+"-"+Math.random().toString(36).slice(2);
  const copy = value => JSON.parse(JSON.stringify(value));
  const esc = value => String(value ?? "").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const entry = () => ({title:"",organization:"",period:"",body:""});
  const section = ([title,type,icon,area]) => ({id:uid(),title,type,icon,area,text:"",entries:[],image:"",caption:""});
  const blank = (title="Mijn cv") => ({schema:1,id:uid(),rev:0,title,template:"redactie",color:colors.Bosgroen,
    person:{name:"",role:"",email:"",phone:"",location:"",website:"",photo:""},sections:[],updated:Date.now()});
  function ratings(s){
    if(Array.isArray(s.ratings))return s.ratings;
    return s.text.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean).map(label=>({label,level:null,detail:""}));
  }
  function mode(s,template){
    if(Object.hasOwn(modes,s.mode))return s.mode;
    if(Designs.isNew(template))return Designs.collection[template].skill;
    if(template==="profielblauw")return s.icon==="globe"?"dots":"bars";
    return "chips";
  }
  function selectTemplate(d,template){
    if(!Object.hasOwn(templates,template))throw Error("Onbekend ontwerp.");
    if(template==="profielblauw"&&!d.profileConfigured){
      if(!d.sections.some(s=>s.type==="contact"))d.sections.unshift(section(presets[8]));
      for(const s of d.sections)if(s.icon==="book")s.area="side";
      d.profileConfigured=true;
    }
    d.template=template;return d;
  }
  function starter(title,template){
    const d=blank(title);if(template==="profielblauw"){
      d.sections=[0,1,10,3,9,5,11].map(i=>section(presets[i]));
      d.sections.find(s=>s.icon==="grid").note="Eigen inschatting";
    }else if(Designs.isNew(template)){
      d.sections=[0,1,2,8,3,5].map(i=>section(presets[i]));
      if(["signaal","meridiaan","portret"].includes(template))d.sections.find(s=>s.icon==="book").area="side";
      if(template==="portret")d.sections.find(s=>s.type==="text").area="side";
    }
    return selectTemplate(d,template);
  }
  function moveBlock(d,id,area,beforeId){
    const from=d.sections.findIndex(s=>s.id===id);
    if(from<0||id===beforeId)return false;
    const [s]=d.sections.splice(from,1);
    if(twoColumns(d.template)&&["side","main"].includes(area))s.area=area;
    const target=d.sections.findIndex(x=>x.id===beforeId);
    d.sections.splice(target<0?d.sections.length:target,0,s);return true;
  }
  function sample(){
    const d=blank("Voorbeeld-cv · Noor Vermeer");
    d.person={...d.person,name:"Noor Vermeer",role:"UX- & productdesigner",email:"noor@example.com",location:"Utrecht",website:"noor.example.com"};
    d.sections=presets.slice(0,4).map(section);
    d.sections[0].text="Ik ontwerp digitale producten die mensen helpen om ingewikkelde taken eenvoudig uit te voeren. Ik combineer gebruikersonderzoek met visueel ontwerp en werk het liefst dicht op de mensen die een product dagelijks gebruiken.";
    d.sections[1].entries=[
      {title:"Productdesigner",organization:"Studio Meridiaan",period:"2022 – heden",body:"Ontwerp van digitale diensten voor onderwijs en cultuur. Ik begeleid gebruikerstests en vertaal bevindingen naar prototypes die samen met ontwikkelaars worden getest."},
      {title:"UX-designer",organization:"Bureau Noordlijn",period:"2019 – 2022",body:"Verbeterde de navigatie en aanmeldprocessen van klantportalen. Werkte met een multidisciplinair team aan een gedeeld designsysteem."}
    ];
    d.sections[2].entries=[{title:"Communication & Multimedia Design",organization:"Hogeschool Utrecht",period:"2015 – 2019",body:"Specialisatie interactieontwerp en gebruikersonderzoek."}];
    const skills=d.sections[3];skills.note="Eigen inschatting";skills.ratings=[
      ["Gebruikersonderzoek",90],["Interactieontwerp",85],["Figma",95],["Prototyping",80],["Designsystemen",75]
    ].map(([label,level])=>({label,level,detail:""}));skills.text=skills.ratings.map(r=>r.label).join("\n");
    const education=d.sections[2];education.title="Opleidingen en certificaten";education.entries.push({title:"Toegankelijk ontwerpen",organization:"Studio Meridiaan",period:"2023",body:""});
    const earlier=section(presets[10]);earlier.entries=[{title:"Junior ontwerper",organization:"Atelier Linde",period:"2018 – 2019",body:"Ontwierp prototypes en werkte klantfeedback uit tot nieuwe schermontwerpen."}];
    const languages=section(presets[5]);languages.ratings=[{label:"Nederlands",detail:"Moedertaal",level:100},{label:"Engels",detail:"Vloeiend",level:90},{label:"Duits",detail:"Conversatieniveau",level:60}];languages.text=languages.ratings.map(r=>r.label).join("\n");
    const interests=section(presets[11]);interests.text="Architectuur, fotografie en wandelen.";
    d.sections=[d.sections[0],d.sections[1],earlier,skills,education,languages,interests];return selectTemplate(d,"profielblauw");
  }
  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
  function validate(input){
    if(!input || input.schema!==1 || !input.person || !Array.isArray(input.sections) || input.sections.length>150 || !own(templates,input.template))throw Error("Dit bestand heeft geen ondersteund Folio-formaat.");
    const str=(v,max=40000)=>{if(typeof v!=="string"||v.length>max)throw Error("Een tekstveld ontbreekt of is te lang.");return v};
    const img=v=>{if(v==="" || (typeof v==="string" && v.length<=4500000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)))return v;throw Error("Het bestand bevat een ongeldige afbeelding.")};
    const d=blank(str(input.title,200));d.template=input.template;
    if(input.schemes && typeof input.schemes==="object"){
      d.schemes={};
      for(const [key,value] of Object.entries(input.schemes))if(own(templates,key)&&own(Designs.palettes,value))d.schemes[key]=value;
    }
    d.profileConfigured=input.profileConfigured===true||d.template==="profielblauw";
    d.profileColor=Object.values(colors).includes(input.profileColor)?input.profileColor:colors.Profielblauw;
    if(input.person.address!==undefined)d.person.address=str(input.person.address,500);
    d.color=Object.values(colors).includes(input.color)?input.color:colors.Bosgroen;
    for(const key of Object.keys(d.person))d.person[key]=key==="photo"?img(input.person[key]):str(input.person[key],500);
    d.sections=input.sections.map(s=>{
      if(!s || !own(kinds,s.type) || !Array.isArray(s.entries) || s.entries.length>150)throw Error("Een sectie heeft een onbekende indeling.");
      const icon=presets.some(p=>p[2]===s.icon)?s.icon:kinds[s.type][1];
      const result=section([str(s.title,200),s.type,icon,s.area==="side"?"side":"main"]);
      result.text=str(s.text);result.caption=str(s.caption,2000);result.image=img(s.image);
      if(s.type==="tags"){
        if(s.mode!==undefined){if(!own(modes,s.mode))throw Error("Onbekende niveauweergave.");result.mode=s.mode}
        if(s.showPercent!==undefined)result.showPercent=s.showPercent===true;
        if(s.note!==undefined)result.note=str(s.note,200);
        if(s.ratings!==undefined){
          if(!Array.isArray(s.ratings)||s.ratings.length>500)throw Error("Ongeldige lijst met niveaus.");
          result.ratings=s.ratings.map(r=>{
            if(!r||(r.level!==null&&(!Number.isInteger(r.level)||r.level<0||r.level>100)))throw Error("Een niveau valt buiten 0–100.");
            return {label:str(r.label,500),detail:str(r.detail,500),level:r.level};
          });
        }
      }
      result.entries=s.entries.map(e=>({title:str(e.title,500),organization:str(e.organization,500),period:str(e.period,200),body:str(e.body)}));
      return result;
    });
    return d;
  }
  function sessionRepository(){
    const records=new Map();
    return {
      all:async()=>Array.from(records.values(),copy),
      get:async id=>records.has(id)?copy(records.get(id)):undefined,
      save:async d=>{const saved={...copy(d),rev:d.rev+1,updated:Date.now()};records.set(d.id,saved);return copy(saved)},
      remove:async d=>{records.delete(d.id)}
    };
  }
  return {templates,colors,kinds,presets,modes,ratings,mode,tone,twoColumns,selectTemplate,starter,moveBlock,uid,copy,esc,entry,section,blank,sample,validate,sessionRepository};
})();
