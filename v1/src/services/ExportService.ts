/**
 * @file Export und Import von Dateien.
 * Exporte bekommen immer einen neuen Dateinamen mit Datum und Uhrzeit,
 * damit nie eine vorhandene Datei überschrieben wird.
 */
import { DatenValidator } from '../models/DatenValidator';
import type { ExportDatei, TresorInhalt } from '../models/typen';
import { CryptoService, type VerschluesselterContainer } from './CryptoService';

/** Ergebnis beim Einlesen einer Datei. */
export type ImportErgebnis =
  | { art: 'klar'; inhalt: TresorInhalt }
  | { art: 'verschluesselt'; container: VerschluesselterContainer };

/**
 * Datei-Export und -Import.
 */
export class ExportService {
  /** @returns Zeitstempel für Dateinamen, z. B. `2026-12-02_14-30-05`. */
  private stempel(): string {
    const d = new Date();
    const z = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
  }

  /**
   * Bietet einen Text als Datei zum Speichern an.
   * @param dateiname - Vorgeschlagener Name.
   * @param text - Inhalt.
   */
  private herunterladen(dateiname: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = dateiname;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  /**
   * Exportiert alle Daten lesbar als JSON.
   * @param inhalt - Tresor-Inhalt.
   * @returns Dateiname.
   */
  exportKlar(inhalt: TresorInhalt): string {
    const datei: ExportDatei = {
      format: 'argos-abo-waechter-export',
      version: 1,
      exportiertAm: new Date().toISOString(),
      daten: inhalt.daten,
      verlauf: inhalt.verlauf,
    };
    const name = `argos-abo-waechter_export_${this.stempel()}.json`;
    this.herunterladen(name, JSON.stringify(datei, null, 2));
    return name;
  }

  /**
   * Exportiert den verschlüsselten Container.
   * @param container - Verschlüsselter Tresor.
   * @returns Dateiname.
   */
  exportVerschluesselt(container: VerschluesselterContainer): string {
    const name = `argos-abo-waechter_tresor_${this.stempel()}.argos.json`;
    this.herunterladen(name, JSON.stringify(container, null, 2));
    return name;
  }

  /**
   * Lässt den Nutzer eine Datei auswählen.
   * @returns Gewählte Datei oder null.
   */
  dateiWaehlen(): Promise<File | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', () => resolve(input.files?.[0] ?? null));
      input.addEventListener('cancel', () => resolve(null));
      input.click();
    });
  }

  /**
   * Liest eine Datei ein und erkennt das Format.
   * @param datei - Gewählte Datei.
   * @returns Klartext-Inhalt oder verschlüsselter Container.
   * @throws DatenFehler / SyntaxError bei ungültigem Inhalt.
   */
  async einlesen(datei: File): Promise<ImportErgebnis> {
    const roh: unknown = JSON.parse(await datei.text());
    if (CryptoService.istContainer(roh)) return { art: 'verschluesselt', container: roh };
    return { art: 'klar', inhalt: DatenValidator.tresorInhalt(roh) };
  }
}
