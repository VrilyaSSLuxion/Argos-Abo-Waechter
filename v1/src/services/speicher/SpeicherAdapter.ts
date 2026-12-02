/**
 * @file Gemeinsame Schnittstelle aller Speicherorte.
 * Neue Speicherorte (z. B. eigener Server, Datei in der .exe) implementieren nur
 * diese Schnittstelle – der Rest der App bleibt unverändert.
 */

/** Ein gelesener Stand. */
export interface SpeicherStand {
  /** Gespeicherter Text (verschlüsselter Container als JSON). */
  inhalt: string;
  /** Versionskennung (bei GitHub der SHA), null wenn nicht unterstützt. */
  version: string | null;
}

/** Schnittstelle eines Speicherorts. */
export interface SpeicherAdapter {
  /** Kurze Kennung für Anzeige und Protokoll. */
  readonly kennung: string;

  /**
   * Liest den gespeicherten Stand.
   * @returns Stand oder null, wenn noch nichts gespeichert ist.
   */
  laden(): Promise<SpeicherStand | null>;

  /**
   * Speichert einen neuen Stand.
   * @param inhalt - Zu speichernder Text.
   * @param basisVersion - Version, auf der die Änderung beruht (für Konflikterkennung).
   * @param nachricht - Beschreibung der Änderung (z. B. Commit-Nachricht).
   * @returns Neue Versionskennung.
   * @throws KonfliktFehler, wenn sich der Stand inzwischen geändert hat.
   */
  speichern(inhalt: string, basisVersion: string | null, nachricht: string): Promise<string | null>;
}

/** Wird geworfen, wenn ein anderes Gerät inzwischen gespeichert hat. */
export class KonfliktFehler extends Error {
  constructor() {
    super('Der gespeicherte Stand wurde zwischenzeitlich geändert.');
    this.name = 'KonfliktFehler';
  }
}
