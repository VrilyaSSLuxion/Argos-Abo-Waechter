/**
 * @file Schnittstelle, über die Ansichten auf Dienste und Controller zugreifen.
 * Ansichten kennen nur diese Schnittstelle, nicht den Controller selbst (lose Kopplung).
 */
import type { I18nService } from '../i18n/I18nService';
import type { AuswertungService } from '../services/AuswertungService';
import type { BenachrichtigungService } from '../services/BenachrichtigungService';
import type { DatenStore } from '../services/DatenStore';
import type { ExportService } from '../services/ExportService';
import type { SyncZustand, TresorService } from '../services/TresorService';

/** Kennungen der Reiter. */
export type ReiterId = 'uebersicht' | 'abos' | 'geraete' | 'todos' | 'einstellungen';

/** Alle Reiter in Menü-Reihenfolge. */
export const REITER: readonly ReiterId[] = ['uebersicht', 'abos', 'geraete', 'todos', 'einstellungen'];

/** Zugriff der Ansichten auf die App. */
export interface AppKontext {
  readonly i18n: I18nService;
  readonly store: DatenStore;
  readonly auswertung: AuswertungService;
  readonly exporter: ExportService;
  readonly tresor: TresorService;
  readonly benachrichtigung: BenachrichtigungService;
  /** @returns Heutiges Datum (ISO). */
  heute(): string;
  /** Zeichnet die aktuelle Ansicht neu. */
  neuZeichnen(): void;
  /**
   * Wechselt den Reiter.
   * @param id - Ziel-Reiter.
   */
  reiterWechseln(id: ReiterId): void;
  /** Sperrt die App. */
  sperren(): Promise<void>;
  /** Startet den Datei-Import. */
  importieren(): Promise<void>;
  /**
   * Gleicht mit GitHub ab.
   * @param still - true = nur Fehler melden.
   */
  syncJetzt(still?: boolean): Promise<void>;
  /** @returns Letzter bekannter Sync-Zustand. */
  syncZustand(): SyncZustand;
  /**
   * Übersetzt einen Fehler in eine verständliche Meldung.
   * @param e - Fehler.
   * @returns Meldungstext.
   */
  fehlerText(e: unknown): string;
}
