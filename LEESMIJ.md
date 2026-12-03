# MijnFolio

De hoofdwebsite introduceert de cv-studio met zes interactieve ontwerpvoorbeelden, een echte schermopname, het lifetime-aanbod, een contactpagina en een interesselijst voor het maandabonnement. De bestaande Folio-editor gebruikt in deze uitgave een eigen account- en documentopslag op de server.

## Lokaal starten

1. Pak het hele pakket uit. Gebruik Node.js 24 LTS. De website en de server gebruiken uitsluitend ingebouwde Node-modules.
2. Open op Windows **Start-MijnFolio.cmd**. Op macOS of Linux voer je in de projectmap `node server.mjs` uit.
3. Open **http://127.0.0.1:4178** in de browser. Houd het servervenster open. Je kunt ook alleen het uiterlijk en de productfilm bekijken met het losse bestand **MijnFolio.html**.
4. Kies **Pak lifetime voor €10**, geef een testadres op en open de testbetaling. Kies **Betaling geslaagd**, maak je wachtwoord aan en bewaar de herstelcode. **Open mijn cv-studio** leidt naar de bestaande editor met de optionele starthulp.
5. Test ook **Annuleren**, uitloggen, opnieuw inloggen en een cv hervatten op hetzelfde account. Gegevens blijven lokaal in de map `data/local` als je de server stopt.

De lokale betaalroute verstuurt geen geld of e-mail. Een bestaande offline Folio-account en een websiteaccount hebben aparte opslag. Met **Opties → Bewerkbare kopie** in de lokale editor en **Importeren** in de nieuwe werkruimte neem je een cv mee.

## De lancering

| Onderdeel | Inrichting |
| --- | --- |
| mijnfolio.nl | Hoofdsite met de productfilm, de ontwerpcollectie, prijzen, veelgestelde vragen en het contactformulier. De primaire actie gaat naar de lifetime-bestelling. |
| app.mijnfolio.nl | Bestellen, betaalbevestiging, account activeren, inloggen, herstelcode en de persoonlijke cv-studio. De sessiecookie hoort alleen bij deze host. |
| Introductie | €10 per persoonlijk lifetime-account. Het bestaande toegangsrecht blijft bestaan wanneer de verkoop sluit. |
| Volgende fase | €14,99 per maand voor nieuwe klanten. Het formulier verzamelt expliciete interesse. Terugkerende betalingen zijn een volgende implementatie. |

Gebruik de introductie om te meten hoeveel bezoekers beginnen met bestellen, hoeveel mensen betalen en hoeveel kopers hun eerste cv maken. De bestellingen en accounts geven de aantallen betaalde orders en activaties. Er is geen externe tracking ingebouwd. Kies vóór livegang een einddatum of beslis wanneer je het aanbod handmatig sluit.

**Aanbevolen volgorde voor livegang**

1. Sluit een domein en hosting met blijvende opslag aan. Laat de DNS-records voor het hoofddomein en de host `app` naar de gekozen dienst wijzen. De server kan beide hosts achter één HTTPS-reverseproxy bedienen. Zet het datavolume buiten de publicatiemap.
2. Richt je Mollie-profiel, betaalmethoden en het verzenddomein voor activatiemail in. Publiceer je eigen bedrijfsgegevens, contactgegevens, uitgewerkte lifetime-voorwaarden en privacyverklaring. Gebruik voor voorwaarden en privacy twee werkende HTTPS-pagina’s.
3. Draai eerst met `FOLIO_MODE=test`, een Mollie-testsleutel, een apart testdatavolume en een werkend testpostvak. Test een betaling via de gehoste checkout, de webhook, ontvangst van de mail, activering in een andere browser, annulering en terugbetaling. De meegeleverde providertest gebruikt alleen fixtures.
4. Start de liveomgeving met de live-sleutel, een afzonderlijk datavolume en de productie-origins. Controleer een complete bestelling met je eigen gegevens voordat je publiek gaat werven. Leg back-ups, herstel, monitoring en het beantwoorden van contactberichten bij een beheerder neer.
5. Zet bij het einde van de introductie `LIFETIME_OPEN=false` en herstart de server, of kies vooraf `LIFETIME_UNTIL`. Bepaal voor het maandproduct de instroomdatum en bouw vervolgens mandaat, periodieke betaling, opzegging en verwerking van mislukte incasso’s. Laat bestaande lifetime-kopers buiten die migratie.

## Productieconfiguratie

De server luistert op `127.0.0.1`, standaard poort 4178. Laat een reverseproxy op dezelfde host TLS afhandelen en de oorspronkelijke Host-header doorgeven. Start het proces onder een eigen gebruiker via een procesbeheerder. Eén serverinstantie met een persistent volume volstaat voor deze SQLite-opzet. Stel omgevingsvariabelen in via de hosting of een privébestand met `node --env-file=/privemap/mijnfolio.env server.mjs`.

| Variabele | Waarde |
| --- | --- |
| FOLIO_MODE | `local` voor de loopbacksimulatie, `test` voor Mollie-testbetalingen, `live` voor verkoop |
| SITE_ORIGIN | `https://mijnfolio.nl` |
| APP_ORIGIN | `https://app.mijnfolio.nl` |
| PORT | Interne applicatiepoort |
| FOLIO_DATA_DIR | Absoluut pad naar het privé, blijvende datavolume. Gebruik per omgeving een eigen map. |
| FOLIO_DATA_KEY | Permanente geheime sleutel van 32 bytes als 64 hextekens. Genereer één keer per omgeving en bewaar afzonderlijk van de back-up. |
| MOLLIE_API_KEY | Testsleutel of livesleutel passend bij FOLIO_MODE |
| RESEND_API_KEY en MAIL_FROM | Resend-sleutel en een afzender op je geverifieerde verzenddomein |
| TERMS_URL en PRIVACY_URL | Volledige HTTPS-links naar de verkoopvoorwaarden en privacyverklaring |
| LIFETIME_OPEN | Standaard `true`. Met `false` sluiten nieuwe bestellingen. |
| LIFETIME_UNTIL | Optioneel eindmoment in ISO 8601 met tijdzone. Een al geopende externe betaling kan nog worden afgerond. |

Bij externe betalingen bepaalt de server het product en het bedrag. Op een webhook of terugkeer van de klant vraagt de server bij Mollie de betaalstatus, orderreferentie, modus, valuta en het bedrag op. Bij betaalbevestiging verstuurt Resend de persoonlijke activatielink. Een herhaald betaalbericht maakt geen tweede toegangsrecht. Bij een terugbetaling of chargeback vervalt toegang voor die order. De server controleert de toegang ook bij het openen en opslaan van cv’s.

Documenten worden op de server versleuteld. Het wachtwoord is gehasht, de herstelcode is eenmalig en elk document wordt per account opgevraagd en met een versienummer opgeslagen. Beperk toegang tot het datavolume en maak consistente SQLite-back-ups met de database-back-upfunctie of vanuit een gestopte service. Voor herstel zijn zowel de database als de bijbehorende sleutel nodig. Houd de lokale sleutel in `data/local/local.key` bij een lokale back-up.

## Contact en interesse

Het formulier slaat inzendingen op in de privé-inbox op de server. Open ze als beheerder met `node tools/inbox.mjs` vanuit de juiste omgeving. De uitvoer bevat persoonsgegevens. De keuze **Interesse in het maandabonnement** is apart herkenbaar en dubbele interesse van hetzelfde adres wordt samengevoegd. Contactberichten verschijnen in deze inbox. Mail voor accountactivering wordt in test- en live-modus via Resend verzonden.

## Media en controles

- `public/media/studio-demo.mp4` bevat een stille opname van 27 seconden in 1280 × 800. De film doorloopt de editor met een fictief cv, inclusief een wijziging van ontwerp, kleur, functietitel en de A4-uitvoer.
- Het videoblok start stil zodra het in beeld komt. Buiten beeld pauzeert het fragment. Bij terugscrollen speelt het verder. Naast de rondleiding zijn **Ontwerp en kleur wisselen** en **Eén baan bewerken** beschikbaar. De zelfstandige HTML bevat alle drie de video's en de zes A4-voorbeelden voor offline weergave.
- `node test/checkout.mjs` test de lokale bestelroute en accountopslag. `node test/checkout.mjs --provider` test de servercode met gesimuleerde externe providerantwoorden, inclusief herhaalde webhooks, activatielink en terugbetaling.
- `node tools/preview.mjs MijnFolio.html` bouwt het zelfstandige visuele voorbeeld opnieuw.
- `node editor/build.cjs` bouwt de oorspronkelijke offline tool. Daarna kan `node tools/record-studio.cjs` de marketingmedia opnieuw opnemen met een lokaal geïnstalleerde Playwright en Chrome.

Voor de latere abonnementen en de externe koppelingen zijn de [Mollie-betaalroute](https://docs.mollie.com/docs/accepting-payments), [Mollie Recurring](https://docs.mollie.com/docs/recurring-payments) en [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email) de implementatiereferenties.
