/**
 * @file Speichert den verschlüsselten Tresor im Browser (localStorage) des Geräts.
 */
import type { SpeicherAdapter, SpeicherStand } from './SpeicherAdapter';

/** Schlüssel des Tresors im localStorage. */
export const TRESOR_SCHLUESSEL = 'argos-abo.tresor';

/**
 * Lokaler Speicher im Browser. Wird nie gelöscht – beim Ersetzen bleibt eine
 * Sicherungskopie unter eigenem Schlüssel erhalten.
 */
export class LokalerSpeicher implements SpeicherAdapter {
  readonly kennung = 'lokal';

  /** @returns Gespeicherter Stand oder null. */
  async laden(): Promise<SpeicherStand | null> {
    const inhalt = localStorage.getItem(TRESOR_SCHLUESSEL);
    return inhalt === null ? null : { inhalt, version: null };
  }

  /**
   * Speichert den Tresor.
   * @param inhalt - Verschlüsselter Container (JSON).
   * @returns Immer null (keine Versionen).
   */
  async speichern(inhalt: string): Promise<string | null> {
    localStorage.setItem(TRESOR_SCHLUESSEL, inhalt);
    return null;
  }

  /** @returns true, wenn auf diesem Gerät schon ein Tresor existiert. */
  vorhanden(): boolean {
    return localStorage.getItem(TRESOR_SCHLUESSEL) !== null;
  }

  /**
   * Legt eine Sicherungskopie des aktuellen Tresors unter neuem Schlüssel ab
   * (wird nie automatisch gelöscht).
   * @returns Verwendeter Schlüssel oder null, wenn nichts zu sichern war.
   */
  sicherungAnlegen(): string | null {
    const inhalt = localStorage.getItem(TRESOR_SCHLUESSEL);
    if (inhalt === null) return null;
    const schluessel = `${TRESOR_SCHLUESSEL}.sicherung-${new Date().toISOString()}`;
    localStorage.setItem(schluessel, inhalt);
    return schluessel;
  }
}
