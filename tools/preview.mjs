import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {page,covers,assetURL} from '../pages.mjs';
import {editorAsset} from '../studio.mjs';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const read=n=>readFileSync(resolve(root,n),'utf8');
const data=n=>'data:'+(n.endsWith('.mp4')?'video/mp4':n.endsWith('.svg')?'image/svg+xml':'image/webp')+';base64,'+readFileSync(resolve(root,n)).toString('base64');
const media=Object.fromEntries(covers.map(([key])=>[key,data('media/'+key+'.webp')]));
const clips=Object.fromEntries(['ontwerp-detail','regel-detail'].map(key=>[key,{src:data('media/'+key+'.mp4'),poster:data('media/'+key+'.webp')}]));
let html=page({site:'',app:'',demo:true,open:true});
const css=read('site.css').replace('/media/landschap.webp',data('media/landschap.webp'));
html=html.replace('<link rel="stylesheet" href="'+assetURL['site.css']+'">',()=>'<style>'+css+'</style>')
  .replace('<link rel="stylesheet" href="'+assetURL['paperdeck.css']+'">',()=>'<style>'+readFileSync(editorAsset('paperdeck.css'),'utf8')+'</style>')
  .replace('<script defer src="'+assetURL['paperdeck.js']+'"></script>',()=>'<script>'+readFileSync(editorAsset('paperdeck.js'),'utf8')+'</script>')
  .replace('href="/mark.svg"',()=>'href="'+data('mark.svg')+'"')
  .replaceAll(/(src|poster)="\/media\/([\w.-]+)"/g,(_m,attr,name)=>attr+'="'+(media[name.split('.')[0]]||data('media/'+name))+'"')
  .replace('<script defer src="'+assetURL['site.js']+'"></script>',()=>'<dialog id="preview-note"><div class="form-panel"><h2>De volledige website openen</h2><p>Dit bestand toont de marketingwebsite en de productfilm. Pak het websitepakket uit en open Start-MijnFolio.cmd om de contactpagina, de testbestelling en het inloggen te gebruiken.</p><button class="btn dark below-form">Terug naar de website</button></div></dialog><script>window.folioMedia='+JSON.stringify(media)+'</script><script>'+read('site.js')+'</script>');
html=html.replace('window.folioMedia=',()=>'window.folioClips='+JSON.stringify(clips)+';window.folioMedia=');
const target=resolve(process.argv[2]||'MijnFolio.html');mkdirSync(dirname(target),{recursive:true});writeFileSync(target,html);
