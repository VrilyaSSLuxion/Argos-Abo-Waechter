# Wie der Argos Abo-Wächter gebaut wurde

Gebaut von VrilyaSS zusammen mit Claude (Anthropic) in Claude Code, im Stil von ABEM Vault und ARGOS-Tracker.

## Ablauf

1. **Vorgespräch (02.12.2026):** Welche Abos laufen, was kosten sie, bis wann kündigen? Festgelegt wurden Name, Design (Schwarz · Violett #84329B · Gold), Reiter-Menü links wie bei Vault und Tracker, ⓘ-Erklärung an jedem Element, Deutsch/Englisch für **alle** Texte, Daten verschlüsselt und niemals öffentlich.
2. **v1 – Web-App (02.12.2026):** Vite + TypeScript ohne Framework, MVC mit Services. Tresor mit AES-256-GCM, Sync über ein privates GitHub-Repo, Verlauf mit Rückgängig.
3. **v2 – Windows-Programm (02.12.2026):** Electron und NSIS-Setup wie bei ABEM Vault, mehrere Profile, Set-Files (lokal, GitHub, Gmail), Standardeinstellungen zurücksetzen.
4. **v3 – Logo und Über-Seite (07.12.2026):** Drei Logo-Entwürfe nach dem Vorbild von ABEM Vault und ARGOS-Tracker, Vorschau, Auswahl von Entwurf B2 (A·R·G·O·S = Abos · Rechnungen · Geräte · Ordnung · Schutz). Neue Seiten „Über Argos Abo-Wächter“ und „Änderungen“, Knopf „Logos ▾“, abschaltbares Hintergrund-Zeichen. Veröffentlichung auf GitHub mit allen Versionen und Eintrag unter „Windows Tools“ auf vrilyassluxion.github.io.

## Arbeitsregeln

- Nie Dateien löschen oder überschreiben – neue Version = neuer Ordner (`v1`, `v2`, `v3` …).
- Erst Ideen sammeln und eine Vorschau zeigen, gebaut wird erst auf „los“.
- Jede neue Funktion ist abschaltbar; gibt es mehrere sinnvolle Modi, sind alle wählbar.
- Private Daten (Abos, E-Mails, Kontonummern) kommen nie in dieses öffentliche Repository.
