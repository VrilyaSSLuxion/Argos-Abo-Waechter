/**
 * @file Auswertungen für die Übersicht: Kosten-Statistik und Erinnerungen.
 */
import type { Abo, AboStatus, AppDaten, IsoDatum, Waehrung } from '../models/typen';
import { ZahlungsRechner, type AnstehendeZahlung } from './ZahlungsRechner';

/** Kosten-Statistik. */
export interface Statistik {
  /** Euro pro Monat (laufende Abos). */
  monatlich: number;
  /** Euro pro Jahr. */
  jaehrlich: number;
  /** Anzahl laufender (abbuchender) Abos. */
  laufend: number;
  /** Anzahl gekündigter/beendeter Abos. */
  gekuendigt: number;
  /** Ersparnis pro Jahr je Währung. */
  ersparnis: Partial<Record<Waehrung, number>>;
  /** Ersparnis gesamt in Euro (umgerechnet). */
  ersparnisEuro: number;
  /** Einträge je Status. */
  nachStatus: Record<AboStatus, number>;
  /** Offene To-dos. */
  offeneTodos: number;
}

/** Art einer Erinnerung. */
export type ErinnerungsArt = 'zahlung' | 'vertragsende' | 'todo';

/** Eine Erinnerung. */
export interface Erinnerung {
  art: ErinnerungsArt;
  datum: IsoDatum;
  tage: number;
  /** Haupttext (Händler oder Aufgabe). */
  titel: string;
  /** Zusatz (z. B. Posten-Bezeichnung). */
  zusatz: string;
  /** Betrag als Text-Basis (nur bei Zahlungen). */
  zahlung: AnstehendeZahlung | null;
}

/**
 * Berechnet Statistik und Erinnerungen.
 */
export class AuswertungService {
  /**
   * Kosten-Statistik.
   * @param daten - Alle Daten.
   * @returns Statistik.
   */
  statistik(daten: AppDaten): Statistik {
    const kurs = daten.einstellungen.usdZuEurKurs;
    const monatlich = daten.abos.reduce((s, a) => s + ZahlungsRechner.euroProMonat(a, kurs), 0);
    const ersparnis: Partial<Record<Waehrung, number>> = {};
    let ersparnisEuro = 0;
    const nachStatus: Record<AboStatus, number> = { laeuft: 0, nichtsAb: 0, pruefen: 0, gekuendigt: 0 };
    let gekuendigt = 0;
    for (const abo of daten.abos) {
      nachStatus[abo.status]++;
      if (this.istGekuendigt(abo)) {
        gekuendigt++;
        if (abo.ersparnisProJahr) {
          const w = abo.ersparnisProJahr.waehrung;
          ersparnis[w] = (ersparnis[w] ?? 0) + abo.ersparnisProJahr.wert;
          ersparnisEuro += ZahlungsRechner.inEuro(abo.ersparnisProJahr, kurs);
        }
      }
    }
    return {
      monatlich: Math.round(monatlich * 100) / 100,
      jaehrlich: Math.round(monatlich * 12 * 100) / 100,
      laufend: daten.abos.filter((a) => ZahlungsRechner.buchtAb(a)).length,
      gekuendigt,
      ersparnis,
      ersparnisEuro,
      nachStatus,
      offeneTodos: daten.todos.filter((t) => !t.erledigt).length,
    };
  }

  /**
   * Ist ein Abo gekündigt oder beendet?
   * @param abo - Abo.
   * @returns true, wenn gekündigt.
   */
  istGekuendigt(abo: Abo): boolean {
    return abo.status === 'gekuendigt' || abo.kuendigung.art !== 'laeuft';
  }

  /**
   * Alle anstehenden Zahlungen (alle Abos), sortiert.
   * @param daten - Daten.
   * @param heute - Heute.
   * @param anzahl - Maximale Anzahl.
   * @returns Liste.
   */
  naechsteZahlungen(daten: AppDaten, heute: IsoDatum, anzahl = 8): AnstehendeZahlung[] {
    return daten.abos
      .flatMap((a) => ZahlungsRechner.anstehend(a, heute))
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .slice(0, anzahl);
  }

  /**
   * Erinnerungen innerhalb des Vorlaufs: Zahlungen, Vertragsenden, fällige To-dos
   * (überfällige To-dos werden immer gezeigt).
   * @param daten - Daten.
   * @param heute - Heute.
   * @returns Sortierte Erinnerungen.
   */
  erinnerungen(daten: AppDaten, heute: IsoDatum): Erinnerung[] {
    const vorlauf = daten.einstellungen.erinnerungVorlaufTage;
    const liste: Erinnerung[] = [];
    for (const abo of daten.abos) {
      for (const z of ZahlungsRechner.anstehend(abo, heute)) {
        if (z.tage <= vorlauf) {
          liste.push({ art: 'zahlung', datum: z.datum, tage: z.tage, titel: abo.haendler, zusatz: z.posten.bezeichnung, zahlung: z });
        }
      }
      const bis = abo.kuendigung.laeuftBis;
      if (abo.kuendigung.art === 'gekuendigt' && bis) {
        const tage = ZahlungsRechner.tageZwischen(heute, bis);
        if (tage >= 0 && tage <= vorlauf) {
          liste.push({ art: 'vertragsende', datum: bis, tage, titel: abo.haendler, zusatz: abo.beschreibung, zahlung: null });
        }
      }
    }
    for (const t of daten.todos) {
      if (t.erledigt || !t.faelligAm) continue;
      const tage = ZahlungsRechner.tageZwischen(heute, t.faelligAm);
      if (tage <= vorlauf) liste.push({ art: 'todo', datum: t.faelligAm, tage, titel: t.aufgabe, zusatz: '', zahlung: null });
    }
    return liste.sort((a, b) => a.datum.localeCompare(b.datum));
  }

  /**
   * Gekündigte Abos mit Restlaufzeit, nach Enddatum sortiert.
   * @param daten - Daten.
   * @param heute - Heute.
   * @returns Liste mit Resttagen (null = unbekannt).
   */
  kuendigungen(daten: AppDaten, heute: IsoDatum): { abo: Abo; rest: number | null }[] {
    return daten.abos
      .filter((a) => this.istGekuendigt(a))
      .map((abo) => ({ abo, rest: ZahlungsRechner.restTage(abo, heute) }))
      .sort((a, b) => (a.abo.kuendigung.laeuftBis ?? '9999').localeCompare(b.abo.kuendigung.laeuftBis ?? '9999'));
  }
}
