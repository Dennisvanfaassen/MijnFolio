# MijnFolio

[Bekijk de website](https://dennisvanfaassen.github.io/MijnFolio/) · [Open de cv-studio](https://dennisvanfaassen.github.io/MijnFolio/studio/)

MijnFolio is een Nederlandstalige cv-editor met verschillende ontwerpen en kleurenschema’s, versleepbare secties, bewerken per regel en PDF-export. Op de homepage staan de bladerbare cv-collectie en drie echte productvideo’s.

## De website op GitHub Pages

De branch **gh-pages** bevat de openbare website en de cv-studio. Bezoekers kunnen direct een cv maken, bewerken en exporteren. De studio bewaart documenten in de browser van de bezoeker (IndexedDB). De prijzensectie beschrijft de komende online werkruimte. De statische website verwerkt geen bestellingen of betalingen.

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
