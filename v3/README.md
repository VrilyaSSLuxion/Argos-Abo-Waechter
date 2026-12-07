<p align="center"><img src="public/icon.svg" width="140" alt="Logo"></p>

# Argos Abo-Wächter – v3

**Abos · Rechnungen · Geräte · Ordnung · Schutz**

Übersicht über alle laufenden Abos, automatischen Zahlungen und Geräte: was abgebucht wird,
wann die nächste Zahlung fällig ist, was gekündigt ist und bis wann es noch läuft, über welche
PCs/Handys es läuft und was noch zu erledigen ist.

## Neu in v3

- **Neues Logo** wie bei ABEM Vault und ARGOS-Tracker: goldene Münze mit „ARGOS ABO-WÄCHTER“, innen **A**bos · **R**echnungen · **G**eräte · **O**rdnung · **S**chutz. Programm-Symbol, Setup, Web-App und Seitenleiste.
- **Seite „Über Argos Abo-Wächter“:** Idee, Bedeutung des Namens, Funktionen, Aufbau und Farben des Logos (DE/EN).
- **Knopf „Logos ▾“:** Logo und Hintergrund-Zeichen groß, mit Bedeutung.
- **Hintergrund-Zeichen** (Stein der Weisen) blass unten rechts in allen Seiten – abschaltbar unter Einstellungen → Funktionen.
- **Reiter „Änderungen“** mit allen Versionen.

## Neu in v2 (weiterhin enthalten)

- **Windows-Programm (Exe) wie bei ABEM Vault:** Setup installiert nach `C:\Argos-Abo-Waechter`, mit Desktop-Verknüpfung, Startmenü-Eintrag und `Deinstallieren.exe`. Start per Doppelklick, ohne PowerShell und ohne Browser.
  - Neben dem Programm liegen die Ordner `Daten` (verschlüsselte Tresore) und `Set-Files`. Beide bleiben bei Updates und beim Deinstallieren erhalten.
- **Mehrere Profile:** z. B. „Max Mustermann“ und „Erika“, jedes mit eigenen Daten und eigenem Passwort bzw. eigener PIN. Auswahl auf der Anmeldeseite.
- **Set-Files:** ein Profil als verschlüsselte Datei (`Name_Datum.argos-set`) speichern: im Ordner `Set-Files`, im privaten GitHub-Repo (Ordner `set-files/`) und/oder per Gmail verschicken.
  - Beim Öffnen wählbar: **als eigenes Profil**, **in mein Profil übernehmen** oder **nur ansehen**. Als Einstellung kann es auch immer dasselbe sein.
  - Ohne Passwort bzw. PIN des Set-Files lässt es sich nicht öffnen.
- **Auf Standardeinstellungen zurücksetzen:** Knopf unter Einstellungen → Standardeinstellungen. Daten bleiben, über den Verlauf rückgängig machbar.
- Alles Neue ist abschaltbar (Einstellungen → Funktionen → Set-Files).

## Windows-Programm bauen

Einmalig `npm install`, danach:

```
npm run exe
```

Ist C: zu voll, kann der Bau-Ordner umgestellt werden (PowerShell): `$env:ARGOS_BAU_ORDNER="D:\Argos-Abo-Waechter-Bau"; $env:TEMP="D:\temp"; npm run exe`

Ergebnis: `release/Argos-Abo-Waechter_v3_Setup.exe` (bei vorhandener Datei `_2`, `_3` …). Doppelklick installiert.

- Ins Programm kommen nur `dist/`, `desktop/main.cjs`, `desktop/preload.cjs` und `package.json`. Die privaten Startdaten kommen **nie** hinein, der Bau bricht sonst ab.
- Weitere Befehle: `npm run desktop` startet die Windows-Version ohne Installation (Testdaten in `desktop-daten/`), `npm run symbol` baut das Programm-Symbol neu.
- Technik: Electron (wie ABEM Vault), Installer mit NSIS (wie ABEM Vault, Skript `installer/setup.nsi`).

## Inhalt

- **Übersicht:** Summe pro Monat und Jahr, nächste Zahlungen mit Countdown, Erinnerungen, gekündigte Abos mit Restlaufzeit, Kosten-Statistik mit Ersparnis
- **Abos & Zahlungen:** Tabelle mit allen Feldern. Die Spalte **„PCs/Handys“** ist ein Ausklappmenü mit Häkchen, rechts neben jedem Gerät steht dessen Status. Auf dem Handy wird die Tabelle als Karten angezeigt.
- **Geräte:** Name, Art, SIM-Nummer (als Text, die führende 0 bleibt), Status und Notiz
- **To-dos:** Aufgaben mit Häkchen und optionalem Fälligkeitsdatum
- **Einstellungen:** Sprache DE/EN, jede Zusatzfunktion einzeln an/aus, Erinnerungs-Vorlauf, Gerätestatus-Modus (global oder pro Abo), Dollarkurs, Passwort/PIN, automatische Sperre, GitHub-Sync, Verlauf mit Rückgängig, Export und Import

## Datenschutz – so sind die Daten geschützt

1. Alle Daten werden **im Browser** mit deinem Passwort bzw. deiner PIN verschlüsselt (AES-256-GCM, Schlüssel per PBKDF2 mit 310 000 Runden).
2. Gespeichert wird nur der verschlüsselte Tresor: im Browser des Geräts und, wenn eingerichtet, als Datei in einem **privaten** GitHub-Repo.
3. Die App prüft vor jedem Hochladen, ob das Repo wirklich privat ist. Bei einem öffentlichen Repo wird **nichts** hochgeladen.
4. Der GitHub-Token wird auf jedem Gerät nur verschlüsselt gespeichert.
5. **Passwort/PIN vergessen = Daten weg.** Mach deshalb ab und zu einen Export (Einstellungen → Export & Import).

> ⚠️ Die Datei `data/startdaten.json` und lesbare Exporte enthalten private Daten im Klartext.
> Sie stehen in der `.gitignore` und dürfen **nie** in das öffentliche App-Repo.

## Starten auf dem PC (zum Testen/Entwickeln)

Voraussetzung: Node.js ist installiert (auf dem PC vorhanden).

```powershell
cd "<Projektordner>\Argos-Abo-Waechter\v3"
```

```powershell
npm install
```

```powershell
npm run dev
```

Dann im Browser **http://localhost:5173** öffnen.

### Erster Start

1. Schutz-Art wählen (**Passwort** oder **PIN**) und zweimal eingeben → **Tresor anlegen**.
2. Auf der Übersicht **Datei importieren** klicken und `data/startdaten.json` auswählen.
3. Fertig: Alle 12 Abos, 5 Geräte und 8 To-dos aus der Übergabe sind drin.

## Auf GitHub Pages veröffentlichen (für PC **und** Handy)

Du brauchst **zwei** Repos:

| Repo | Sichtbarkeit | Inhalt |
|---|---|---|
| z. B. `argos-abo-waechter` | öffentlich (für GitHub Pages) | nur der Programmcode (dieser Ordner `Argos-Abo-Waechter`) |
| z. B. `argos-abo-daten` | **privat** | nur die verschlüsselte Datei `tresor.argos.json` (legt die App selbst an) |

### 1. App-Repo anlegen und hochladen

1. Auf github.com ein neues Repo `argos-abo-waechter` anlegen (ohne README).
2. Im Ordner `Argos-Abo-Waechter` (eine Ebene über `v1`):

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git status
```

Prüfe in der Ausgabe von `git status`, dass **keine** `startdaten.json` und keine Export-Datei dabei ist.

```powershell
git commit -m "Argos Abo-Wächter v1"
```

```powershell
git remote add origin https://github.com/VrilyaSSLuxion/Argos-Abo-Waechter.git
```

```powershell
git push -u origin main
```

3. Auf GitHub im Repo: **Settings → Pages → Source: GitHub Actions**.
4. Nach ein bis zwei Minuten läuft die App unter `https://vrilyassluxion.github.io/Argos-Abo-Waechter/`.

### 2. Privates Daten-Repo und Token

1. Neues Repo `argos-abo-daten` anlegen, **Private** wählen und „Add a README file“ anhaken (damit der Branch `main` existiert).
2. Token erstellen: GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
   - Repository access: **Only select repositories** → nur `argos-abo-daten`
   - Permissions → Repository permissions → **Contents: Read and write**
   - Ablaufdatum nach Wunsch (danach einfach einen neuen Token in der App eintragen)
3. In der App (auf dem ersten Gerät): **Einstellungen → Sync mit GitHub** → Konto, Repo, Token eintragen → **Sync-Einstellungen speichern** → **Jetzt abgleichen**.
4. Unter **Funktionen** den **Automatischen Sync** einschalten.

### 3. Weitere Geräte (zweiter PC, Galaxy A11)

1. Die Pages-Adresse öffnen.
2. **„Vorhandene Daten von GitHub laden“** aufklappen → Repo-Angaben, Token und dein Passwort/deine PIN eingeben → **Laden und entsperren**.
3. Auf dem Handy im Chrome-Menü **„Zum Startbildschirm hinzufügen“** wählen. Dann startet die App wie eine normale App.

## Hinweise

- **Verschlüsselung braucht HTTPS oder localhost.** Über `http://192.168…` (z. B. das Handy im WLAN auf den PC zugreifen lassen) verweigert der Browser die Verschlüsselung. Für das Handy deshalb GitHub Pages nutzen.
- **Verlauf:** Jede Änderung wird gespeichert (Standard: die letzten 300). Unter Einstellungen → Verlauf kannst du einzelne Änderungen rückgängig machen oder einen früheren Stand wiederherstellen. Zusätzlich hebt GitHub jede hochgeladene Version als Commit auf.
- **Zwei Geräte ändern gleichzeitig:** Die App merkt das und fragt, welcher Stand gelten soll. Der andere bleibt auf GitHub als Commit erhalten.
- **Passwortwechsel:** Danach auf den anderen Geräten unter „Anderen Tresor laden“ mit dem neuen Passwort neu laden. Der alte lokale Stand bleibt dabei als Sicherungskopie im Browser.
- **Dollarbeträge** werden für die Summen mit dem Kurs aus den Einstellungen umgerechnet (von Hand pflegen).
- **Exporte** bekommen immer einen neuen Dateinamen mit Datum und Uhrzeit, es wird nichts überschrieben.

## Aufbau des Codes (für spätere Versionen)

```
src/
  models/        Datentypen, Standardwerte, Validierung/Migration
  i18n/          de.ts (Referenz), en.ts (muss dieselbe Struktur haben), I18nService
  services/      CryptoService, TresorService (Speichern/Sync), DatenStore (Änderungen + Verlauf),
                 ZahlungsRechner, AuswertungService, ExportService, BenachrichtigungService
    speicher/    SpeicherAdapter (Schnittstelle), LokalerSpeicher, GitHubSpeicher
  controllers/   AppController (verbindet alles), AppKontext (Schnittstelle für Ansichten)
  views/         ein View pro Reiter, Formulare, komponenten/ (Knöpfe, ⓘ, Dialog, PCs/Handys-Menü)
  styles/        main.css (Schwarz · Violett #84329B · Gold)
```

- **Neuer Speicherort** (z. B. für die spätere .exe): neue Klasse, die `SpeicherAdapter` erfüllt.
- **Neue Texte:** in `de.ts` und `en.ts` eintragen. Fehlt ein englischer Text, schlägt `npm run typecheck` fehl.
- **Neue Datenfelder:** nur hinzufügen, nie entfernen. In `DatenValidator` einen Standardwert ergänzen, damit alte Dateien lesbar bleiben.
- **Neue Version:** Ordner `v3` nach `v4` kopieren und dort weiterarbeiten. `v3` bleibt unverändert.

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver auf http://localhost:5173 |
| `npm run typecheck` | Typprüfung (findet auch fehlende Übersetzungen) |
| `npm run build` | Fertige App nach `dist/` bauen |
| `npm run preview` | Gebaute App lokal ansehen |
