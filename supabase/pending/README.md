# Vorbereitete, noch NICHT veröffentlichte Server-Änderungen

## raid-current-rotation.patch (16.12.2026)

Änderung an `supabase/functions/raid/index.ts`, Funktion `current()`: welcher Raid Spielern gezeigt wird.

- Heute (veröffentlicht): 1. der gerade angreifbare Raid, sonst 2. der mit dem **neuesten** Startdatum.
- Neu: 1. der gerade angreifbare, sonst 2. der zuletzt **begonnene** (z. B. vorzeitig besiegt – bleibt sichtbar, bis der
  nächste beginnt), sonst 3. der **nächste** kommende.

Warum: Mit der heutigen Regel darf immer nur der jeweils nächste Boss der Rotation gestartet sein – sonst würde nach
einem vorzeitigen Sieg der am weitesten entfernte Boss (Monate später) angezeigt. Mit der neuen Regel können alle Bosse
der Rotation (`supabase/content/raid-rotation/`) auf einmal gestartet werden und erscheinen von selbst nacheinander.

Einspielen (nach Freigabe durch den Besitzer):
1. `git apply supabase/pending/raid-current-rotation.patch`
2. Funktion `raid` veröffentlichen (Engine unverändert, nur index.ts), kurz prüfen: ohne Anmeldung `{"error":"not_signed_in"}`.
3. Patch-Datei löschen, committen.
