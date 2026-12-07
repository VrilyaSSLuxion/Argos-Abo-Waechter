<p align="center"><img src="logo/logo.svg" width="150" alt="Argos-Abo-Wächter-Logo"></p>

<h1 align="center">Argos Abo-Wächter</h1>
<p align="center"><b>Abos · Rechnungen · Geräte · Ordnung · Schutz</b><br>
Behält alle Abos, Kosten und Kündigungsfristen im Blick – verschlüsselt auf dem eigenen PC.</p>

<p align="center">
<a href="https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter/releases/latest"><b>⬇ Setup.exe (neueste Version)</b></a> ·
<a href="https://vrilyassluxion.github.io/Argos-Abo-Waechter/">Web-App öffnen</a> ·
<a href="CHAT-ZUSAMMENFASSUNG.md">Wie es gebaut wurde</a> ·
<a href="GEPLANT.md">Geplant</a> ·
<a href="README.en.md">English</a>
</p>

---

## Was das Programm macht

Mit der Zeit kommen viele Abos zusammen – Trading-Werkzeuge, Cloud-Speicher, Spiele, Software. Jedes verlängert sich an einem anderen Tag, kostet mal in Euro, mal in Dollar und wird über ein anderes Konto bezahlt. Der Argos Abo-Wächter sammelt alles an einem Ort.

- **Abos & Zahlungen:** Preis, Zahlart, Laufzeit, nächste Verlängerung und Kündigungsfrist. Summen pro Monat und Jahr, Ersparnis durch Kündigungen.
- **Erinnerungen** vor Zahlungen, Vertragsenden und fälligen To-dos.
- **Geräte:** PCs, Handys und Tablets mit SIM-Nummer und Zustand – und welches Abo auf welchem Gerät läuft.
- **To-dos** rund um die Abos (z. B. „bis 30.12. kündigen“).
- **Mehrere Profile**, **Set-Files** (lokal, GitHub, Gmail), Export/Import, Verlauf mit Rückgängig.
- **Verschlüsselt** mit AES-256-GCM, Daten nur auf deinem PC. Windows-Programm mit Setup und Web-App fürs Handy. **Deutsch/Englisch**, Design Schwarz · Gold · Violett, jede Zusatzfunktion abschaltbar.

## Der Name

**A**bos · **R**echnungen · **G**eräte · **O**rdnung · **S**chutz – gebildet wie beim [ARGOS-Tracker](https://github.com/VrilyaSSLuxion/ARGOS-Tracker). Argos ist außerdem der hundertäugige Wächter der griechischen Sage, der nie alle Augen zugleich schließt – genau wie der Abo-Wächter, der auf deine Abos aufpasst. Das Symbol stammt aus der ABEM Vault; die Bedeutung von Logo und Farben steht im Programm unter **„Über Argos Abo-Wächter“** und **„Logos ▾“**.

## Vorschau

![Übersicht](vorschau/uebersicht.png)

## Versionen

Alle Versionen bleiben erhalten – jede in ihrem eigenen Ordner (`v1`, `v2`, `v3`) und als Tag im Verlauf. Die Setup-Dateien liegen unter **[Releases](https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter/releases)**.

| Version | Datum | Download | Wichtigste Änderungen |
|---|---|---|---|
| **v3** | 07.12.2026 | [Setup.exe](https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter/releases/tag/v3) | Neues Logo (wie ABEM Vault / ARGOS-Tracker), Seite „Über Argos Abo-Wächter“, Logos ▾, Hintergrund-Zeichen, Reiter „Änderungen“ · [alle](Versionen/v3/AENDERUNGEN_v3.md) |
| v2 | 02.12.2026 | [Setup.exe](https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter/releases/tag/v2) | Windows-Programm mit Setup, mehrere Profile, Set-Files, Standardeinstellungen zurücksetzen · [alle](Versionen/v2/AENDERUNGEN_v2.md) |
| v1 | 02.12.2026 | [Web-App (zip)](https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter/releases/tag/v1) | Erste Version: Web-App mit Abos, Geräten, To-dos, verschlüsselt, DE/EN · [alle](Versionen/v1/AENDERUNGEN_v1.md) |

## Benutzen

1. Unter [Releases](https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter/releases/latest) die Datei `Argos-Abo-Waechter_v3_Setup.exe` herunterladen und doppelklicken.
2. Windows warnt eventuell („Der Computer wurde durch Windows geschützt“), weil das Programm nicht signiert ist: **Weitere Informationen → Trotzdem ausführen**.
3. Das Setup installiert nach `C:\Argos-Abo-Waechter`, mit Desktop-Symbol, Startmenü und `Deinstallieren.exe`.
4. Beim ersten Start Passwort oder PIN festlegen. Eigene Daten: von Hand anlegen oder unter Einstellungen → Export & Import einlesen.

Ohne Installation: die [Web-App](https://vrilyassluxion.github.io/Argos-Abo-Waechter/) im Browser öffnen (auf dem Handy: „Zum Startbildschirm hinzufügen“).

> **Datenschutz:** Deine Abos liegen nur verschlüsselt auf deinem PC (bzw. im Browser). Sie sind **nicht** in der Setup.exe und **nicht** in diesem Repository. Ein Abgleich zwischen Geräten geht nur über ein eigenes **privates** Repo – die App prüft das vor jedem Hochladen.

## Für Entwickler

Windows, Node.js. Im Ordner der gewünschten Version (z. B. `v3`):

```
npm install
npm run dev        Web-App auf http://localhost:5173
npm run desktop    Windows-Version ohne Installation
npm run exe        Setup.exe bauen → release/
```

Aufbau: Vite + TypeScript ohne Framework, MVC mit Services (`src/models`, `src/services`, `src/controllers`, `src/views`), alle Texte in `src/i18n/de.ts` und `en.ts`. Logo: `logo/` (erzeugt mit `python make_logo.py logo.svg "ARGOS ABO-WÄCHTER" "ARGOS ABO-WÄCHTER" "ABOS,RECHNUNGEN,GERÄTE,ORDNUNG,SCHUTZ"` aus der Vault-Vorlage).

Idee: VrilyaSS · umgesetzt mit Claude (Anthropic)
