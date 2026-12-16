# GridRune – Projektstatus

Stand der Analyse: **30.11.2026** (nach Abbruch der vorigen Claude-Code-Sitzung).
Letzter Commit: `5331897` „Töne ohne Glocken: Stein, Wind und Hauch statt Telefonklang“ (25.11.2026).

---

## 1. Kurzfassung

- **Code-Stand sauber:** keine offenen, nicht eingecheckten Änderungen. `main`, `claude/project-card-rush-dev-84c1jl`
  und der Sitzungszweig zeigen auf **denselben Commit** `5331897` – durch den Abbruch ist nichts verloren gegangen.
- **Tests:** 42 Testdateien, **445 Tests – alle bestanden** (`npm test`, ca. 17 s).
- **Build:** `npm run build` (Typprüfung + Vite) **erfolgreich**. Hauptdatei seit 30.11. aufgeteilt: 414 kB (137 kB gzip)
  statt 672 kB (216 kB), keine Größenwarnung mehr.
- **Server-Regeln (Engine):** `public/server/engine-003a5fa9ef2b.js` entspricht exakt dem aktuellen Quellcode
  (neu berechneter Hash identisch). Alle Server-Funktionen importieren diese Datei (Commit `539798f`).
- **Supabase:** alle 34 Repo-Migrationen sind eingespielt; Cron-Jobs laufen (zuletzt heute Nacht erfolgreich).
- Die letzte Sitzung arbeitete an **Ton & Musik** (Klänge im Duell, Menü-Musik) – abgeschlossen und gepusht.

---

## 2. Architektur

| Ebene | Technik |
|---|---|
| Frontend | TypeScript 5.6, React 18, Vite 6, eigene CSS (`src/styles.css`), PWA (`public/sw.js`, Manifest) |
| Tests | Vitest 2 (`tests/*.test.ts`), Fake-DB `tests/fakeDb.ts`, Fixture `tests/fixtures/content-sample.json` |
| Backend | Supabase (Projekt `bhnqniqgxmkshicdkrmm`, EU): Postgres + RLS, Auth, Storage `game-images`, Realtime (Chat, PvP), Edge Functions (Deno), `pg_cron` |
| Hosting | **Cloudflare Workers** (`wrangler.jsonc`, seit 31.10.2026): **https://gridrune.d-reich91.workers.dev** (vom Besitzer bestätigt). Netlify wird zur Weiterleitung auf Cloudflare (vorbereitet 04.12., wirksam mit dem nächsten Netlify-Build) |
| CI | GitHub Actions `.github/workflows/ci.yml`: `npm ci`, `npm test`, `npm run build` (Node 22) |

### Verzeichnisse
```
src/
  App.tsx            Bildschirm-Steuerung (Screen-Union), Spielstand, Cloud-Sync
  game/              Spiellogik ohne UI (~60 Module): battle, ai, runner, runes, effects, arenas, campaign*,
                     league/ladder, pvp/draft, raid, tower, quests, puzzles, forge, shop, inbox, sound, music …
                     *Api.ts = Aufrufe der Server-Funktionen; supabaseBackend.ts = Client/Bilder-URL
  screens/           Spieler-Bildschirme + 20 Admin-Reiter (Admin*.tsx)
  components/        Karte, Kartenrückseite, Effekte, Belohnungsanzeige, Rangliste …
  server/engine.ts   Einstieg der gebündelten Server-Regeln (dieselbe Logik wie im Client)
public/server/       engine-<hash>.js (von den Edge Functions per jsDelivr geladen)
supabase/
  migrations/        001–034 (SQL)
  functions/         account, adventure, community, events, game, inbox, maintenance, pvp, quests, raid,
                     save-sync, sign-in, stats
  content/           JSON-Kopien von Inhalten (Welten w03–w07, Raid 2, Turm-Etagen)
scripts/             build-engine.mjs, set-engine.mjs, check-layout.cjs, render-icons.cjs, gen-stone-wall.py
```

### Wichtige Prinzipien
- **Server ist maßgeblich** bei allem, was Belohnungen bringt: Der Client schickt ein Protokoll, die Edge Function
  spielt das Duell mit derselben Engine nach (`verify.ts`) und bucht erst dann (Tickets in `game_tickets`).
- **Inhalte sind Daten** (`content_docs`, je Sammlung ein Dokument pro Eintrag) und werden über das Admin-Dashboard
  gepflegt; ohne Verbindung nutzt das Spiel die eingebauten Karten aus `src/game/cards.ts`.
- **Gäste** speichern im Browser (localStorage); **angemeldete Spieler** in `player_saves` (Server-Funktion `save-sync`).
- **Engine-Regel:** Alle Funktionen müssen auf dieselbe `engine-<hash>.js` zeigen – Ablauf im README
  („Server-Funktionen veröffentlichen“), abgesichert durch `tests/engineBundle.test.ts`.

---

## 3. Spielmodi und Funktionen

### Spielmodi
| Modus | Kurzbeschreibung | Server |
|---|---|---|
| Tutorial | geführtes erstes Duell, Belohnung einmalig | `tutorial_rewards` |
| Einfaches Spiel (Abenteuer) | Deck-Duell gegen KI (Leicht/Normal/Schwer, KI-Deck passt sich an), optional Lauf (Runner, 8 Tore) | `adventure` |
| Kampagne | 7 Welten, 61 Missionen (Duell oder Lauf+Duell), 3 Sterne-Ziele, Bosse, Albtraum-Stufe | `game` / Tickets |
| Turm der Prüfungen | 100 Etagen (Endboss Etage 100), Fortschritt ohne Überspringen, Belohnung je Etage einmal | `game` (`tower-*`), Migration 034 |
| Rangliste / Collection League | Liga-Deck (Limits je Seltenheit), Fels-Feld, Best-of-3, Saison-Bestenliste, max. 3 gewertete Spiele/Gegner/24 h | `game`, `pvp` |
| Online-Duell (PvP) | Einladungscode oder Zufallsgegner, Live-Züge, Draft-Modus | `pvp` (Realtime) |
| Weltboss-Raid | gemeinsamer Boss, Phasen, Tagesangriffe, Belohnungen ins Postfach; Rotation alle 2 Wochen, aktuell „Herz des Ewigen Winters“ (bis 19.12.), geplant bis 01.08.2027 | `raid` |
| Puzzle-Events | Event „Mondfinsternis“ mit gestaffelten Aufgaben, Editionen | `events` |

### Weitere Funktionen
- Karten: 252 aktive Karten in der Datenbank, 6 Seltenheiten, 6 Klassen, Effekte (u. a. Dominanz, Standhaft,
  Wirbelwind, Kettenübernahme), Editionen mit Rahmen, Kartendesign „Klar“ (weitere Designs für Admin).
- Spielfeld: 4×4 oder „Kristall“ (4×5 ohne Ecken), Gelände (Wald, Lava, Eis, Schatten, Runenfeld, Schlachtfeld),
  39 Arenen (21 aktiv, 15 nur Kampagne, 3 deaktiviert).
- Runen (6 aktiv, z. B. Verdrehung, Glut, Fluch, Nachhall), Runensteine.
- Sammlung, Deck-Editor (20 Karten + Rune), Shop (Booster, Skins, Münzen), Runenschmiede (Schmelzen, Veredeln,
  Wunschkarte, Rahmen), Postfach, Login-Kalender, Tages-/Wochenquests, Erfolge, Titel, Avatare.
- Community: Chat (allgemein/Clan, Melden, Blockieren, Wortfilter), Clans, Clan-Rangliste.
- Konto: Anmeldung mit Spielername, Konto löschen, Datenschutz-Seite, Fehlersammlung (`client_errors`).
- Ton & Musik: Effekt-Töne im Duell, generierte Menü-Musik, Regler „Töne an/aus“ und „Musik an/aus“.
- Admin-Dashboard (nur Admin-Konto): Karten, Balancing, Lauf, Arenen, Spielfeld-Designer, Kartenstil, Kampagne,
  Turm, Raids, Events, Runen, Shop, Quests, Postfach, Login-Kalender, Avatare, Community, Liga, Albtraum,
  Statistik, Fehler.

---

## 4. Supabase-Stand (live, nur gelesen)

- **Migrationen:** 36 Einträge in der Datenbank; deckt alle Repo-Dateien 001–034 ab (034 wurde live in drei
  Teilen eingespielt: `tower_ticket_kind`, `tower`, `tower_content`).
- **Tabellen (public, alle mit RLS):** 38, u. a. `content_docs` (543 Dokumente), `player_saves` (4), `profiles` (4),
  `game_tickets` (188), `game_archive`, `content_backups` (3), `tower_progress`, `tower_rewards`, Raid-, Quest-,
  Puzzle-, Community-, Liga- und Postfach-Tabellen.
- **Inhalte:** cards 252 · arenas 39 · campaign_worlds 7 (alle veröffentlicht, w01–w07) · campaign_missions 61 ·
  campaign_opponents 51 · tower_floors 100 · raids 2 · puzzles 1 · runes 6 · editions 7 · avatars 7 · designs 3 · settings 7.
- **Edge Functions:** 14 aktiv – die 13 aus dem Repo plus `import-images` (alte Einmal-Funktion, nicht im Repo).
- **Cron:** `gridrune-nightly-cleanup` (02:17 UTC täglich) und `gridrune-weekly-backup` (02:43 UTC montags) –
  letzter Lauf 30.11. erfolgreich.
- **Sicherheitshinweise (Supabase Advisor):**
  - 10 Tabellen mit RLS ohne Policy (nur Info – gewollt, Zugriff ausschließlich über Server/Security-Definer).
  - `name_available`, `report_client_error` für `anon` ausführbar, `pvp_ping` für angemeldete (vermutlich gewollt).
  - „Leaked Password Protection“ in Auth ist ausgeschaltet (Einstellung im Supabase-Dashboard).

---

## 5. Offene Aufgaben und mögliche Fehler

### Dokumentation
- README und TESTING.md am 30.11. auf den aktuellen Stand gebracht (Spielmodi, Cloudflare statt Netlify, Lauf abgeschaltet,
  Technik/Supabase, Turm mit 100 Etagen; TESTING.md mit Gesamtstand und Einträgen 13.–25.11.).
- Live-Adresse bestätigt: `gridrune.d-reich91.workers.dev`; die alte Rückfall-Adresse `gridrune.pages.dev` im Code
  wurde am 30.11. ersetzt (`account.ts`, `Online.tsx`, Kommentar in `supabaseBackend.ts`; Engine unverändert).

### Arbeitsweise / Repo
- **Zweig-Hinweis:** `CLAUDE.md` legt `claude/project-card-rush-dev-84c1jl` (+ `main` nachziehen) als Arbeitszweig fest;
  diese Cloud-Sitzung wurde auf `claude/brave-brown-3cmec6` gestartet. Vor dem nächsten Push klären, wohin.
- Repo-Klon ist flach (50 Commits); ältere Historie nur auf GitHub.
- Zweites Repo `cards` ist die ältere Vorgängerfassung (Stand v1.10/1.11) und wird nicht weiterentwickelt.
- Edge Function `import-images` liegt live, aber nicht im Repo – stilllegen oder dokumentieren.

### Technisch
- ~~Haupt-Bundle 672 kB~~ → erledigt 30.11.: Bildschirme laden bei Bedarf (`src/lazyScreen.ts`), Hauptdatei 414 kB.
  Messung (Source-Map, 30.11.): React-DOM 128 kB, eingebaute Kampagne `campaign.ts` 22 kB, App 22 kB, Menü 14 kB,
  Events 12 kB, Quests 11 kB, Kampfregeln 10 kB; eingebaute Karten `cards.ts` nur 7 kB (kein lohnendes Ziel).
  Supabase-Bibliothek (230 kB) liegt bereits in einem eigenen Teil.
- Auth: Schutz vor geleakten Passwörtern aktivieren (Dashboard-Einstellung, kein Code).

### Heller Modus (30.11.)
- Für alle Spieler: „Mehr“ → „Darstellung“: Automatisch (Standard, wie das Handy) / Hell / Dunkel, pro Gerät;
  Links `?hell`, `?hell=aus`, `?hell=auto`. Spielfeld bleibt im hellen Modus dunkel.
  Alle Bildschirme am 30.11. im Browser geprüft (Gast, simuliertes Konto, Admin; siehe TESTING.md). Offen: echtes Gerät,
  Startbild folgt seit 01.12. ebenfalls Hell/Dunkel.

### Ungetestet laut TESTING.md
- Echte Geräte (iPhone/iPad Safari): Wischgesten, PWA-Installation, Layout-Details.
- Community-Chat live mit zwei Konten/Geräten; Konto löschen mit echtem Testkonto; Online-Duell auf zwei echten Geräten.
- Echte Registrierung mit Bestätigungs-E-Mail.
- Erfolge: Zählung aus echten Spielen in allen Modi.
- Balance (KI-Stärke, Kartenwerte) laut BALANCING.md fortlaufend.

### Inhalte / nächste Schritte (aus Verlauf abgeleitet)
- Raid „Zorn des Aschefürsten“ endet am 06.12.2026 – nächster Raid planen.
- Puzzle-Event „Mondfinsternis“ ist das einzige Event.
- Turm, Ton/Musik: Rückmeldung vom echten Gerät steht aus.

---

## 5a. Gesamtcheck vom 04.12.2026

Geprüft: Code (445 Tests, Build, Typen, Abhängigkeiten), Supabase (Sicherheit, Leistung, Zeitpläne, Fehlersammlung,
Funktionsstände), alle Inhalte mit den Prüfungen des Spiels (Karten, Kampagne, Turm, Arenen, Raids, Events, Runen,
Einstellungen), Dokumentation. Ergebnis: technisch stabil, Inhalte ohne Fehler; die offenen Punkte sind vor allem
Planung, Rechtliches und Tests auf echten Geräten.

### Netlify (04.12.)
- Netlify-Guthaben aufgebraucht (Netlify baute bei jedem Push weiter mit, obwohl das Spiel auf Cloudflare läuft).
  Vorbereitet: gridrune.netlify.app wird zur Weiterleitung auf Cloudflare (`netlify.toml`, `netlify-redirect/`).
  **Du:** Netlify-Builds NICHT stoppen, bis die Weiterleitung einmal veröffentlicht ist (nächster Abrechnungszeitraum
  oder „Trigger deploy“); danach dürfen sie aus. Prüfen: gridrune.netlify.app öffnen → landet bei workers.dev.

### Raid-Boss-Rotation (16.12.)
- 16 Bosse raid04–raid19 veröffentlicht (Rotation Feuer → Frost → Schatten → Magier → Krieger → Natur, 3 Runden, bis
  01.08.2027). **Alle gestartet**, wechseln von selbst (Server-Regel `raid` v23). Belohnungen kommen über `inbox` v10
  auch nach dem Wechsel ins Postfach (30 Tage). **Offen:** Boss-Bilder für alle 16 (fügt der Besitzer ein; solange
  Raid-Symbol). Nach dem 01.08.2027 neue Runde anlegen. Am 20.12. mit Konto prüfen: Frost-Belohnungen im Postfach.

### A. Dringend (diese Woche)
- ~~Raid und Event laufen am 06.12. aus~~ → **Nachfolger als Entwurf angelegt (04.12.):** Frost-Raid „Herz des Ewigen
  Winters“ (06.–20.12., 12.000 LP) und Event „Wintersonnenwende“ (07.12.–04.01.). **Beide veröffentlicht, Raid
  gestartet (04.12.)** – erscheinen automatisch (Raid 06.12., Event 07.12., je 00:00 UTC). **Du:** Boss-Bild im Admin
  hochladen (optional Editions-Bilder).
- **Ranglisten-Saisonwechsel November → Dezember** ist noch nie live gelaufen: Er passiert beim nächsten Öffnen der
  Rangliste. Bitte öffnen und prüfen, ob die Saisonbelohnung ins Postfach kommt und die neue Saison startet.

### B. Vor einer öffentlichen Freigabe
- **Impressum fehlt** (nur Datenschutz-Seite vorhanden). Für eine öffentlich erreichbare Website in Deutschland in der
  Regel nötig – rechtlich klären lassen.
- **Echtgeld (Runenstein-Pakete)** ist vorbereitet, aber aus. Vor dem Einschalten: Zahlungsanbieter, AGB,
  Widerrufsbelehrung, Preisangaben – und Booster mit Zufallsinhalt, die indirekt mit Echtgeld bezahlt werden, gelten
  als „Lootboxen“ (Jugendschutz/USK-Kennzeichnung, in manchen Ländern verboten). Rechtlich prüfen lassen.
- **E-Mail-Versand der Anmeldung:** Supabase verschickt mit dem eingebauten Absender nur sehr wenige E-Mails pro Stunde.
  Bei mehr Spielern eigenen SMTP-Dienst eintragen (Supabase → Authentication → SMTP).
- **Supabase-Tarif prüfen:** Im kostenlosen Tarif wird ein Projekt nach einer Woche ohne Nutzung pausiert, und es gibt
  keine herunterladbaren Datenbank-Sicherungen – die Spielstände (`player_saves`) sind nur über Supabase gesichert
  (die wöchentliche Sicherung des Spiels umfasst nur die Inhalte).
- **„Leaked Password Protection“** in Supabase Auth einschalten (Dashboard, ein Schalter).

### C. Inhalte überarbeiten (Admin)
- ~~Zwei Karten heißen „Fluchmotte“~~ → **erledigt 04.12.:** c228 (gewöhnlich, Schwächender Blick) heißt jetzt
  „Dämmermotte“; c04 bleibt „Fluchmotte“. Keine doppelten Kartennamen mehr.
- **33 Karten liegen außerhalb der Werte-Spanne ihrer Seltenheit** (z. B. Goldtitan, Tiefseedrache, Dornendrache, Alba –
  mystisch Σ28 statt 29–32; Speerfeder, Sturmwicht, Ascheratte, Kristallzauberin – gewöhnlich Σ12 statt 13–16). Teils
  gewollt (starke Fähigkeit) – im Admin-Reiter „Balancing“ (⚠️-Markierung) durchsehen.
- **251 von 252 Karten ohne Beschreibung** (Flavor-Text) – optional, wird in der großen Kartenansicht gezeigt.
- ~~Editionen ed02–ed04 ungenutzt~~ → **aufgeräumt 04.12.:** aus der Datenbank entfernt (Kopie:
  `supabase/content/editions-ed02-ed04-entfernt.json`), eingebaute Bilder dazu aus dem Spiel entfernt (gleiche Motive
  liegen als hochgeladene Bilder bei ed05–ed07).
- Einstellungen, die noch auf Standardwerten laufen (nie im Admin gespeichert): Erfolge/Quests, Runensteine/Shop-Angebote,
  Runenschmiede, Albtraum – bewusst so lassen oder einmal prüfen und speichern.

### D. Technik (kann ich umsetzen)
- ~~Service Worker sammelt alte Programmdateien~~ → **erledigt 04.12.:** Der Build trägt die aktuellen Dateien in
  `dist/sw.js` ein, beim Update werden ältere gelöscht (`scripts/sw-asset-list.mjs`).
- **Altlasten – aufgeräumt 04.12.:** `legacy-replit/` (19 MB) gelöscht (bleibt in der Git-Historie). Admin-Reiter „Lauf“
  heißt jetzt „Ranglisten-Karten“ – er steuert die Seltenheit der Karte nach einem Ranglisten-Sieg (war fälschlich als
  wirkungslos notiert). **Bleibt bewusst:** der Lauf-Code (Entscheidung 07.11.: für ein späteres Minispiel; steckt auch in
  der Server-Prüfung). **Noch zu tun (Dashboard):** die abgeschalteten Server-Funktionen `import-images` und `maintenance`
  in Supabase → Edge Functions löschen; danach `supabase/functions/maintenance` aus dem Repo entfernen.
- ~~Entwicklungswerkzeuge veraltet~~ → **erledigt 04.12.:** Vite 6.4.6, Vitest 4.1.12, `npm audit` 0 Lücken.
  Nächster `build:engine` ergibt einen neuen Dateinamen (gleiches Verhalten) → README-Ablauf befolgen.
- ~~Keine automatischen Oberflächen-Tests~~ → **erledigt 04.12.:** `e2e/smoke.spec.ts` läuft bei jedem Push
  (Start, Karten, Shop, Hell/Dunkel, Duell; ohne Supabase); am 04.12. erweitert um Kampagne, Rangliste, Turm.
- Supabase-Hinweise ohne Handlungsbedarf: 10 Tabellen „RLS ohne Policy“ (gewollt, nur Server), 3 öffentliche
  Funktionen (`name_available`, `report_client_error`, `pvp_ping` – gewollt, mit Begrenzung).

### E. Auf echten Geräten testen (nur du kannst das)
- iPhone/iPad (Safari und als App vom Home-Bildschirm): Start, Duell (Wischen, Fächer-Hand), Hell/Dunkel automatisch
  und beim Umstellen des Handys, Töne/Musik (Stummschalter), Startbild.
- Android (falls Spieler es nutzen): dasselbe, plus App-Installation.
- Mit **zwei echten Konten/Geräten:** Online-Duell und Draft, Community-Chat live, Clan gründen/beitreten.
- **Konto löschen** mit einem Testkonto; **Registrierung** mit Bestätigungs-E-Mail und „Passwort vergessen“.
- Raid-Kampf bis zum Ergebnis (neue Überschrift ohne Schatten), Turm-Etage mit Belohnung, Postfach abholen.
- Saisonwechsel der Rangliste (siehe A).

### F. Ohne Befund
Kampagne (7 Welten, 70 Missionen), Turm (100 Etagen, alle mit Gegner-Karte), 10 Ranglisten-Arenen fair, Raids und
Event ohne Prüffehler, alle 252 Karten mit Bild, Runen-Freischaltungen gültig, 33 Avatare mit Bild, Datenschutz-Angaben
ausgefüllt, Fehlersammlung leer (30 Tage), Zeitpläne ohne Fehlschlag, Server-Funktionen auf dem Stand des Repos,
Spiel-Bibliotheken ohne bekannte Sicherheitslücken.

## 6. Befehle

```bash
npm ci                 # Abhängigkeiten
npm run dev            # Entwicklungsserver
npm test               # 445 Tests
npm run build          # Typprüfung + Build nach dist/
npm run build:engine   # Server-Regeln neu bündeln (danach README-Ablauf befolgen)
node scripts/check-layout.cjs   # Layout-Prüfung kleiner Handys (bei laufendem Vite auf Port 4196)
```
