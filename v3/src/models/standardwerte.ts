/**
 * @file Standardwerte und Fabrikfunktionen für neue, leere Objekte.
 */
import {
  SCHEMA_VERSION,
  type Abo,
  type AppDaten,
  type Einstellungen,
  type Geraet,
  type Todo,
  type ZahlungsPosten,
} from './typen';

/**
 * Erzeugt eine eindeutige ID.
 * @returns Zufällige ID (UUID, falls verfügbar).
 */
export function neueId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Standard-Einstellungen. Neue Funktionen sind standardmäßig an,
 * nur Browser-Benachrichtigungen und Auto-Sync sind aus (brauchen erst Einrichtung).
 * @returns Neues Einstellungsobjekt.
 */
export function standardEinstellungen(): Einstellungen {
  return {
    sprache: 'de',
    funktionen: {
      erinnerungen: true,
      verlauf: true,
      kuendigungsStatus: true,
      statistik: true,
      benachrichtigungen: false,
      autoSync: false,
      setFiles: true,
      hintergrundZeichen: true,
    },
    erinnerungVorlaufTage: 7,
    verlaufMaxEintraege: 300,
    geraeteStatusModus: 'global',
    usdZuEurKurs: 0.92,
    autoSperreMinuten: 15,
    setFileLademodus: 'fragen',
  };
}

/**
 * Leerer Datenbestand.
 * @returns Neue, leere AppDaten.
 */
export function leereDaten(): AppDaten {
  return {
    schemaVersion: SCHEMA_VERSION,
    geaendertAm: new Date().toISOString(),
    abos: [],
    geraete: [],
    todos: [],
    einstellungen: standardEinstellungen(),
  };
}

/**
 * Neuer, leerer Zahlungsposten.
 * @returns Posten mit 0 € monatlich.
 */
export function neuerPosten(): ZahlungsPosten {
  return {
    id: neueId(),
    bezeichnung: '',
    betrag: { wert: 0, waehrung: 'EUR' },
    rhythmus: 'monatlich',
    naechsteZahlung: null,
  };
}

/**
 * Neues, leeres Abo.
 * @param nr - Laufende Nummer.
 * @returns Abo mit Standardwerten.
 */
export function neuesAbo(nr: number): Abo {
  return {
    id: neueId(),
    nr,
    haendler: '',
    beschreibung: '',
    status: 'laeuft',
    posten: [],
    betragText: '',
    letzteZahlung: null,
    naechsteZahlungText: '',
    kuendigung: { art: 'laeuft', gekuendigtAm: null, laeuftBis: null },
    ersparnisProJahr: null,
    zahlungsquelle: '',
    account: '',
    abrechnungsnr: '',
    geraete: [],
    hinweis: '',
  };
}

/**
 * Neues, leeres Gerät.
 * @returns Gerät mit Status „In Benutzung“.
 */
export function neuesGeraet(): Geraet {
  return { id: neueId(), name: '', art: 'handy', simNummer: '', status: 'inBenutzung', notiz: '' };
}

/**
 * Neues, leeres To-do.
 * @param nr - Laufende Nummer.
 * @returns Offenes To-do.
 */
export function neuesTodo(nr: number): Todo {
  return { id: neueId(), nr, aufgabe: '', details: '', erledigt: false, faelligAm: null, erledigtAm: null };
}
