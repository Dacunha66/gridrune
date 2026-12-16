# GridRune

Ein mobiles Browserspiel für iPhone und iPad (Hochformat): ein **taktisches Kartenduell** auf einem 4×4-Feld (oder
dem Kristall-Feld) gegen den Computer oder echte Spieler – mit Sammlung, Deckbau, Runen, Kampagne, Turm, Weltboss-Raids
und Events.

> Stand: 30.11.2026 – Web-Version mit Spielerkonten (Supabase). Aktueller Entwicklungsstand, Architektur und offene
> Aufgaben: [PROJECT_STATUS.md](PROJECT_STATUS.md). Testprotokoll: [TESTING.md](TESTING.md). Balancing: [BALANCING.md](BALANCING.md).

---

## Für dich (ohne Programmierkenntnisse)

### Spielen
1. Öffne **https://gridrune.d-reich91.workers.dev** auf dem iPhone/iPad in **Safari**.
2. Halte das Gerät **hochkant**.
3. Melde dich an (Spielername + E-Mail) oder tippe **„Als Gast spielen“**.

Tipp: In Safari über **Teilen → „Zum Home-Bildschirm“** bekommst du ein App-Symbol (das Spiel ist eine PWA und startet
nach dem ersten Besuch auch ohne Internet).

### So funktioniert das Duell
- **Deck und Hand:** Jede Seite spielt mit ihrem 20er-Deck. Es wird gemischt, **5 Karten** sind auf der Hand, vor jedem
  eigenen Zug wird nachgezogen. (Der frühere **Lauf** durch 8 Tore ist seit 07.11. in allen Modi abgeschaltet; der Code
  bleibt für ein späteres Minispiel.)
- **Münzwurf:** Vor dem Duell wird eine Münze geworfen. Gewinnst du, wählst du, wer beginnt.
- **Legen und Erobern:** Handkarte antippen, dann ein freies Feld. Ist dein Wert auf der Seite zur gegnerischen
  Nachbarkarte **höher**, gehört sie dir. Gelegte Karten werden kurz groß gezeigt und fliegen dann aufs Feld. Am Ende
  gewinnt, wer mehr Felder hat.
- **Spielfelder:** Quadrat 4×4 (16 Felder) oder **Kristall** (4×5 ohne Ecken). In der Rangliste blockiert ein **Fels** ein
  Feld (kein Unentschieden).
- **Gelände:** 🌲 Wald, 🌋 Lava, ❄️ Eis, 🌑 Schatten, ᚱ Runenfeld (gold), ⚔️ Schlachtfeld – passende Karten bekommen
  höchstens +1.
- **Fähigkeiten:** Klasseneffekte (z. B. Flammenherz, Frostpanzer, Schattenmantel, Wurzelkraft), dazu Dominanz,
  Standhaft, Wirbelwind (Karte drehen) und Kettenübernahme (eroberte Karten greifen mit −1 weiter an).
- **Runen:** einmal pro Duell im eigenen Zug vor dem Legen einsetzen (Runenleiste oben). Rune wählen unter
  „Deck bearbeiten“ → „Rune“. Runen werden in der Kampagne freigespielt.
- **Karten:** 6 Klassen (⚔️ Krieger, 🔮 Magier, 🌿 Natur, 🔥 Feuer, ❄️ Frost, 🌑 Schatten) und 6 Seltenheiten
  (gewöhnlich 13–16, ungewöhnlich 17–19, selten 20–22, episch 23–25, legendär 26–28, **mystisch 29–32** – Summe der vier
  Werte). Kartendesign „Klar“: Werte im Kreis oben links, Effekt oben rechts; legendäre und mystische Karten leuchten.
  **Feldkarte antippen** = Details, **Handkarte gedrückt halten** = große Ansicht.
- **Ton und Musik:** leise Klänge im Duell und mystische Musik im Menü, beides unter „Mehr“ abschaltbar (pro Gerät).
- **Hell/Dunkel:** unter „Mehr“ → „Darstellung“: **Automatisch** (Standard, folgt der Hell/Dunkel-Einstellung des
  Handys und wechselt mit ihr), **Hell** oder **Dunkel** (pro Gerät). Im hellen Modus bleibt das Spielfeld dunkel.
  Auch per Link: `…/?hell`, `…/?hell=aus`, `…/?hell=auto`.

### Spielmodi
- **Tutorial:** geführtes erstes Duell mit einmaliger Belohnung.
- **Einfaches Spiel:** gegen den Computer, Stufe Leicht / Normal / Schwer (der Computer bekommt ein passend starkes Deck).
  Münzen für Sieg / Unentschieden / Niederlage: Leicht 30/10/5, Normal 65/25/12, Schwer 150/60/25.
- **Kampagne:** 7 Welten (Flüsterwald, Glutgebirge, Frostweiten, Schattenreich, Runenturm, Schlachtfeld der Könige,
  Gipfel der Weltenbosse) mit Missionen, Bossen, 3 Sternen je Mission und Albtraum-Stufe.
- **Turm der Prüfungen:** 100 Etagen, eine nach der anderen; Belohnung je Etage einmal, Endboss auf Etage 100 (nur mit Konto).
- **Rangliste:** eigenes Liga-Deck (20 Karten, max. 2 gleiche, max. 1 legendäre, 1 mystische, 4 epische), Best-of-3 mit
  Fels, Saison-Bestenliste. Ein Sieg schenkt eine fehlende Karte (höchstens 3 pro Tag), sonst 50 Münzen.
- **Online-Duell und Draft:** gegen echte Spieler per Code oder Zufallsgegner, der Server prüft jeden Zug.
- **Weltboss-Raid:** alle Spieler kämpfen gemeinsam gegen einen Boss mit Phasen; Belohnungen kommen ins Postfach.
- **Puzzle-Events:** Aufgaben erfüllen, Fragmente sammeln, besondere Karten-Editionen freischalten.

### Rund ums Spiel
- **Shop:** Booster-Packs (Abenteurer-Pack, Helden-Pack; Preise im Admin einstellbar), Skins, Gratis-Münzen alle 12 Std.,
  Karten des Tages und Münzen gegen **Runensteine**.
- **Runenschmiede:** doppelte Karten schmelzen, Essenzen veredeln, Wunschkarten, verpasste Editionen und Kartenrahmen schmieden.
- **Erfolge:** Tages- und Wochenquests, Erfolge mit Stufen, Titel und Avatare; **Login-Kalender**; **Postfach** (Briefumschlag oben).
- **Community** (nur mit Konto): Chat (allgemein und Clan), Clans, Clan-Rangliste; Melden und Blockieren.
- **Sammlung / Deck bearbeiten:** Das Deck braucht genau 20 verschiedene Karten.

### Wichtig zum Spielstand
- **Mit Konto** liegt dein Spielstand auf dem Server und ist auf iPhone und iPad derselbe. Unter „Mehr → Konto“ kannst du
  das Konto auch löschen.
- **Als Gast** wird nur in diesem Browser gespeichert (localStorage). Website-Daten löschen oder privater Modus = Fortschritt weg.
  Legst du später ein Konto an, werden höchstens 2000 Münzen und gewöhnliche/ungewöhnliche Karten übernommen.

### Kampagne

Im Menü „Spielen“ unter **🗺️ Kampagne**: Welten mit je 10 Missionen (Tutorial, normal, spezial, Elite, Boss), die nacheinander freigeschaltet werden. Jede Mission hat 3 Sterne-Ziele; der erste Stern ist immer der Sieg, alle weiteren brauchen ebenfalls einen Sieg. Erreichte Sterne gehen nie verloren. Gespielt wird mit deinem Deck; bei Missionen mit Klassenregel zählen nur die erlaubten Karten, gewöhnliche Leihkarten füllen auf. Mit Konto prüft der Server jede Mission und zahlt die Belohnungen genau einmal; als Gast bleibt der Fortschritt auf dem Gerät.

**Kampagnen-Editor (Admin):** Reiter „Kampagnen-Editor“ in der Kartenverwaltung.
- *Welten:* Name, Beschreibung, Kachel- und Kartenbild, Reihenfolge, Status (Entwurf/veröffentlicht/deaktiviert), Freischaltung (nach Welt X und/oder N Sternen), Sterne-Meilensteine.
- *Missionen:* Typ, Ablauf (Duell oder Lauf + Duell), Gegner, Arena, Kartenregel (nur Klasse X), 3 Sterne-Ziele mit Belohnung, Belohnung für den ersten Sieg, Tipps, Icon, Position auf der Weltkarte (antippen), Duplizieren, Testen.
- *Gegner:* Name, Symbol/Avatar, KI-Stärke, bevorzugte Klassen, Deck aus genau 8 bestehenden Karten, Boss-Texte, Porträt und Hintergrund.
- *Prüfen:* zeigt fehlende Karten, unvollständige Missionen, unerreichbare Ziele und unerfüllbare Bedingungen.
- Missionen werden nie gelöscht, nur deaktiviert – so bleibt der Spieler-Fortschritt immer gültig. Wird ein Ziel geändert, behalten Spieler ihre bereits verdienten Sterne.

Empfohlene Bildgrößen: Weltkarte und Boss-Hintergrund 1290 × 2796 px, Welt-Kachel 1200 × 675 px, Missions-Icon und Gegner-Avatar 512 × 512 px, Boss-Porträt 1024 × 1365 px (JPEG/WebP, am besten unter 2 MB).

### Runen und Fähigkeiten

Freigabe im Admin-Reiter **Runen**: „Aus“, „Nur Admin (Test)“ oder „Alle Spieler“ – getrennt für Runen und für die Fähigkeiten Wirbelwind/Kettenübernahme. **Aktuell sind beide für alle Spieler freigegeben.**
- **Runen:** Unter „Deck bearbeiten“ → „Rune“ wählen (wer Runen besitzt, spielt immer mit einer; ohne Rune im Besitz ohne). Seltenheit der Runen: selten, episch, legendär, mystisch (nur Optik). Im Duell einmal im eigenen Zug vor dem Legen einsetzen (Runenleiste oben, antippen → Aktivieren → Ziel wählen → ✓). Die Rune bleibt in der Sammlung. Verdrehung und die Rune der Hand haben alle von Anfang an; weitere Runen gibt es auf Level 5 und 10 der Kampagnen-Welten (Wald: Rune des Waldes, Nachhall; Glutgebirge: Glut, Fluch …). Die Verteilung steht in den Runen-Einträgen der Datenbank (Admin → Runen). Liga: nur freigespielte Grundrunen. Nachhall: die gewählte Karte greift erneut an, höchstens 1 Übernahme (bei mehreren wählst du), nie eine Kettenreaktion, erst ab der Spielmitte (8 Karten auf dem Feld). In der Liga: nur Grundrunen, der Gegner bekommt pro Match eine Grundrune.
- **Wirbelwind:** Karte wählen, Feld antippen, mit ↺ ↻ drehen, „Legen“.
- **Kettenübernahme:** eroberte Karten greifen weiter an (Stufen im Admin einstellbar).
- **Spielprotokoll:** 📜 in der Runenleiste.

### Rangliste (Collection League)
Liga-Deck bauen (20 Karten, max. 2 gleiche, max. 1 legendäre, 1 mystische, 4 epische), dann ein Match: 2 Runden mit getauschtem Start, bei 1:1 ein Entscheidungsduell. In jedem Duell blockiert ein **Fels** ein Feld (fair, kein Unentschieden). Der Computer spiegelt die Seltenheiten deines Liga-Decks; Stufen und Saison-Belohnungen der Rangliste sind Einstellungen in der Datenbank (`settings/ladder`). Mit Konto prüft der Server jedes Match; ein Sieg schenkt eine fehlende Karte (höchstens 3 neue Karten pro Tag, Computer- und Online-Siege zusammen), sonst 50 Münzen. Gegen denselben Online-Gegner zählen höchstens 3 Spiele in 24 Stunden. Gäste spielen ohne Belohnung. Hintergründe: [BALANCING.md](BALANCING.md).

### Karten verwalten (Admin-Dashboard)
Für Admin-Konten erscheint der Knopf **🛠️ Kartenverwaltung** (Reiter: Karten, Balancing, Ranglisten-Karten, Arenen, Spielfeld-Designer, Kartendesign, Kampagnen-Editor, Turm, Runen, Raids, Erfolge, Puzzle-Events, Avatare, Shop, Community, Postfach, Login-Kalender, Statistik, Fehler). Normale Spieler sehen ihn nicht.

**Neue Karte anlegen**
1. **＋ Neue Karte** tippen. Die Karten-ID (k001, k002 …) wird automatisch vergeben.
2. **Kartenname** eingeben.
3. **📷 Bild hochladen** → Foto aus der Mediathek wählen oder fotografieren. Es wird automatisch auf das Kartenformat 3:4 zugeschnitten.
4. **Seltenheit** wählen und die **vier Werte** (Oben, Rechts, Unten, Links, je 1–10) mit − / + einstellen. Das Feld Σ zeigt, ob die Summe zur Seltenheit passt (nur ein Hinweis).
5. **Klasse** wählen (6 Knöpfe) und optional einen **Spezialeffekt** („Kein Spezialeffekt“ ist möglich). Es stehen nur Effekte der gewählten Klasse zur Wahl; darunter siehst du Regeltext, eine Wertvorschau und wie stark der Effekt fürs Balancing zählt (z. B. Arkane Kraft wie +4).
6. Optional eine **Beschreibung** eingeben.
7. **Status**: *Entwurf* (nur in der Verwaltung sichtbar), *Aktiv* (sofort im Spiel), *Deaktiviert* (nicht mehr im Spiel).
8. **Speichern**. Oben links siehst du die ganze Zeit eine Live-Vorschau.

**Balancing (Reiter „Balancing“)**: Übersicht aller Karten mit Gesamtpunktzahl Σ, sortierbar nach Stärke, Seltenheit oder Abweichung. ⚠️ markiert Karten, die 3+ Punkte stärker/schwächer sind als der Schnitt ihrer Seltenheit. Mit **⏸ Aus dem Spiel nehmen** pausierst du eine Karte, ohne sie zu löschen.

**Ranglisten-Karten (Reiter „Ranglisten-Karten“, früher „Lauf“)**: Welche Seltenheit die neue Karte nach einem Ranglisten-Sieg hat (Gewichte + Prozentanzeige, „Standardwerte“ setzt alles zurück). Pro Karte stellst du im Editor ein, ob sie **als Ranglisten-Belohnung** erscheinen darf und ob sie **nur durch Belohnung** (nicht in Booster-Packs) zu bekommen ist.

**Arenen (Reiter „Arenen“)**: Vorlagen mit 16 Feldern. Gelände wählen und Felder antippen. „Rangliste“ geht nur, wenn die Arena fair ist (spiegelgleich, kein Gelände nur einmal, höchstens 8 Geländefelder). Abenteuer-Duelle nutzen eine zufällige aktive Arena, Liga-Runden eine Ranglisten-Arena – für beide Spieler dieselbe. Die 6 Standard-Arenen kannst du ändern oder deaktivieren; „↺ Standard wiederherstellen“ macht das rückgängig.

**Spielfeld-Designer (Reiter „Spielfeld-Designer“)**: eigenes Bild unter dem 4×4-Spielfeld und eigener Seitenhintergrund – ohne Programmieren.
1. **＋ Neues Spielfeldbild hochladen** (bzw. **Neuen Hintergrund**). Über dem Knopf stehen die empfohlenen Bildmaße (Spielfeld 1536 × 2048 px, 3:4; Hintergrund 1290 × 2796 px). Andere Maße gehen auch – das Bild füllt die Fläche immer ohne Verzerrung.
2. In der **Vorschau** (iPhone/iPad, mit Beispielkarten): mit **einem Finger verschieben**, mit **zwei Fingern zoomen**, oder die Regler Zoom/Horizontal/Vertikal nutzen. „✋ Bild verschieben: aus“ schaltet die Gesten ab, damit du normal scrollen kannst.
3. **Spielfeldraster**: Größe, Position, Feldabstand, Rahmen, wie deckend die leeren Felder sind, Feldumrandungen. Es bleiben immer dieselben 16 Felder – nur die Darstellung ändert sich.
4. **Als Entwurf speichern** ändert im Spiel nichts. **✓ Veröffentlichen** (mit Bestätigung) macht das Design für alle sichtbar. „Neu/Bisher“ vergleicht mit dem aktuellen Design, „↺ Zurück zu …“ holt das vorherige zurück, „Standard verwenden“ das ursprüngliche Aussehen.
Das Originalbild wird nie verändert; gespeichert werden Ausschnitt und Einstellungen separat. Fürs Spiel wird eine verkleinerte Kopie geladen.

**Bearbeiten, duplizieren, löschen**: Karte in der Liste antippen. Mit der Suche und den Filtern (Status, Seltenheit, Sortierung) findest du Karten schnell.

**Wichtig**
- Aktive Karten erscheinen beim nächsten Öffnen des Hauptmenüs im Spiel – ohne Programmieren.
- Das Spiel braucht mindestens **30 aktive Karten**, sonst nutzt es die 100 eingebauten Karten.
- Deaktivierte Karten verschwinden aus Toren, Packs und Decks; Spieler, die sie besitzen, behalten sie für den Fall, dass du sie wieder aktivierst.
- Admin ist, wessen Konto in der Supabase-Tabelle `admins` steht (die Datenbank prüft jede Änderung selbst). Weitere Admins trägt ein Entwickler dort ein.

### Feedback geben
Schreib Claude einfach im Chat, was dir gefällt oder was anders sein soll, zum Beispiel: „Das Duell ist zu schwer“ oder „Ich möchte mehr legendäre Karten“. Screenshots helfen.

---

## Technik (für Entwickler)

- TypeScript 5.6, React 18, Vite 6.4, Vitest 4; Backend: **Supabase** (Postgres mit RLS, Auth, Storage, Realtime, Edge Functions, `pg_cron`).
- Spiellogik ohne UI in `src/game/` (u. a. Kampfregeln `battle.ts`, Effekte `effects.ts`, Computergegner `ai.ts`, Runen
  `runes.ts`, Arenen `arenas.ts`, Kampagne `campaign*.ts`, Turm `tower.ts`, Rangliste `league.ts`/`ladder.ts`, Online
  `pvp.ts`/`draft.ts`, Raid `raid.ts`, Quests `quests.ts`, Events `puzzles.ts`, Schmiede `forge.ts`, Shop `shop.ts`,
  Ton `sound.ts`/`music.ts`, eingebaute Karten `cards.ts`). Aufrufe der Server-Funktionen in `src/game/*Api.ts`,
  Server-Prüfung (Nachspielen der Duelle) in `src/game/verify.ts`.
- Bildschirme in `src/screens/` (Admin-Reiter `Admin*.tsx`), Bausteine in `src/components/`. Nur Menü und Anmeldung
  liegen in der Hauptdatei; alle anderen Bildschirme und die Kartenverwaltung werden bei Bedarf geladen
  (`src/lazyScreen.ts`, nach dem Start im Hintergrund vorgeladen; fehlt nach einer neuen Version eine Datei, lädt die
  Seite einmal neu). Neue Bildschirme dort ebenfalls per `lazyScreen` einbinden. Der alte Runner (Canvas, Pseudo-3D) liegt noch in `src/screens/Runner.tsx`.
- Server-Regeln: `src/server/engine.ts` → gebündelt nach `public/server/engine-<hash>.js` (siehe unten).
- Datenbank: `supabase/migrations/` (001–034), Server-Funktionen: `supabase/functions/` (account, adventure, community,
  events, game, inbox, maintenance, pvp, quests, raid, save-sync, sign-in, stats), Inhaltskopien: `supabase/content/`.
- Karten sind hochkant im Format 3:4.

```bash
npm ci
npm run dev           # Entwicklungsserver
npm test              # automatische Tests (Stand 30.11.: 445 Tests in 42 Dateien)
npm run typecheck     # nur Typprüfung
npm run e2e           # Browser-Test (vorher npm run build): Start, Karten, Shop, Hell/Dunkel, Duell, Kampagne, Rangliste, Turm
npm run build         # Typprüfung + Build nach dist/
npm run build:engine  # Server-Regeln neu bündeln
npm run build:single  # alles in EINER HTML-Datei (dist-single/index.html)
```

Bei jedem Push laufen Tests, Build und der Browser-Test (`e2e/*.spec.ts`, Playwright/Chromium in iPhone-Größe)
automatisch über GitHub Actions (`.github/workflows/ci.yml`). Der Browser-Test sperrt Supabase (Spiel mit eingebauten
Karten) oder bildet für den Turm ein Konto samt Server-Antworten nach (`e2e/helpers.ts`, `mockAccount`) – er spricht
nie mit dem echten Server und schreibt nie in die echte Datenbank. Schlägt er fehl, hängt GitHub die Bilder/Protokolle als
„browser-test-ergebnis“ an den Lauf.

### Inhalte und Kartendatenbank
- Alle Spielinhalte (Karten, Arenen, Designs, Runen, Kampagne, Turm, Raids, Events, Avatare, Einstellungen) liegen in
  Supabase in der Tabelle `content_docs` (Sammlung + ein Dokument pro Eintrag), Bilder im Speicher `game-images`.
  Lesen dürfen alle, schreiben nur Konten aus `admins` (die Datenbank prüft das per RLS).
- Code: `src/game/catalog.ts` (Datenprüfung, IDs, Umwandlung, Deck-Reparatur), `src/game/cardStore.ts` (Anbindung,
  Bild-Zuschnitt), `src/game/supabaseBackend.ts` (Client, Admin-Prüfung), `src/screens/Admin.tsx` (Dashboard).
- Sind weniger als 30 aktive Karten vorhanden oder gibt es keine Verbindung (z. B. lokal mit `npm run dev` offline),
  nutzt das Spiel die eingebauten Karten aus `src/game/cards.ts`.
- Spielstände: Gäste im Browser (localStorage), Konten in `player_saves` über die Server-Funktion `save-sync`.
  Belohnungen bucht nur der Server, nachdem er das Duell nachgespielt hat (Belege in `game_tickets`).

Was getestet ist und was noch offen ist, steht in [TESTING.md](TESTING.md).

## Veröffentlichung im Web

Seit 31.10.2026 läuft das Spiel auf **Cloudflare** (Workers mit statischen Dateien, `wrangler.jsonc`): gebaut wird der
Zweig `claude/project-card-rush-dev-84c1jl` (`npm run build`, dann `npx wrangler deploy`, Ordner `dist`).

**Spieladresse: https://gridrune.d-reich91.workers.dev** (vom Besitzer am 30.11.2026 bestätigt). Die Supabase-Anmeldung
(Site URL/Redirect) zeigt auf diese Adresse. Dieselbe Adresse steht im Code als Rückfall-Adresse
(`src/game/account.ts`, `src/screens/Online.tsx`).

**Netlify** (https://gridrune.netlify.app) ist nur noch eine **Weiterleitung** auf die Cloudflare-Adresse (vorbereitet
04.12.2026, `netlify.toml` + Ordner `netlify-redirect/`): jede Adresse leitet dauerhaft (301) weiter; `netlify-redirect/sw.js`
ist eine Abschalt-Version, die auf Geräten gespeicherte alte Netlify-Versionen löscht und offene Fenster zur neuen
Adresse schickt. Netlify baut das Spiel nicht mehr und baut überhaupt nur, wenn sich `netlify.toml` oder
`netlify-redirect/` ändern (spart Guthaben). Wirksam ab dem nächsten Netlify-Build (Guthaben war am 04.12. aufgebraucht;
im neuen Abrechnungszeitraum automatisch beim nächsten Push, sonst im Netlify-Dashboard „Trigger deploy“).

## Server-Funktionen veröffentlichen (Spielregeln)

Die Server-Funktionen (`supabase/functions/*`) laden die Spielregeln als eine gebündelte Datei (`public/server/engine-<hash>.js`). **Alle Funktionen müssen immer auf dieselbe Datei zeigen** – sonst gelten Regeländerungen nicht überall gleich.

1. `npm run build:engine` – baut die Regeln neu (neuer Dateiname, wenn sich etwas geändert hat). Hinweis: Seit dem
   Werkzeug-Update vom 04.12.2026 (esbuild 0.25) ergibt der nächste Lauf auch ohne Regeländerung einen neuen Namen
   (anders gepackt, gleiches Verhalten – geprüft); dann einfach die Schritte 2–5 durchgehen.
2. Committen und pushen (die Datei muss im Commit liegen).
3. `node scripts/set-engine.mjs` – trägt den aktuellen Commit in **allen** Funktionen ein und listet sie auf.
4. `npm test` – `tests/engineBundle.test.ts` prüft: genau eine Engine, alle Funktionen auf demselben Stand, jede importierte Funktion vorhanden, die Regeln laden echte Inhalte ohne Absturz (`tests/fixtures/content-sample.json`).
5. Committen, pushen, dann **jede** gelistete Funktion veröffentlichen und kurz prüfen, dass sie startet (Antwort `{"error":"not_signed_in"}` ohne Anmeldung).

## Turm der Prüfungen

Ein dauerhafter Einzelspieler-Modus (Menü „Spielen“ → „Turm der Prüfungen“, nur mit Konto). Die Etagen sind Inhalte
(`content_docs` Sammlung `tower_floors`, Admin-Reiter „Turm“). **Live: 100 Etagen** in Abschnitten (u. a. „Die
Erwachenden Hallen“ 1–10, „Die Hallen der Elemente“ 11–20; Etage 50 und 100 mit legendärer Karte, Endboss auf Etage 100
nur mit mystischen Karten). Jede Etage hat eine Gegner-Karte (Bild und Name) und eine im Admin wählbare Arena. Kopien der
Daten: `supabase/content/turm-*.json`. Jede Etage ist ein Duell mit dem eigenen Deck. Die Server-Funktion
`game` (`tower-start`, `tower-finish`) spielt den Kampf nach; erst dann setzt `tower_finish` den Fortschritt
(`tower_progress`, keine Etage wird übersprungen) und zahlt die Belohnung genau einmal pro Konto und Etage
(`tower_rewards`). Admin: Testmodus (alles offen, nichts gespeichert), Abschnitt auf einmal veröffentlichen und eigenen
Fortschritt zurücksetzen (`tower-reset`, nur das eigene Konto). Migration 034.

## Raid-Boss-Rotation

Die Weltbosse wechseln alle 2 Wochen in fester Reihenfolge der Elemente: **Feuer → Frost → Schatten → Magier →
Krieger → Natur**, dann wieder von vorn mit dem nächsten Boss je Element (3 Runden, jede etwas schwerer: 12.000 /
15.000 / 18.000 LP, stärkere Bossdecks). Feuer 1 (Aschefürst, raid02) und Frost 1 (Eiskönigin, raid03) waren die ersten;
die übrigen 16 (raid04–raid19, 20.12.2026–01.08.2027) sind veröffentlicht, Kopien in `supabase/content/raid-rotation/`
(erzeugt mit einem Skript: Decks nur aus Karten des Elements, Arenen mit passendem Gelände). Ein Raid erscheint, wenn er
gestartet ist (Lebenspunkte angelegt, Admin → Raids → „Starten“) und sein Zeitraum läuft. **Alle Bosse bis raid19 sind
schon gestartet** und wechseln von selbst. Auswahl-Regel der Server-Funktion `raid`: zuerst der laufende Raid, sonst der
zuletzt begonnene (ein besiegter Boss bleibt sichtbar, bis der nächste beginnt), sonst der nächste geplante.

**Belohnungen nach dem Wechsel:** Offene Raid-Belohnungen (Schadensziele, Gemeinschaftsstufen, Boss besiegt) legt die
Funktion `inbox` beim Öffnen des Spiels ins Postfach – auch für frühere Raids, an denen man teilgenommen hat, bis 30 Tage
nach deren Ende. Im Postfach liegen sie 30 Tage; wer sie nicht abholt, verpasst sie.

## Layout-Prüfung für kleine Handys

`node scripts/check-layout.cjs [Adresse] [Breite] [Höhe]` öffnet (bei laufendem `npx vite --port 4196`) die wichtigsten Bildschirme als Gast in iPhone-SE-Größe (375 × 667) und meldet Knöpfe, die man nicht erreichen kann, und Seiten, die breiter als der Bildschirm sind. Für sehr kleine Geräte: `… 320 480`.

## Aufräumen und Sicherung (automatisch)

Die Datenbank erledigt zwei Dinge selbst (Zeitplan mit `pg_cron`, Migration 031):

- **Jede Nacht (02:17 UTC) – `private.nightly_cleanup()`:** löscht beendete Spiel-Belege, Online-Partien, Liga-Belege einzelner Matches, abgeholte oder abgelaufene Postfach-Einträge, alte Tages-/Wochen-Quests und Karten-Tageszähler, die älter als 30 Tage sind. Vorher wird jedes beendete Spiel als kurze Zeile in `game_archive` gespeichert (400 Tage). Deshalb bleiben die Admin-Statistik und die Online-Statistik der Spieler vollständig. Spielstände, Karten, Konten, Liga, Raids und Puzzle-Events werden nie angefasst.
- **Jeden Montag (02:43 UTC) – `private.content_backup()`:** kopiert alle Spielinhalte (`content_docs`: Karten, Arenen, Kampagne, Events …) nach `content_backups`. Die letzten 8 Sicherungen bleiben. Wiederherstellen macht ein Entwickler per SQL aus dieser Tabelle.

Ranglisten-Bestenliste: `ladder_board(season, player, limit)`, abgerufen über die Server-Funktion `game` (`ladder-board`). Online-Ranglistenspiele gegen denselben Gegner zählen höchstens `RANKED_PER_OPPONENT` (3) Mal in 24 Stunden für die Liga (Server-Funktion `pvp`, gleiche Zahl in `src/game/ladder.ts`, ein Test prüft beide).
