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

const studioLink='<a class="btn dark" href="./studio/">Maak mijn cv</a>';
const pageTitle='MijnFolio · Maak je eigen cv';
const description='Maak een cv dat bij je past. Kies uit zes ontwerpen, pas kleuren en secties aan en download je cv als PDF.';
write('index.html',`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#faf9f7"><meta name="description" content="${description}"><meta property="og:title" content="${pageTitle}"><meta property="og:description" content="${description}"><title>${pageTitle}</title><link rel="icon" href="./mark.svg"><link rel="stylesheet" href="./paperdeck.css"><link rel="stylesheet" href="./site.css"></head><body data-page="browser-studio"><a class="skip" href="#main">Naar inhoud</a>
<header class="topbar"><div class="topinner">${logo('./')}<nav id="mainnav" aria-label="Hoofdnavigatie"><a href="#studio">De studio</a><a href="#ontwerpen">Ontwerpen</a><a href="#prijzen">Prijzen</a><a href="#vragen">Veelgestelde vragen</a></nav><div class="topactions"><a class="btn dark nav-buy" href="./studio/">Inloggen</a><button type="button" class="round mobile-menu" aria-label="Menu openen" aria-controls="mainnav" aria-expanded="false">${icon('menu')}</button></div></div></header>
<main id="main"><section class="hero container"><div class="hero-copy"><a class="intro-link" href="#prijzen"><i></i>Introductietarief · Lifetime voor €10</a><h1>Een cv dat<br><em>bij jou past.</em></h1><p>Kies een ontwerp, geef je werkervaring een plek en pas de kleuren aan. Klaar om te solliciteren? Download je cv als PDF.</p><div class="hero-actions">${studioLink}<a class="watch-link" href="#studio">${icon('layers')} Bekijk de studio</a></div><small>Je cv wordt op dit apparaat bewaard.</small></div>${relativeAssets(productWall())}</section>
${relativeAssets(productShowcase())}
<section class="pricing container" id="prijzen"><div class="price-lead reveal" id="demoprijzen"><p class="eyebrow">Prijzen</p><h2>Jouw online<br><em>werkruimte.</em></h2><p>Je kunt vandaag al je cv maken in deze browser. Binnenkort kun je ook op andere apparaten aan hetzelfde cv werken.</p></div><div class="price-pair"><article class="price-card lifetime reveal"><span class="offer-tag">Introductietarief</span><h3>Lifetime</h3><div class="amount">€10 <small>eenmalig</small></div><ul class="check-list"><li>${icon('check')} Alle ontwerpen en kleurenschema’s</li><li>${icon('check')} Je eigen online cv-werkruimte</li><li>${icon('check')} PDF-export en bewerkbare kopieën</li></ul><small class="fine">Binnenkort verkrijgbaar.</small></article><article class="price-card monthly reveal"><span class="future">Na de introductie</span><h3>Per maand</h3><div class="amount">€14,99 <small>/ maand</small></div><p>Het maandtarief voor nieuwe klanten na de introductie. Heb je lifetime, dan blijft je eenmalige tarief gelden.</p></article></div></section>
<section class="faq container" id="vragen"><h2 id="over">Veelgestelde <em>vragen.</em></h2><div>
<details open><summary>Waar vind ik mijn cv terug?<span aria-hidden="true">+</span></summary><p>Log in op je account in dezelfde browser op dit apparaat. Je vindt je opgeslagen documenten onder Mijn cv’s. Wil je op een ander apparaat verder werken? Exporteer een bewerkbare kopie en importeer die daar.</p></details>
<details><summary>Kan ik later van ontwerp wisselen?<span aria-hidden="true">+</span></summary><p>Ja. Open je cv en kies een ander ontwerp of kleurenschema. Je teksten, werkervaring en vaardigheden gaan mee.</p></details>
<details><summary>Hoe maak ik mijn eerste cv?<span aria-hidden="true">+</span></summary><p>Kies in de studio voor ‘Eerste cv maken’ als je stap voor stap wilt werken. Begin je liever zelf, kies dan ‘Nieuw cv’.</p></details>
<details id="previous-papers" hidden><summary>Hoe neem ik een eerder cv mee naar mijn account?<span aria-hidden="true">+</span></summary><p>Download je cv uit de vorige werkruimte op dit apparaat. Log daarna in en kies ‘Importeren’ onder Mijn cv’s.</p><div id="previous-downloads"></div></details>
</div></section>
${designViewer()}</main><footer class="footer"><div>${logo('./')}<p>De studio voor jouw cv.</p></div><nav aria-label="Voettekst"><a href="#ontwerpen">Ontwerpen</a><a href="#prijzen">Prijzen</a><a href="#vragen">Veelgestelde vragen</a><a href="./studio/">Inloggen</a></nav></footer>
<script id="data" type="application/json">${JSON.stringify({covers,app:'.',site:'.'})}</script><script defer src="./paperdeck.js"></script><script defer src="./site.js"></script><script defer src="./previous-papers.js"></script></body></html>`);
cpSync(join(root,'public/media'),join(out,'media'),{recursive:true});
for(const name of ['mark.svg','site.js'])copyFileSync(join(root,'public',name),join(out,name));
for(const name of ['paperdeck.css','paperdeck.js'])copyFileSync(editorAsset(name),join(out,name));
write('site.css',readFileSync(join(root,'public/site.css'),'utf8').replaceAll("url('/media/","url('./media/"));
const studio=readEditor('index.html')
  .replace(/(<p class="auth-local">[^\n]*?<\/p>)/, '<div class="auth-bottom">$1<a class="gate-back" href="../"><span aria-hidden="true">←</span> Terug naar MijnFolio</a></div>')
  .replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g,(_,name)=>'<style>'+readEditor(name).replace('url("landschap.webp")','url("../media/landschap.webp")')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>'<script>'+readEditor(name)+'</script>');
copyFileSync(new URL('./previous-papers.js',import.meta.url),join(out,'previous-papers.js'));
write('studio/index.html',studio);write('.nojekyll','');
console.log('Website voor GitHub Pages gebouwd in '+out);
