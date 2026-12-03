import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
const dir=existsSync(new URL('./editor/model.js',import.meta.url))?'./editor/':'../cv-studio/';
export const editorAsset=name=>new URL(dir+name,import.meta.url);
const read=name=>readFileSync(editorAsset(name),'utf8');
const model=runInNewContext(read('designs.js')+'\n'+read('model.js')+'\nFolio.validate',{crypto:webcrypto});
const idOK=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(v);
export function cleanDoc(d){
  if(!idOK(d?.id)||!Number.isSafeInteger(d.rev)||d.rev<0)throw Error('Ongeldige documentversie.');
  const out=model(d),ids=d.sections.map(s=>s.id);
  if(ids.some(id=>!idOK(id))||new Set(ids).size!==ids.length)throw Error('Ongeldige secties.');
  out.sections.forEach((s,i)=>s.id=ids[i]);out.id=d.id;out.rev=d.rev;
  if(Number.isInteger(d.guideStep)&&d.guideStep>=0&&d.guideStep<6)out.guideStep=d.guideStep;return out;
}
const bridge=readFileSync(new URL('./studio-bridge.js',import.meta.url),'utf8');
function change(src,old,next){if(!src.includes(old))throw Error('Editorintegratie controleren: '+old);return src.replaceAll(old,next)}
export function buildStudio(){
  const art=readFileSync(fileURLToPath(new URL(dir+'landschap.webp',import.meta.url))).toString('base64');
  return read('index.html').replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g,(_m,f)=>'<style>'+read(f).replace('url("landschap.webp")','url(data:image/webp;base64,'+art+')')+'</style>')
    .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_m,f)=>{
      if(f==='accounts.js'||f==='paperdeck.js'||f==='showcase.js')return '';
      let js=f==='signin.js'?bridge:read(f);
      if(f==='app.js'){js=change(js,'Lokaal opgeslagen','Opgeslagen in je account');js=change(js,' op dit apparaat',' in je werkruimte');js=change(js,'notifyLock(account.id);lockWorkspace()','await SignIn.logout();notifyLock(account.id);lockWorkspace()')}
      return '<script>'+js+'</script>';
    }).replace(/<main id="account-gate"[\s\S]*?<\/main>/,'<main id="account-gate"><p role="status" id="bridge-status">Je cv-studio wordt geopend…</p></main>');
}
