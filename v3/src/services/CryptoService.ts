/**
 * @file Verschlüsselung mit der Web Crypto API (im Browser eingebaut, keine Fremdbibliothek).
 *
 * Verfahren: Schlüssel aus Passwort/PIN per PBKDF2-SHA256 (310 000 Runden, zufälliges Salz),
 * dann AES-256-GCM mit zufälligem IV pro Speichervorgang.
 * Der Schlüssel wird einmal beim Entsperren abgeleitet und nur im Arbeitsspeicher gehalten.
 */
import type { IsoZeitpunkt, SchutzModus } from '../models/typen';

/** Runden für PBKDF2 (Empfehlung OWASP 2023 für SHA-256). */
export const PBKDF2_RUNDEN = 310_000;

/** Gespeichertes, verschlüsseltes Format (darf öffentlich sichtbar sein, enthält keine Klardaten). */
export interface VerschluesselterContainer {
  format: 'argos-abo-waechter-tresor';
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterationen: number;
  /** Base64-Salz für die Schlüsselableitung. */
  salt: string;
  /** Base64-IV für AES-GCM. */
  iv: string;
  /** Base64-Geheimtext. */
  daten: string;
  /** Passwort oder PIN (nur als Hinweis für die Anmeldemaske). */
  schutzModus: SchutzModus;
  /** Zeitpunkt der letzten Änderung (für den Geräte-Abgleich, ohne Entschlüsseln lesbar). */
  geaendertAm: IsoZeitpunkt;
}

/** Ein abgeleiteter Schlüssel samt Parametern. */
export interface Sitzungsschluessel {
  schluessel: CryptoKey;
  salt: string;
  iterationen: number;
  schutzModus: SchutzModus;
}

/** Fehler bei falschem Passwort oder beschädigten Daten. */
export class EntschluesselungsFehler extends Error {
  constructor() {
    super('Entschlüsselung fehlgeschlagen');
    this.name = 'EntschluesselungsFehler';
  }
}

/**
 * Wandelt Bytes in Base64 um.
 * @param bytes - Eingabe.
 * @returns Base64-Text.
 */
function zuBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

/**
 * Wandelt Base64 in Bytes um.
 * @param text - Base64-Text.
 * @returns Bytes.
 */
function ausBase64(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

/**
 * Dienst für Schlüsselableitung, Ver- und Entschlüsselung.
 */
export class CryptoService {
  /**
   * Prüft, ob der Browser Verschlüsselung erlaubt (nur über HTTPS oder localhost).
   * @returns true, wenn Web Crypto verfügbar ist.
   */
  static verfuegbar(): boolean {
    return typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined';
  }

  /**
   * Leitet aus Passwort/PIN einen AES-Schlüssel ab.
   * @param geheimnis - Passwort oder PIN.
   * @param schutzModus - Art des Geheimnisses.
   * @param salt - Vorhandenes Salz (Base64) oder undefined für ein neues.
   * @param iterationen - PBKDF2-Runden.
   * @returns Sitzungsschlüssel.
   */
  async schluesselAbleiten(
    geheimnis: string,
    schutzModus: SchutzModus,
    salt?: string,
    iterationen: number = PBKDF2_RUNDEN,
  ): Promise<Sitzungsschluessel> {
    const saltBytes = salt ? ausBase64(salt) : crypto.getRandomValues(new Uint8Array(16));
    const basis = await crypto.subtle.importKey('raw', new TextEncoder().encode(geheimnis), 'PBKDF2', false, [
      'deriveKey',
    ]);
    const schluessel = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: iterationen },
      basis,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    return { schluessel, salt: zuBase64(saltBytes), iterationen, schutzModus };
  }

  /**
   * Verschlüsselt einen Text.
   * @param klartext - Zu schützender Text (z. B. JSON).
   * @param sitzung - Abgeleiteter Schlüssel.
   * @param geaendertAm - Zeitstempel, der lesbar im Container steht.
   * @returns Container zum Speichern.
   */
  async verschluesseln(
    klartext: string,
    sitzung: Sitzungsschluessel,
    geaendertAm: IsoZeitpunkt,
  ): Promise<VerschluesselterContainer> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const geheim = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      sitzung.schluessel,
      new TextEncoder().encode(klartext),
    );
    return {
      format: 'argos-abo-waechter-tresor',
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterationen: sitzung.iterationen,
      salt: sitzung.salt,
      iv: zuBase64(iv),
      daten: zuBase64(new Uint8Array(geheim)),
      schutzModus: sitzung.schutzModus,
      geaendertAm,
    };
  }

  /**
   * Entschlüsselt einen Container.
   * @param container - Gespeicherter Container.
   * @param sitzung - Schlüssel (muss zum Salz des Containers passen).
   * @returns Klartext.
   * @throws EntschluesselungsFehler bei falschem Schlüssel.
   */
  async entschluesseln(container: VerschluesselterContainer, sitzung: Sitzungsschluessel): Promise<string> {
    try {
      const klar = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: ausBase64(container.iv) },
        sitzung.schluessel,
        ausBase64(container.daten),
      );
      return new TextDecoder().decode(klar);
    } catch {
      throw new EntschluesselungsFehler();
    }
  }

  /**
   * Leitet den passenden Schlüssel für einen Container ab und entschlüsselt ihn.
   * @param container - Gespeicherter Container.
   * @param geheimnis - Passwort oder PIN.
   * @returns Klartext und Sitzungsschlüssel.
   * @throws EntschluesselungsFehler bei falschem Geheimnis.
   */
  async oeffnen(
    container: VerschluesselterContainer,
    geheimnis: string,
  ): Promise<{ klartext: string; sitzung: Sitzungsschluessel }> {
    const sitzung = await this.schluesselAbleiten(geheimnis, container.schutzModus, container.salt, container.iterationen);
    const klartext = await this.entschluesseln(container, sitzung);
    return { klartext, sitzung };
  }

  /**
   * Prüft, ob ein Objekt ein Tresor-Container ist.
   * @param wert - Unbekannter Wert.
   * @returns true, wenn das Format passt.
   */
  static istContainer(wert: unknown): wert is VerschluesselterContainer {
    if (typeof wert !== 'object' || wert === null) return false;
    const r = wert as Record<string, unknown>;
    return (
      r.format === 'argos-abo-waechter-tresor' &&
      typeof r.salt === 'string' &&
      typeof r.iv === 'string' &&
      typeof r.daten === 'string'
    );
  }
}
