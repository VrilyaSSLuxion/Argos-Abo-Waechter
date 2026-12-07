/**
 * @file Prüft und vervollständigt geladene/importierte Daten.
 * Fehlende Felder (z. B. aus älteren Versionen) werden mit Standardwerten ergänzt,
 * damit neue App-Versionen alte Dateien immer lesen können.
 */
import { standardEinstellungen, neueId } from './standardwerte';
import {
  SCHEMA_VERSION,
  type Abo,
  type AppDaten,
  type Einstellungen,
  type ExportDatei,
  type Geraet,
  type Todo,
  type TresorInhalt,
  type VerlaufEintrag,
} from './typen';

/** Fehler bei ungültigen Daten. */
export class DatenFehler extends Error {
  constructor(nachricht: string) {
    super(nachricht);
    this.name = 'DatenFehler';
  }
}

type Roh = Record<string, unknown>;

/** Prüft, ob ein Wert ein einfaches Objekt ist. */
function istObjekt(wert: unknown): wert is Roh {
  return typeof wert === 'object' && wert !== null && !Array.isArray(wert);
}

/** Liefert einen String oder den Ersatzwert. */
function str(wert: unknown, ersatz = ''): string {
  return typeof wert === 'string' ? wert : typeof wert === 'number' ? String(wert) : ersatz;
}

/** Liefert eine Zahl oder den Ersatzwert. */
function zahl(wert: unknown, ersatz = 0): number {
  return typeof wert === 'number' && Number.isFinite(wert) ? wert : ersatz;
}

/** Liefert ein ISO-Datum (JJJJ-MM-TT) oder null. */
function datum(wert: unknown): string | null {
  return typeof wert === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(wert) ? wert : null;
}

/** Prüft einen Wert gegen eine Liste erlaubter Werte. */
function auswahl<T extends string>(wert: unknown, erlaubt: readonly T[], ersatz: T): T {
  return typeof wert === 'string' && (erlaubt as readonly string[]).includes(wert) ? (wert as T) : ersatz;
}

/**
 * Statische Hilfsklasse zur Validierung.
 */
export class DatenValidator {
  /**
   * Prüft ein Abo und ergänzt fehlende Felder.
   * @param roh - Unbekannte Rohdaten.
   * @returns Vollständiges Abo.
   */
  static abo(roh: unknown): Abo {
    const r = istObjekt(roh) ? roh : {};
    const k = istObjekt(r.kuendigung) ? r.kuendigung : {};
    const e = istObjekt(r.ersparnisProJahr) ? r.ersparnisProJahr : null;
    return {
      id: str(r.id) || neueId(),
      nr: zahl(r.nr),
      haendler: str(r.haendler),
      beschreibung: str(r.beschreibung),
      status: auswahl(r.status, ['laeuft', 'nichtsAb', 'pruefen', 'gekuendigt'] as const, 'pruefen'),
      posten: (Array.isArray(r.posten) ? r.posten : []).map((p) => {
        const pr = istObjekt(p) ? p : {};
        const b = istObjekt(pr.betrag) ? pr.betrag : {};
        return {
          id: str(pr.id) || neueId(),
          bezeichnung: str(pr.bezeichnung),
          betrag: { wert: zahl(b.wert), waehrung: auswahl(b.waehrung, ['EUR', 'USD'] as const, 'EUR') },
          rhythmus: auswahl(
            pr.rhythmus,
            ['monatlich', 'vierteljaehrlich', 'halbjaehrlich', 'jaehrlich', 'einmalig', 'keiner'] as const,
            'monatlich',
          ),
          naechsteZahlung: datum(pr.naechsteZahlung),
        };
      }),
      betragText: str(r.betragText),
      letzteZahlung: datum(r.letzteZahlung),
      naechsteZahlungText: str(r.naechsteZahlungText),
      kuendigung: {
        art: auswahl(k.art, ['laeuft', 'gekuendigt', 'beendet'] as const, 'laeuft'),
        gekuendigtAm: datum(k.gekuendigtAm),
        laeuftBis: datum(k.laeuftBis),
      },
      ersparnisProJahr: e
        ? { wert: zahl(e.wert), waehrung: auswahl(e.waehrung, ['EUR', 'USD'] as const, 'EUR') }
        : null,
      zahlungsquelle: str(r.zahlungsquelle),
      account: str(r.account),
      abrechnungsnr: str(r.abrechnungsnr),
      geraete: (Array.isArray(r.geraete) ? r.geraete : []).filter(istObjekt).map((g) => ({
        geraetId: str(g.geraetId),
        status:
          g.status === null || g.status === undefined
            ? null
            : auswahl(g.status, ['inBenutzung', 'kaputt', 'ausgemustert', 'unbekannt'] as const, 'unbekannt'),
      })),
      hinweis: str(r.hinweis),
    };
  }

  /**
   * Prüft ein Gerät.
   * @param roh - Rohdaten.
   * @returns Vollständiges Gerät.
   */
  static geraet(roh: unknown): Geraet {
    const r = istObjekt(roh) ? roh : {};
    return {
      id: str(r.id) || neueId(),
      name: str(r.name),
      art: auswahl(r.art, ['pc', 'handy', 'tablet'] as const, 'handy'),
      simNummer: str(r.simNummer),
      status: auswahl(r.status, ['inBenutzung', 'kaputt', 'ausgemustert', 'unbekannt'] as const, 'unbekannt'),
      notiz: str(r.notiz),
    };
  }

  /**
   * Prüft ein To-do.
   * @param roh - Rohdaten.
   * @returns Vollständiges To-do.
   */
  static todo(roh: unknown): Todo {
    const r = istObjekt(roh) ? roh : {};
    return {
      id: str(r.id) || neueId(),
      nr: zahl(r.nr),
      aufgabe: str(r.aufgabe),
      details: str(r.details),
      erledigt: r.erledigt === true,
      faelligAm: datum(r.faelligAm),
      erledigtAm: datum(r.erledigtAm),
    };
  }

  /**
   * Prüft Einstellungen; fehlende Werte kommen aus den Standardwerten.
   * @param roh - Rohdaten.
   * @returns Vollständige Einstellungen.
   */
  static einstellungen(roh: unknown): Einstellungen {
    const s = standardEinstellungen();
    const r = istObjekt(roh) ? roh : {};
    const f = istObjekt(r.funktionen) ? r.funktionen : {};
    const bool = (wert: unknown, ersatz: boolean): boolean => (typeof wert === 'boolean' ? wert : ersatz);
    return {
      sprache: auswahl(r.sprache, ['de', 'en'] as const, s.sprache),
      funktionen: {
        erinnerungen: bool(f.erinnerungen, s.funktionen.erinnerungen),
        verlauf: bool(f.verlauf, s.funktionen.verlauf),
        kuendigungsStatus: bool(f.kuendigungsStatus, s.funktionen.kuendigungsStatus),
        statistik: bool(f.statistik, s.funktionen.statistik),
        benachrichtigungen: bool(f.benachrichtigungen, s.funktionen.benachrichtigungen),
        autoSync: bool(f.autoSync, s.funktionen.autoSync),
        setFiles: bool(f.setFiles, s.funktionen.setFiles),
        hintergrundZeichen: bool(f.hintergrundZeichen, s.funktionen.hintergrundZeichen),
      },
      erinnerungVorlaufTage: Math.max(0, Math.round(zahl(r.erinnerungVorlaufTage, s.erinnerungVorlaufTage))),
      verlaufMaxEintraege: Math.max(10, Math.round(zahl(r.verlaufMaxEintraege, s.verlaufMaxEintraege))),
      geraeteStatusModus: auswahl(r.geraeteStatusModus, ['global', 'proAbo'] as const, s.geraeteStatusModus),
      usdZuEurKurs: zahl(r.usdZuEurKurs, s.usdZuEurKurs) > 0 ? zahl(r.usdZuEurKurs, s.usdZuEurKurs) : s.usdZuEurKurs,
      autoSperreMinuten: Math.max(0, Math.round(zahl(r.autoSperreMinuten, s.autoSperreMinuten))),
      setFileLademodus: auswahl(r.setFileLademodus, ['fragen', 'profil', 'uebernehmen', 'ansehen'] as const, s.setFileLademodus),
    };
  }

  /**
   * Prüft einen kompletten Datenbestand.
   * @param roh - Rohdaten.
   * @returns Gültige AppDaten.
   * @throws DatenFehler, wenn es offensichtlich keine Abo-Wächter-Daten sind.
   */
  static appDaten(roh: unknown): AppDaten {
    if (!istObjekt(roh) || !Array.isArray(roh.abos)) {
      throw new DatenFehler('Keine gültigen Abo-Wächter-Daten (Liste „abos“ fehlt).');
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      geaendertAm: str(roh.geaendertAm) || new Date().toISOString(),
      abos: roh.abos.map((a) => DatenValidator.abo(a)),
      geraete: (Array.isArray(roh.geraete) ? roh.geraete : []).map((g) => DatenValidator.geraet(g)),
      todos: (Array.isArray(roh.todos) ? roh.todos : []).map((t) => DatenValidator.todo(t)),
      einstellungen: DatenValidator.einstellungen(roh.einstellungen),
    };
  }

  /**
   * Prüft die Verlaufsliste (ungültige Einträge werden verworfen).
   * @param roh - Rohdaten.
   * @returns Gültige Verlaufseinträge.
   */
  static verlauf(roh: unknown): VerlaufEintrag[] {
    if (!Array.isArray(roh)) return [];
    return roh.filter(istObjekt).map((v) => ({
      id: str(v.id) || neueId(),
      zeitpunkt: str(v.zeitpunkt) || new Date().toISOString(),
      bereich: auswahl(v.bereich, ['abo', 'geraet', 'todo', 'einstellungen', 'alles'] as const, 'alles'),
      aktion: auswahl(
        v.aktion,
        ['angelegt', 'geaendert', 'geloescht', 'importiert', 'wiederhergestellt'] as const,
        'geaendert',
      ),
      objektId: str(v.objektId),
      titel: str(v.titel),
      vorher: v.vorher ?? null,
      nachher: v.nachher ?? null,
    }));
  }

  /**
   * Liest Tresor-Inhalt oder Export-Datei (beide Formate werden akzeptiert).
   * @param roh - Geparstes JSON.
   * @returns Gültiger Tresor-Inhalt.
   */
  static tresorInhalt(roh: unknown): TresorInhalt {
    if (istObjekt(roh) && istObjekt(roh.daten)) {
      return { daten: DatenValidator.appDaten(roh.daten), verlauf: DatenValidator.verlauf(roh.verlauf) };
    }
    // Nur AppDaten ohne Hülle
    return { daten: DatenValidator.appDaten(roh), verlauf: [] };
  }

  /**
   * Prüft, ob ein Objekt eine Export-Datei ist.
   * @param roh - Geparstes JSON.
   * @returns true bei Export-Format.
   */
  static istExportDatei(roh: unknown): roh is ExportDatei {
    return istObjekt(roh) && roh.format === 'argos-abo-waechter-export';
  }
}
