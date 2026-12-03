# MijnFolio

[Open de interactieve GitHub-demo](https://dennisvanfaassen.github.io/MijnFolio/) · [Open de cv-teststudio](https://dennisvanfaassen.github.io/MijnFolio/studio/)

MijnFolio is een Nederlandstalige cv-editor met verschillende ontwerpen en kleurenschema’s, versleepbare secties, bewerken per regel en PDF-export. Op de demo-homepage staan de bladerbare cv-collectie en drie echte productvideo’s.

## De publieke demo

De branch **gh-pages** bevat de statische demonstratie. De teststudio opent zonder registratie en begint met een fictief voorbeeld-cv. Documenten worden in IndexedDB van de bezoeker bewaard. Een bewerkbare kopie of PDF kan worden gedownload. De getoonde tarieven zijn onderdeel van het ontwerpvoorbeeld. De demo verwerkt geen bestellingen, klantaccounts of betalingen.

Voor GitHub Pages is de publicatiebron **Deploy from a branch → gh-pages → / (root)**. Bouw na een wijziging de inhoud van de publicatiebranch opnieuw vanuit een checkout van **main** met Node.js 24:

```sh
node tools/pages.mjs ../mijnfolio-pages
```

Publiceer de **inhoud** van die uitvoermap in de root van **gh-pages**, inclusief het bestand `.nojekyll`.

## De volledige website

**main** bevat ook de versie voor een eigen domein. Deze Node.js-applicatie heeft centrale accounts, afgeschermde cv-opslag, een contactinbox en koppelingen voor Mollie en activatiemail. Voor een verhuizing naar eigen hosting zijn een Node.js 24-server, blijvende SQLite-opslag, HTTPS en eigen providerinstellingen nodig.

Bekijk [LEESMIJ.md](./LEESMIJ.md) voor de lokale testbetaling, configuratie en livegang. De testcommando’s zijn:

```sh
node test/checkout.mjs
node test/checkout.mjs --provider
```
