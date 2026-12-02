/**
 * @file Datums- und Zahlungsberechnungen (reine Funktionen, ohne Zustand).
 */
import type { Abo, Betrag, IsoDatum, Rhythmus, ZahlungsPosten } from '../models/typen';

/** Monate pro Rhythmus (0 = nicht wiederkehrend). */
const MONATE: Record<Rhythmus, number> = {
  monatlich: 1,
  vierteljaehrlich: 3,
  halbjaehrlich: 6,
  jaehrlich: 12,
  einmalig: 0,
  keiner: 0,
};

/** Eine berechnete, anstehende Zahlung. */
export interface AnstehendeZahlung {
  abo: Abo;
  posten: ZahlungsPosten;
  datum: IsoDatum;
  tage: number;
}

/**
 * Statische Rechenhilfen.
 */
export class ZahlungsRechner {
  /** @returns Heutiges Datum (lokale Zeit) als ISO `JJJJ-MM-TT`. */
  static heute(): IsoDatum {
    const d = new Date();
    return ZahlungsRechner.iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  /**
   * Baut ein ISO-Datum.
   * @param j - Jahr.
   * @param m - Monat (1–12).
   * @param t - Tag.
   * @returns `JJJJ-MM-TT`.
   */
  static iso(j: number, m: number, t: number): IsoDatum {
    return `${String(j).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`;
  }

  /**
   * Zerlegt ein ISO-Datum.
   * @param datum - `JJJJ-MM-TT`.
   * @returns [Jahr, Monat, Tag].
   */
  static teile(datum: IsoDatum): [number, number, number] {
    const [j = 1970, m = 1, t = 1] = datum.split('-').map(Number);
    return [j, m, t];
  }

  /**
   * Tage von `von` bis `bis` (positiv = Zukunft).
   * @param von - Startdatum.
   * @param bis - Zieldatum.
   * @returns Ganze Tage.
   */
  static tageZwischen(von: IsoDatum, bis: IsoDatum): number {
    const [j1, m1, t1] = ZahlungsRechner.teile(von);
    const [j2, m2, t2] = ZahlungsRechner.teile(bis);
    return Math.round((Date.UTC(j2, m2 - 1, t2) - Date.UTC(j1, m1 - 1, t1)) / 86_400_000);
  }

  /**
   * Addiert Monate zu einem Datum. Der Tag wird am Monatsende gekappt
   * (31.01. + 1 Monat = 28./29.02.), bezieht sich aber immer auf den Ausgangstag,
   * damit sich nichts „verschiebt“.
   * @param datum - Ausgangsdatum.
   * @param monate - Anzahl Monate (auch negativ).
   * @returns Neues Datum.
   */
  static plusMonate(datum: IsoDatum, monate: number): IsoDatum {
    const [j, m, t] = ZahlungsRechner.teile(datum);
    const index = j * 12 + (m - 1) + monate;
    const nj = Math.floor(index / 12);
    const nm = (index % 12) + 1;
    const letzterTag = new Date(Date.UTC(nj, nm, 0)).getUTCDate();
    return ZahlungsRechner.iso(nj, nm, Math.min(t, letzterTag));
  }

  /**
   * Nächste Fälligkeit eines Postens ab heute (vergangene Termine werden weitergerechnet).
   * @param posten - Zahlungsposten.
   * @param heute - Heutiges Datum.
   * @returns Datum oder null, wenn keine Zahlung mehr ansteht.
   */
  static naechsteFaelligkeit(posten: ZahlungsPosten, heute: IsoDatum): IsoDatum | null {
    const start = posten.naechsteZahlung;
    if (!start) return null;
    const schritt = MONATE[posten.rhythmus];
    if (schritt === 0) return start >= heute ? start : null;
    let k = 0;
    let datum = start;
    while (datum < heute && k < 1200) {
      k++;
      datum = ZahlungsRechner.plusMonate(start, k * schritt);
    }
    return datum;
  }

  /**
   * Letzte schon vergangene Fälligkeit eines Postens (falls die gespeicherte
   * „nächste Zahlung“ inzwischen in der Vergangenheit liegt).
   * @param posten - Zahlungsposten.
   * @param heute - Heutiges Datum.
   * @returns Datum oder null.
   */
  static letzteFaelligkeit(posten: ZahlungsPosten, heute: IsoDatum): IsoDatum | null {
    const start = posten.naechsteZahlung;
    if (!start || start >= heute) return null;
    const schritt = MONATE[posten.rhythmus];
    if (schritt === 0) return start;
    const naechste = ZahlungsRechner.naechsteFaelligkeit(posten, heute);
    return naechste ? ZahlungsRechner.plusMonate(naechste, -schritt) : null;
  }

  /**
   * Letzte Zahlung eines Abos: gespeichertes Datum oder – falls neuer – eine
   * inzwischen vergangene berechnete Fälligkeit.
   * @param abo - Abo.
   * @param heute - Heutiges Datum.
   * @returns Datum oder null.
   */
  static letzteZahlung(abo: Abo, heute: IsoDatum): IsoDatum | null {
    let ergebnis = abo.letzteZahlung;
    if (abo.status !== 'laeuft') return ergebnis;
    for (const p of abo.posten) {
      const d = ZahlungsRechner.letzteFaelligkeit(p, heute);
      if (d && (!ergebnis || d > ergebnis)) ergebnis = d;
    }
    return ergebnis;
  }

  /**
   * Nächste Zahlung eines Abos (frühester Posten). Nur bei Status „Läuft“
   * und Kündigungs-Status „läuft“.
   * @param abo - Abo.
   * @param heute - Heutiges Datum.
   * @returns Anstehende Zahlung oder null.
   */
  static naechsteZahlung(abo: Abo, heute: IsoDatum): AnstehendeZahlung | null {
    return ZahlungsRechner.anstehend(abo, heute)[0] ?? null;
  }

  /**
   * Alle anstehenden Zahlungen eines Abos (je Posten die nächste), sortiert.
   * @param abo - Abo.
   * @param heute - Heutiges Datum.
   * @returns Liste.
   */
  static anstehend(abo: Abo, heute: IsoDatum): AnstehendeZahlung[] {
    if (!ZahlungsRechner.buchtAb(abo)) return [];
    const liste: AnstehendeZahlung[] = [];
    for (const posten of abo.posten) {
      const datum = ZahlungsRechner.naechsteFaelligkeit(posten, heute);
      if (datum) liste.push({ abo, posten, datum, tage: ZahlungsRechner.tageZwischen(heute, datum) });
    }
    return liste.sort((a, b) => a.datum.localeCompare(b.datum));
  }

  /**
   * Bucht dieses Abo regelmäßig ab?
   * @param abo - Abo.
   * @returns true bei Status „Läuft“ und nicht gekündigt/beendet.
   */
  static buchtAb(abo: Abo): boolean {
    return abo.status === 'laeuft' && abo.kuendigung.art === 'laeuft';
  }

  /**
   * Monatlicher Anteil eines Postens in seiner Währung.
   * @param posten - Zahlungsposten.
   * @returns Betrag pro Monat (0 bei einmaligen Zahlungen).
   */
  static monatsAnteil(posten: ZahlungsPosten): number {
    const m = MONATE[posten.rhythmus];
    return m === 0 ? 0 : posten.betrag.wert / m;
  }

  /**
   * Rechnet einen Betrag in Euro um.
   * @param betrag - Betrag.
   * @param usdZuEur - Kurs 1 USD = x EUR.
   * @returns Euro-Wert.
   */
  static inEuro(betrag: Betrag, usdZuEur: number): number {
    return betrag.waehrung === 'EUR' ? betrag.wert : betrag.wert * usdZuEur;
  }

  /**
   * €/Monat eines Abos (alle Posten, in Euro umgerechnet). 0, wenn es nicht abbucht.
   * @param abo - Abo.
   * @param usdZuEur - Kurs.
   * @returns Euro pro Monat.
   */
  static euroProMonat(abo: Abo, usdZuEur: number): number {
    if (!ZahlungsRechner.buchtAb(abo)) return 0;
    return abo.posten.reduce(
      (summe, p) => summe + ZahlungsRechner.inEuro({ wert: ZahlungsRechner.monatsAnteil(p), waehrung: p.betrag.waehrung }, usdZuEur),
      0,
    );
  }

  /**
   * Restlaufzeit eines gekündigten Abos in Tagen.
   * @param abo - Abo.
   * @param heute - Heutiges Datum.
   * @returns Tage oder null.
   */
  static restTage(abo: Abo, heute: IsoDatum): number | null {
    if (abo.kuendigung.art !== 'gekuendigt' || !abo.kuendigung.laeuftBis) return null;
    return ZahlungsRechner.tageZwischen(heute, abo.kuendigung.laeuftBis);
  }
}
