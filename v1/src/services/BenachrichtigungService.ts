/**
 * @file Browser-Benachrichtigungen für Erinnerungen (höchstens einmal pro Tag).
 */

/** localStorage-Schlüssel: Tag der letzten Benachrichtigung. */
const LETZTE_SCHLUESSEL = 'argos-abo.letzteBenachrichtigung';

/**
 * Zeigt Erinnerungen als Systembenachrichtigung.
 */
export class BenachrichtigungService {
  /** @returns true, wenn der Browser Benachrichtigungen unterstützt. */
  get unterstuetzt(): boolean {
    return 'Notification' in window;
  }

  /**
   * Fragt den Browser um Erlaubnis.
   * @returns true, wenn erlaubt.
   */
  async erlaubnisAnfragen(): Promise<boolean> {
    if (!this.unterstuetzt) return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  }

  /**
   * Zeigt die Erinnerungen, falls heute noch keine Benachrichtigung kam.
   * @param heute - Heutiges Datum (ISO).
   * @param titel - Überschrift.
   * @param zeilen - Inhalt (je Erinnerung eine Zeile).
   */
  taeglichZeigen(heute: string, titel: string, zeilen: string[]): void {
    if (!this.unterstuetzt || Notification.permission !== 'granted' || zeilen.length === 0) return;
    if (localStorage.getItem(LETZTE_SCHLUESSEL) === heute) return;
    localStorage.setItem(LETZTE_SCHLUESSEL, heute);
    new Notification(titel, { body: zeilen.slice(0, 6).join('\n'), icon: './icon.svg', tag: 'argos-abo-erinnerung' });
  }
}
