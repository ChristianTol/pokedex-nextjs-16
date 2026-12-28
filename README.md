# Pokédex

Een Pokédex-website met data van [PokéAPI](https://pokeapi.co), gebouwd met Next.js (App Router), TypeScript en Tailwind CSS.

## Functies

- **Infinite scroll:** 20 Pokémon bij het openen, 30 erbij per scroll.
- **Zoeken, filteren, sorteren:** zoeken op naam of nummer (`25` of `#25`), filteren op type, regio (generatie) en favorieten, sorteren op nummer, naam en op elke basisstatistiek (en het totaal), en filteren op legendarisch, mythisch of baby. Bij sorteren op een stat staat die waarde op de kaartjes. De filterbalk blijft bovenaan staan tijdens het scrollen en de keuzes staan in de URL.
- **Kaarten** kantelen naar de muis; een klik laat de kaart uitgroeien tot een detailvenster.
- **Details:** lengte, man/vrouw-percentage, abilities met uitleg, statistieken, de Pokédex-beschrijving, sterktes en zwaktes per type: offensief (Super effective, Not very effective, No effect) en defensief (Vulnerable, Resistant, Immune), telkens met de vermenigvuldiger in de badge, klikbare evolutielijn (ook vertakkingen), alternatieve vormen (Mega, regionaal, Gigantamax, …) en moves per spel (level-up, tutor, TM), elk uit te klappen voor de beschrijving, kans op effect, prioriteit en doelwit.
- **Meer in het detailvenster:** de soort ("Mouse Pokémon"), gewicht, een knop die de kreet afspeelt, en bij de gekozen game het pixel-sprite van die game (klik om het groot te zien).
- **Team** (`/team`): kies zes Pokémon en zie waar het team als geheel zwak tegen is, welke types niemand sterk raakt, en per type wie zwak of resistent is.
- **Vergelijken** (`/compare?compare=25,6`): twee Pokémon naast elkaar met stats, het onderlinge sterk/zwak en beschermd/kwetsbaar, abilities en matchups, per game. De keuze staat in de URL.
- **Typetabel** (`/types`): de volledige tabel van aanvallend tegen verdedigend type, per generatie (`?gen=1`).
- **Trainer** (`/trainer`): stel per game je OT, TID en SID in. Ze zijn optioneel, staan in de browser en worden op de achtergrond gebruikt voor de bestanden van je builds in die game; een uitbreiding gebruikt de gegevens van zijn basisgame.
- **Download voor PKHeX:** een build in de TrainingGuide is te downloaden als `.pk8` (Sword/Shield), `.pk9` (Scarlet/Violet) of `.pa9` (Legends: Z-A). Zie "PKHeX-bestanden" hieronder.
- **Favorieten** per Pokémon of vorm, bewaard in de browser.
- **Talen:** Nederlands, Engels, Duits en Frans. PokéAPI heeft geen Nederlandse Pokémonnamen of -uitleg; die vallen terug op Engels.
- **Light/dark mode**, die het systeem volgt tot je zelf kiest.
- Toegankelijk met het toetsenbord, `prefers-reduced-motion` wordt gerespecteerd.

## Starten

Vereist Node.js 20.19 of hoger.

```bash
npm install
npm run dev      # http://localhost:3000
```

| Script                | Doel                                   |
| --------------------- | -------------------------------------- |
| `npm run dev`         | ontwikkelserver                        |
| `npm run build`       | productiebuild (haalt PokéAPI-data op) |
| `npm start`           | productieserver na een build           |
| `npm test`            | unit tests (Vitest)                    |
| `npm run test:watch`  | tests bij elke wijziging               |
| `npm run lint`        | ESLint                                 |
| `npm run build:index` | bouwt de stats-index (zie hieronder)   |
| `npm run build:pkhex` | haalt de PKHeX-data op (zie hieronder)  |

## Opbouw

```
src/
  app/                 pagina, layout, foutpagina en API-routes
    api/pokemon/       samenvattingen, details en moves (JSON)
  components/          UI, per onderdeel van de app
    list/              de lijst, kaarten en filters
    detail/            het detailvenster (tabs, evolutie, vormen, moves)
    training/          builds: de Nature & EV-gids, opgeslagen builds, PKHeX
      stat-editor/     de editor voor IV's en EV's
    teams/             teambouwer, advies en matchups
    compare/           de vergelijkpagina
    trainer/           trainerinstellingen
    types/             typebadges, typetabel en sterktes/zwaktes
    shared/            wat meerdere onderdelen gebruiken
  hooks/               client-hooks (scroll, tilt, URL-staat, favorieten, taal, thema, data)
  lib/
    pokeapi/           PokéAPI-client en parsers (alles hier is puur en getest)
    pokedex/           logica van de app, per onderdeel
      list/            filteren, zoeken, sorteren, favorieten, stats-index
      detail/          spelgegevens, evolutie, movelijsten
      builds/          builds, training-advies, items, trainer
      teams/           teams, teamadvies en vergelijking
      types/           typetabel, matchups, move-dekking
      shared/          formattering, spellen, ids
    i18n/              talen en vertalingen
```

## Hoe de data werkt

- Alle PokéAPI-aanroepen gaan via één functie (`lib/pokeapi/client.ts`) met `"use cache"` en een levensduur van een dag, dus PokéAPI wordt zo weinig mogelijk belast.
- De pagina is statisch: de volledige Pokémonlijst (naam en nummer), de typen en de regio's worden bij de build opgehaald. Filteren en sorteren gebeurt daarna volledig in de browser.
- Types, details en moves worden pas opgehaald voor wat je ziet of opent, via de routes onder `/api/pokemon`.
- Teksten in meerdere talen worden in één keer meegestuurd; de browser kiest de juiste. Taal, thema en favorieten staan in `localStorage`.

## De stats-index

PokéAPI heeft geen bulk-endpoint met stats of de legendarisch/mythisch/baby-vlag; die staan per Pokémon (ruim 2000 aanroepen voor alles). Daarom staat die data vooraf in `src/data/pokemon-stats.json`, gemaakt door `scripts/build-stats-index.ts`. Het bestand bevat alleen de standaardvorm per soort en wordt in de browser gebruikt om te sorteren en te filteren.

**Draai `npm run build:index` opnieuw als er een nieuwe generatie of nieuwe Pokémon bijkomt** (duurt ongeveer een halve minuut, vereist internet). Een Pokémon die nog niet in de index staat blijft zichtbaar in de lijst, maar komt bij sorteren op een stat onderaan en valt weg bij het filter op legendarisch/mythisch/baby. Stats uit eerdere generaties (zoals in het detailvenster) horen er niet bij; de index heeft de huidige waarden.

## Bekende beperkingen

- Zoeken werkt op de Engelse naam en op het nummer, niet op vertaalde namen.
- Spelnamen, vormlabels (zoals "Mega X") en voorwerpnamen in de evolutielijn blijven Engels.
- Bij evolutiestappen staat alleen een voorwaarde bij level, voorwerp en ruilen.
- Move-gegevens (vermogen, nauwkeurigheid, PP) zijn de huidige waarden, niet de waarden per spel.
- Favorieten gelden per browser, niet tussen apparaten.

## AI build advisor (optional)

The "AI advice" button in a Pokémon's training guide proposes a build (nature, EVs, ability, item and moves). It stays disabled until a provider is configured in `.env.local`:

```bash
# Claude (default model: Haiku; override with AI_MODEL)
ANTHROPIC_API_KEY=sk-ant-...

# or a local model through Ollama
AI_PROVIDER=ollama
OLLAMA_MODEL=llama3.1
# OLLAMA_URL=http://localhost:11434
```

The key is only read on the server. The proposal is checked against the Pokémon's own abilities, items and learnable moves before it can be applied.

The team page has an "AI team advice" button that uses the same provider. The server works out the team's weaknesses and coverage gaps from the type chart and ranks candidate Pokémon on what they add; the model only picks from those candidates and explains the choice, so it cannot suggest a Pokémon that does not exist. The advice does not depend on a game.

## PKHeX-bestanden

Een build is te downloaden als Pokémon-bestand voor [PKHeX](https://github.com/kwsch/PKHeX). PKHeX keurt een Pokémon af als iets niet klopt met een echte herkomst, dus het bestand wordt alleen op de server gemaakt (`POST /api/pkhex`, `lib/pkhex/`) en alleen als alles in orde is. Wat niet kan, komt terug als een melding bij de knop.

- **Herkomst:** elke Pokémon is uitgebroed uit een ei, met de trainer (OT, TID, SID) van de game. Dat is de enige herkomst die voor elke soort die kweekt zonder een tabel met echte encounters kan.
- **Ondersteund:** Sword/Shield (`.pk8`), Scarlet/Violet (`.pk9`) en Legends: Z-A (`.pa9`), met hun uitbreidingen, alleen de normale vorm. Het gehouden item zit niet in het bestand.
- **Legends: Z-A:** daar zijn geen eieren, dus de Pokémon is in het wild gevangen (op de plek en het level van een echte encounter uit PKHeX; een Pokémon die niet in het wild is, komt van de eerste evolutiestap die dat wel is). PKHeX eist dat PID, EC, IV's, ability, gender, nature en grootte uit één 64-bit seed komen (`lib/pkhex/lumiose.ts`), dus het bestand wordt van zo'n seed gemaakt. De ability is de eerste of tweede (niet de hidden ability). Een nature met mint (alles behalve Hardy, Docile, Bashful en Quirky) staat als mint op het bestand; die vier moet de Pokémon zelf hebben, wat de seed-zoektocht afdwingt. IV's onder 31 moeten exact uit de seed komen; IV's van 31 komen uit de seed of uit hyper training (vanaf level 50). Lukt dat niet, dan zegt de pagina welke IV's afwijken. De "plus"-vlaggen van moves die het spel zelf geeft worden gezet.
- **Shiny uit een mystery gift:** sommige Pokémon zijn alleen shiny via een mystery gift (Zacian, Zamazenta en Eternatus in Sword/Shield; Koraidon, Miraidon en de Treasures of Ruin in Scarlet/Violet). Staat de shiny-schakelaar aan voor zo'n soort, dan wordt het bestand de gift zelf (`lib/pkhex/gift.ts`, data uit PKHeX's `wc8.pkl` en `wc9.pkl` in `src/data/pkhex/gifts.json`). De OT, TID en SID zijn dan die van de gift en niet die van jouw trainer, en het level is minstens dat van de gift. Nature (mint), EV's, moves en IV's van 31 (hyper training) volgen nog wel de build; de pagina meldt wat niet past. Zonder shiny blijft zo'n soort zonder bestand, want die komt niet uit een ei.
- **Vaste encounters (legendaries):** een soort die niet uit een ei kan komen, maar in Sword/Shield of Scarlet/Violet op één plek en één level wordt ontmoet (Zacian, de Regis, Calyrex, de Treasures of Ruin, Koraidon, Raikou, Kyogre, …), wordt gemaakt als die encounter (`lib/pkhex/static.ts`, data uit PKHeX's `Encounters8.cs` en `Encounters9.cs` in `src/data/pkhex/statics.json`, `npm run build:pkhex`). Het bestand heeft de plek, het level, de ability, de startmoves, de grootte en het Tera-type van die encounter, met jouw trainer als OT. IV's: minstens zoveel 31'en als de encounter geeft, vaste IV's volgen de encounter met hyper training als het level dat toestaat; een vaste nature wordt met een mint naar jouw nature gezet (niet bij Hardy, Docile, Bashful en Quirky). Niet gemaakt: encounters in de overworld van Sword/Shield, raids (Dynamax Adventures, Tera Raids), Ogerpon, Terapagos, Titans en gifts met een vaste ball; die soorten blijven zonder bestand.
- **Andere vormen:** de regionale vormen (Alolan, Galarian, Hisuian, Paldean) en de Galarian legendary birds worden gemaakt met het vormnummer van het spel (`lib/pkhex/forms.ts`, de namen en nummers staan in `src/data/pkhex/form-names.json`; PKHeX heeft voor elke vorm een eigen personal-regel, `npm run build:pkhex` haalt die op). Alleen een regionale vorm kan uit een ei komen; die komt uit als de vorm die PKHeX opgeeft (Obstagoon komt bijvoorbeeld uit een Galarian Zigzagoon) en evolueert via de weg van die vorm (PokéAPI noemt per weg welke vorm evolueert en wat het wordt). Een shiny van een vorm kan als mystery gift (Galarian Articuno, Zapdos en Moltres). Andere vormen (Mega, Gigantamax, Rotom, Oricorio, …) zijn er nog niet.
- **Encounters in de overworld van Sword/Shield:** de niet-scripted encounters (Cobalion, Terrakion, Virizion, de Galarian birds, Ditto) hebben een EC, PID, IV's en grootte uit één 32-bit seed (`lib/pkhex/overworld.ts`). Het bestand wordt van zo'n seed gemaakt: PKHeX rekent de seed terug uit de EC. De IV's van de build worden zo goed mogelijk gehaald (31 kan met hyper training op level 100); lukt dat niet, dan staat er een notitie.
- **Een ei dat het niet kan worden:** kan het ei de Pokémon niet worden (een ruil-evolutie, zoals Gengar en Electivire, of een vorm die niet gebreed kan worden), dan gebruikt de pagina een vaste encounter van het spel als die er is: de overworld-encounters van Sword/Shield (Gengar bij Giant's Cap, Electivire in de Crown Tundra) en de Tera Raids van Scarlet/Violet (`lib/pkhex/raid.ts`). Een raid-Pokémon komt uit één 32-bit raid-seed (EC, PID, IV's, ability, gender, nature, grootte en Tera-type); het aantal sterren en de tegenstander volgen uit dezelfde seed. Het bestand wordt van zo'n seed gemaakt. Max Raid Dens en wilde encounters staan er nog niet in.
- **Wat wordt afgedwongen:** de soort moet in de game zitten en uit een ei kunnen komen; evoluties die ruilen of een teller nodig hebben (Gengar, Annihilape, …) en het minimale level van de evolutie; alleen moves die de soort in die game kan hebben (level-up, TM/TR, tutor, ei-moves) met de bijbehorende TR/TM-vlaggen en relearn-moves; een ability die de soort heeft; EV/IV-grenzen; een geldige OT (maximaal 12 tekens, geen `PKHeX`, niet meer dan vijf cijfers) en een TID en SID die samen in 32 bit passen; een niet-shiny PID en een EC die geen veelvoud van 100 is.
- **Wat niet wordt gecontroleerd:** PKHeX's woordfilter voor de OT. Een bestand dat PKHeX toch afkeurt is een fout; meld het met de soort en de build.
- **Data:** `src/data/pkhex/*.json` komt uit PKHeX's eigen resource-bestanden (personal-tabellen, level-up- en ei-moves), want PKHeX vergelijkt een bestand daar exact mee, ook met de volgorde van de moves waarmee een Pokémon uitkomt. `npm run build:pkhex` maakt ze opnieuw uit één vastgezette commit. PKHeX valt onder de GPL-3.0: neem dat mee als je de code deelt.
