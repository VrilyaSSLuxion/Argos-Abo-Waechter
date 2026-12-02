/**
 * @file Speichert den verschlüsselten Tresor im Browser (localStorage) des Geräts.
 */
import type { SpeicherAdapter, SpeicherStand } from './SpeicherAdapter';

/**
 * Lokaler Speicher im Browser. Wird nie gelöscht – beim Ersetzen bleibt eine
 * Sicherungskopie unter eigenem Schlüssel erhalten.
 */
export class LokalerSpeicher implements SpeicherAdapter {
  readonly kennung = 'lokal';

  /**
   * @param schluessel - localStorage-Schlüssel des Tresors (je Profil ein eigener).
   */
  constructor(private readonly schluessel: string) {}

  /** @returns Gespeicherter Stand oder null. */
  async laden(): Promise<SpeicherStand | null> {
    const inhalt = localStorage.getItem(this.schluessel);
    return inhalt === null ? null : { inhalt, version: null };
  }

  /**
   * Speichert den Tresor.
   * @param inhalt - Verschlüsselter Container (JSON).
   * @returns Immer null (keine Versionen).
   */
  async speichern(inhalt: string): Promise<string | null> {
    localStorage.setItem(this.schluessel, inhalt);
    return null;
  }

  /** @returns true, wenn auf diesem Gerät schon ein Tresor existiert. */
  vorhanden(): boolean {
    return localStorage.getItem(this.schluessel) !== null;
  }

  /**
   * Legt eine Sicherungskopie des aktuellen Tresors unter neuem Schlüssel ab
   * (wird nie automatisch gelöscht).
   * @returns Verwendeter Schlüssel oder null, wenn nichts zu sichern war.
   */
  sicherungAnlegen(): string | null {
    const inhalt = localStorage.getItem(this.schluessel);
    if (inhalt === null) return null;
    const schluessel = `${this.schluessel}.sicherung-${new Date().toISOString()}`;
    localStorage.setItem(schluessel, inhalt);
    return schluessel;
  }
}
