/**
 * @file Verbindung zur Windows-Version (Electron). In der Browser-Version gibt es sie nicht,
 * dann fällt die App auf Herunterladen/Datei-Auswahl zurück.
 */

/** Eine Datei im Ordner „Set-Files“ neben dem Programm. */
export interface OrdnerDatei {
  name: string;
  /** Letzte Änderung (ISO). */
  geaendertAm: string;
}

/** Funktionen, die das Electron-Hauptprogramm der Oberfläche anbietet (siehe desktop/preload.cjs). */
export interface DesktopBruecke {
  /**
   * Speichert ein Set-File im Ordner „Set-Files“ (vorhandene Dateien werden nie überschrieben).
   * @param dateiname - Gewünschter Dateiname.
   * @param text - Inhalt.
   * @returns Tatsächlich verwendeter Dateiname.
   */
  setFileSpeichern(dateiname: string, text: string): Promise<string>;
  /** @returns Dateien im Ordner „Set-Files“, neueste zuerst. */
  setFileListe(): Promise<OrdnerDatei[]>;
  /**
   * Liest ein Set-File aus dem Ordner.
   * @param name - Dateiname.
   * @returns Inhalt.
   */
  setFileLesen(name: string): Promise<string>;
  /**
   * Öffnet den Ordner „Set-Files“ im Explorer (optional mit markierter Datei).
   * @param name - Optional: zu markierende Datei.
   */
  ordnerZeigen(name?: string): Promise<void>;
  /**
   * Öffnet eine Internetadresse im normalen Browser.
   * @param url - Adresse (nur https).
   */
  extern(url: string): Promise<void>;
  /** @returns Pfad des Ordners „Set-Files“. */
  ordnerPfad(): Promise<string>;
  /** Schreibt den Browser-Speicher sofort auf die Festplatte (Schutz bei Absturz/Stromausfall). */
  datenSichern(): Promise<void>;
}

declare global {
  interface Window {
    /** Nur in der Windows-Version vorhanden. */
    argosDesktop?: DesktopBruecke;
  }
}

/** @returns Brücke zur Windows-Version oder null im Browser. */
export function desktop(): DesktopBruecke | null {
  return window.argosDesktop ?? null;
}

/**
 * Windows-Version: Chromium schreibt den localStorage nur verzögert auf die Festplatte.
 * Damit bei Absturz, Stromausfall oder hartem Beenden nichts verloren geht, wird nach
 * jeder Änderung (kurz gebündelt) sofort auf die Festplatte geschrieben.
 */
export function desktopSpeicherAbsichern(): void {
  const d = desktop();
  if (!d) return;
  let timer: number | undefined;
  const planen = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void d.datenSichern(), 150);
  };
  const setzen = Storage.prototype.setItem;
  const entfernen = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (schluessel: string, wert: string): void {
    setzen.call(this, schluessel, wert);
    planen();
  };
  Storage.prototype.removeItem = function (schluessel: string): void {
    entfernen.call(this, schluessel);
    planen();
  };
}
