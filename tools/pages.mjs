import {cpSync,copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {covers,productWall,productShowcase,designViewer,logo,icon} from '../pages.mjs';
import {editorAsset} from '../studio.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(process.argv[2]||join(root,'pages-dist'));
mkdirSync(join(out,'studio'),{recursive:true});
const write=(name,body)=>writeFileSync(join(out,name),body);
const readEditor=n=>readFileSync(editorAsset(n),'utf8');
const relativeAssets=html=>html.replaceAll('="/media/','="./media/');
const studioLink='<a class="btn dark" href="./studio/">Open de teststudio</a>';
const source='https://github.com/Dennisvanfaassen/MijnFolio';
write('index.html',`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#faf9f7"><meta name="description" content="Probeer de cv-editor van MijnFolio. Een interactieve projectdemo met zes cv-ontwerpen, productvideo’s en PDF-export."><title>MijnFolio · Interactieve projectdemo</title><link rel="icon" href="./mark.svg"><link rel="stylesheet" href="./paperdeck.css"><link rel="stylesheet" href="./site.css"></head><body data-page="project-demo"><a class="skip" href="#main">Naar inhoud</a>
<header class="topbar"><div class="topinner">${logo('./')}<nav id="mainnav" aria-label="Hoofdnavigatie"><a href="#studio">De studio</a><a href="#ontwerpen">Ontwerpen</a><a href="#demoprijzen">Prijzenvoorbeeld</a><a href="#over">Over de demo</a></nav><div class="topactions"><a class="btn dark nav-buy" href="./studio/">Open de teststudio</a><button type="button" class="round mobile-menu" aria-label="Menu openen" aria-controls="mainnav" aria-expanded="false">${icon('menu')}</button></div></div></header>
<main id="main"><section class="hero container"><div class="hero-copy"><a class="intro-link" href="#over"><i></i>Interactieve projectdemo</a><h1>Een cv dat<br><em>bij jou past.</em></h1><p>Kies een ontwerp, sleep je ervaring op zijn plek en bekijk het resultaat op A4. Probeer het zelf met een fictief cv in de editor.</p><div class="hero-actions">${studioLink}<a class="watch-link" href="#studio">${icon('layers')} Bekijk de studio</a></div><small>Je werk blijft in deze browser.</small></div>${relativeAssets(productWall())}</section>
${relativeAssets(productShowcase())}
<section class="pricing container" id="demoprijzen"><div class="price-lead reveal"><p class="eyebrow">Prijzenvoorbeeld</p><h2>Het geplande<br><em>introductieaanbod.</em></h2><p>Zo ziet de tariefkeuze voor de toekomstige website eruit. De GitHub-demo is vrij te proberen.</p></div><div class="price-pair"><article class="price-card lifetime reveal"><span class="offer-tag">Geplande introductie</span><h3>Lifetime</h3><div class="amount">€10 <small>eenmalig</small></div><ul class="check-list"><li>${icon('check')} Cv-ontwerpen en kleurenschema’s</li><li>${icon('check')} Meerdere cv’s en PDF-export</li></ul></article><article class="price-card monthly reveal"><span class="future">Na de introductie</span><h3>Per maand</h3><div class="amount">€14,99 <small>/ maand</small></div><p>Het geplande maandabonnement voor nieuwe gebruikers.</p></article></div></section>
<section class="faq container" id="over"><h2>Over deze <em>demo.</em></h2><div><details open><summary>Waar blijven mijn cv’s?<span aria-hidden="true">+</span></summary><p>De teststudio bewaart documenten in de opslag van deze browser. Je kunt een PDF of een bewerkbare kopie downloaden. Gebruik voorbeeldgegevens op een gedeeld apparaat.</p></details><details><summary>Hoe probeer ik de editor?<span aria-hidden="true">+</span></summary><p>Open de teststudio, verken het voorbeeld-cv of kies de begeleide route voor je eerste cv.</p></details><p class="faq-contact"><a href="${source}">Bekijk de broncode op GitHub</a></p></div></section>
${designViewer()}</main><footer class="footer"><div>${logo('./')}<p>De studio voor jouw cv.</p></div><nav><a href="./studio/">Teststudio</a><a href="${source}">Broncode</a></nav></footer>
<script id="data" type="application/json">${JSON.stringify({covers,app:'.',site:'.'})}</script><script defer src="./paperdeck.js"></script><script defer src="./site.js"></script></body></html>`);
cpSync(join(root,'public/media'),join(out,'media'),{recursive:true});
for(const name of ['mark.svg','site.js'])copyFileSync(join(root,'public',name),join(out,name));
for(const name of ['paperdeck.css','paperdeck.js'])copyFileSync(editorAsset(name),join(out,name));
write('site.css',readFileSync(join(root,'public/site.css'),'utf8').replaceAll("url('/media/","url('./media/"));
const studio=readEditor('index.html')
  .replace('<title>Folio - CV-studio</title>','<title>Teststudio · MijnFolio</title>')
  .replace(/<div class="auth-center">[\s\S]*?<p class="auth-local">/,'<div class="auth-center"><div class="auth-intro"><h1>Jouw teststudio.</h1><p>Probeer de editor met het voorbeeld-cv of maak zelf een ontwerp. Je cv’s blijven in deze browser.</p></div><button id="demo-enter" class="gate-primary" type="button">Open de teststudio</button><p id="demo-error" class="gate-error" role="alert" hidden></p><p class="gate-switch"><a href="../">Terug naar MijnFolio</a></p></div><p class="auth-local">')
  .replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g,(_,name)=>'<style>'+readEditor(name).replace('url("landschap.webp")','url("../media/landschap.webp")')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>{
    if(name==='accounts.js')return '';
    const js=name==='signin.js'?readFileSync(new URL('./demo-workspace.js',import.meta.url),'utf8'):readEditor(name);
    return '<script>'+js+'</script>';
  });
write('studio/index.html',studio);write('.nojekyll','');
console.log('GitHub Pages-demo gebouwd in '+out);
