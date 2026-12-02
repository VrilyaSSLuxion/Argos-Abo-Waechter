/**
 * @file Sprachdienst: liefert die Texte der aktuellen Sprache und formatiert
 * Beträge und Datumsangaben passend zur Sprache.
 */
import type { Betrag, IsoDatum, Sprache } from '../models/typen';
import { de, type Texte } from './de';
import { en } from './en';
import { EventBus } from '../services/EventBus';

/** Schlüssel im localStorage, damit die Sprache schon vor dem Entsperren bekannt ist. */
const SPRACH_SCHLUESSEL = 'argos-abo.sprache';

/** Alle verfügbaren Sprachen. */
const SPRACHEN: Record<Sprache, Texte> = { de, en };

/** Ereignisse des Sprachdienstes. */
export interface I18nEreignisse {
  spracheGeaendert: Sprache;
}

/**
 * Verwaltet die aktive Sprache.
 */
export class I18nService extends EventBus<I18nEreignisse> {
  private sprache: Sprache;

  constructor() {
    super();
    const gespeichert = localStorage.getItem(SPRACH_SCHLUESSEL);
    this.sprache = gespeichert === 'en' ? 'en' : 'de';
    document.documentElement.lang = this.sprache;
  }

  /** @returns Die aktive Sprache. */
  get aktiv(): Sprache {
    return this.sprache;
  }

  /** @returns Alle Texte der aktiven Sprache (typisiert). */
  get t(): Texte {
    return SPRACHEN[this.sprache];
  }

  /**
   * Wechselt die Sprache und benachrichtigt alle Zuhörer.
   * @param sprache - Neue Sprache.
   */
  setzen(sprache: Sprache): void {
    if (sprache === this.sprache) return;
    this.sprache = sprache;
    localStorage.setItem(SPRACH_SCHLUESSEL, sprache);
    document.documentElement.lang = sprache;
    this.senden('spracheGeaendert', sprache);
  }

  /**
   * Ersetzt Platzhalter `{name}` in einem Text.
   * @param text - Text mit Platzhaltern.
   * @param werte - Werte für die Platzhalter.
   * @returns Fertiger Text.
   */
  f(text: string, werte: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (ganz, name: string) => (name in werte ? String(werte[name]) : ganz));
  }

  /** @returns Locale-Kennung für Intl (de-DE bzw. en-GB). */
  private get locale(): string {
    return this.sprache === 'de' ? 'de-DE' : 'en-GB';
  }

  /**
   * Formatiert einen Betrag.
   * @param betrag - Betrag mit Währung.
   * @returns z. B. „2,99 €“ bzw. „€2.99“.
   */
  betrag(betrag: Betrag): string {
    return new Intl.NumberFormat(this.locale, { style: 'currency', currency: betrag.waehrung }).format(betrag.wert);
  }

  /**
   * Formatiert ein ISO-Datum.
   * @param datum - Datum `JJJJ-MM-TT` oder null.
   * @returns z. B. „09.12.2026“ bzw. „09/12/2026“, oder „–“.
   */
  datum(datum: IsoDatum | null): string {
    if (!datum) return '–';
    const [j, m, t] = datum.split('-').map(Number);
    if (j === undefined || m === undefined || t === undefined) return datum;
    return new Intl.DateTimeFormat(this.locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
      new Date(j, m - 1, t),
    );
  }

  /**
   * Formatiert einen Zeitpunkt mit Uhrzeit.
   * @param iso - ISO-Zeitpunkt.
   * @returns z. B. „02.12.2026, 14:30“.
   */
  zeitpunkt(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(this.locale, { dateStyle: 'short', timeStyle: 'short' }).format(d);
  }

  /**
   * Relativer Countdown in Worten.
   * @param tage - Tage bis zum Termin (negativ = vergangen).
   * @returns z. B. „heute“, „morgen“, „in 7 Tagen“.
   */
  countdown(tage: number): string {
    const a = this.t.allgemein;
    if (tage === 0) return a.heute;
    if (tage === 1) return a.morgen;
    if (tage === -1) return a.gestern;
    return tage > 0 ? this.f(a.inTagen, { n: tage }) : this.f(a.vorTagen, { n: -tage });
  }
}
