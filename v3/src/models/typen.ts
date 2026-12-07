/**
 * @file Zentrale, streng typisierte Datenmodelle des Argos Abo-Wächters.
 *
 * Regeln für Erweiterungen (Rückwärtskompatibilität):
 *  - Felder nie entfernen oder umbenennen, nur neue (optionale) Felder hinzufügen.
 *  - Bei Strukturänderungen `SCHEMA_VERSION` erhöhen und im `DatenValidator`
 *    eine Migration von der alten Version ergänzen.
 */

/** Aktuelle Version des gespeicherten Datenformats. */
export const SCHEMA_VERSION = 1 as const;

/** Datum im ISO-Format `JJJJ-MM-TT` (ohne Uhrzeit, ohne Zeitzone). */
export type IsoDatum = string;

/** Zeitpunkt im ISO-Format mit Uhrzeit (z. B. `2026-12-02T14:30:00.000Z`). */
export type IsoZeitpunkt = string;

/** Unterstützte Währungen. */
export type Waehrung = 'EUR' | 'USD';

/** Zahlungsrhythmus eines Zahlungspostens. */
export type Rhythmus = 'monatlich' | 'vierteljaehrlich' | 'halbjaehrlich' | 'jaehrlich' | 'einmalig' | 'keiner';

/** Status eines Abos (farbig in der Liste). */
export type AboStatus = 'laeuft' | 'nichtsAb' | 'pruefen' | 'gekuendigt';

/** Kündigungs-Status: läuft normal weiter / gekündigt bis Datum / komplett beendet. */
export type KuendigungsArt = 'laeuft' | 'gekuendigt' | 'beendet';

/** Zustand eines Geräts. */
export type GeraeteStatus = 'inBenutzung' | 'kaputt' | 'ausgemustert' | 'unbekannt';

/** Geräteart. */
export type GeraeteArt = 'pc' | 'handy' | 'tablet';

/** Oberflächensprache. */
export type Sprache = 'de' | 'en';

/** Art des Zugangsschutzes (beide verschlüsseln die Daten). */
export type SchutzModus = 'passwort' | 'pin';

/**
 * Wo der Gerätestatus im „PCs/Handys“-Menü gespeichert wird:
 *  - `global`: Status gehört zum Gerät (Änderung wirkt überall).
 *  - `proAbo`: jedes Abo merkt sich einen eigenen Status pro Gerät.
 */
export type GeraeteStatusModus = 'global' | 'proAbo';

/** Ein Geldbetrag mit Währung. */
export interface Betrag {
  /** Betrag als Zahl (z. B. 2.99). */
  wert: number;
  /** Währung des Betrags. */
  waehrung: Waehrung;
}

/**
 * Ein einzelner regelmäßiger Zahlungsposten eines Abos.
 * Ein Abo kann mehrere Posten haben (z. B. Apple 2: 0,99 € am 4. + 7,99 € am 30.).
 */
export interface ZahlungsPosten {
  id: string;
  /** Kurze Bezeichnung, z. B. „iCloud“. */
  bezeichnung: string;
  betrag: Betrag;
  rhythmus: Rhythmus;
  /** Nächste bekannte Fälligkeit; die App rechnet vergangene Termine automatisch weiter. */
  naechsteZahlung: IsoDatum | null;
}

/** Kündigungsinformationen eines Abos. */
export interface Kuendigung {
  art: KuendigungsArt;
  /** Tag, an dem gekündigt wurde. */
  gekuendigtAm: IsoDatum | null;
  /** Bis wann das Abo trotz Kündigung noch läuft. */
  laeuftBis: IsoDatum | null;
}

/** Zuordnung eines Geräts zu einem Abo (Mehrfachauswahl im „PCs/Handys“-Menü). */
export interface GeraeteZuordnung {
  geraetId: string;
  /** Nur im Modus `proAbo` genutzt; `null` = Status des Geräts übernehmen. */
  status: GeraeteStatus | null;
}

/** Ein Abo bzw. eine automatische Zahlung. */
export interface Abo {
  id: string;
  /** Laufende Nummer (wie in der bisherigen Tabelle). */
  nr: number;
  /** Händlername, wie er in PayPal steht. */
  haendler: string;
  /** Was es ist. */
  beschreibung: string;
  status: AboStatus;
  /** Regelmäßige Zahlungen (für Berechnung von €/Monat und nächster Zahlung). */
  posten: ZahlungsPosten[];
  /** Freitext „Betrag & Rhythmus“ (z. B. „2,99 € monatlich (um den 9.)“). */
  betragText: string;
  letzteZahlung: IsoDatum | null;
  /** Freitext, falls keine Posten berechenbar sind (z. B. „keine (nur bei Aufladung)“). */
  naechsteZahlungText: string;
  kuendigung: Kuendigung;
  /** Ersparnis pro Jahr durch die Kündigung (für die Kosten-Statistik). */
  ersparnisProJahr: Betrag | null;
  /** Zahlungsquelle, z. B. „PayPal“, „Mastercard ••6213“. */
  zahlungsquelle: string;
  /** Account bzw. E-Mail. */
  account: string;
  /** PayPal-Abrechnungsnummer. */
  abrechnungsnr: string;
  /** Zugeordnete PCs/Handys. */
  geraete: GeraeteZuordnung[];
  hinweis: string;
}

/** Ein PC, Handy oder Tablet. */
export interface Geraet {
  id: string;
  name: string;
  art: GeraeteArt;
  /** Als Text gespeichert, damit führende Nullen erhalten bleiben. */
  simNummer: string;
  status: GeraeteStatus;
  notiz: string;
}

/** Eine Aufgabe. */
export interface Todo {
  id: string;
  nr: number;
  aufgabe: string;
  details: string;
  erledigt: boolean;
  faelligAm: IsoDatum | null;
  erledigtAm: IsoDatum | null;
}

/** Einzeln abschaltbare Funktionen. */
export interface Funktionen {
  /** Erinnerungen vor Zahlungen, Vertragsenden und To-do-Fälligkeiten. */
  erinnerungen: boolean;
  /** Verlauf: jede Änderung wird gespeichert und ist wiederherstellbar. */
  verlauf: boolean;
  /** Kündigungs-Status mit Restlaufzeit anzeigen. */
  kuendigungsStatus: boolean;
  /** Kosten-Statistik auf der Übersicht. */
  statistik: boolean;
  /** Browser-Benachrichtigungen für Erinnerungen. */
  benachrichtigungen: boolean;
  /** Automatischer Abgleich mit dem privaten GitHub-Repo. */
  autoSync: boolean;
  /** Set-Files: Profile als verschlüsselte Datei speichern und laden. */
  setFiles: boolean;
  /** v3: blasses Hintergrund-Zeichen (Stein der Weisen) unten rechts in allen Seiten. */
  hintergrundZeichen: boolean;
}

/** Was beim Öffnen eines fremden Set-Files passiert. */
export type SetFileLademodus = 'fragen' | 'profil' | 'uebernehmen' | 'ansehen';

/** Alle Einstellungen (werden mit den Daten synchronisiert). */
export interface Einstellungen {
  sprache: Sprache;
  funktionen: Funktionen;
  /** Wie viele Tage vorher erinnert wird. */
  erinnerungVorlaufTage: number;
  /** Maximale Anzahl Verlaufseinträge (älteste fallen weg). */
  verlaufMaxEintraege: number;
  geraeteStatusModus: GeraeteStatusModus;
  /** Umrechnungskurs 1 USD = x EUR (nur für Summen; von Hand pflegen). */
  usdZuEurKurs: number;
  /** Automatisch sperren nach x Minuten ohne Bedienung (0 = aus). */
  autoSperreMinuten: number;
  /** Verhalten beim Öffnen eines Set-Files. */
  setFileLademodus: SetFileLademodus;
}

/** Die eigentlichen Nutzdaten. */
export interface AppDaten {
  schemaVersion: typeof SCHEMA_VERSION;
  /** Letzte Änderung (für den Abgleich zwischen Geräten). */
  geaendertAm: IsoZeitpunkt;
  abos: Abo[];
  geraete: Geraet[];
  todos: Todo[];
  einstellungen: Einstellungen;
}

/** Bereich, den ein Verlaufseintrag betrifft. */
export type VerlaufBereich = 'abo' | 'geraet' | 'todo' | 'einstellungen' | 'alles';

/** Art der Änderung. */
export type VerlaufAktion = 'angelegt' | 'geaendert' | 'geloescht' | 'importiert' | 'wiederhergestellt';

/**
 * Ein Verlaufseintrag. Speichert den Zustand des betroffenen Objekts vor und nach
 * der Änderung, damit jede Änderung rückgängig gemacht werden kann.
 */
export interface VerlaufEintrag {
  id: string;
  zeitpunkt: IsoZeitpunkt;
  bereich: VerlaufBereich;
  aktion: VerlaufAktion;
  /** ID des Objekts (leer bei `einstellungen`/`alles`). */
  objektId: string;
  /** Lesbarer Titel (z. B. Händlername), damit die Liste verständlich ist. */
  titel: string;
  /** Zustand vorher (`null` = existierte nicht). */
  vorher: unknown;
  /** Zustand nachher (`null` = gelöscht). */
  nachher: unknown;
}

/** Inhalt des verschlüsselten Tresors: Daten + Verlauf. */
export interface TresorInhalt {
  daten: AppDaten;
  verlauf: VerlaufEintrag[];
}

/** Format einer unverschlüsselten Export-/Import-Datei. */
export interface ExportDatei {
  format: 'argos-abo-waechter-export';
  version: 1;
  exportiertAm: IsoZeitpunkt;
  daten: AppDaten;
  verlauf: VerlaufEintrag[];
}
