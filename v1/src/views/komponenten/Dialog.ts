/**
 * @file Modales Dialogfenster (Formulare, Bestätigungen, Auswahl).
 */
import { h, type Kind } from '../dom';
import { knopf, type KnopfVariante } from './Bedienelemente';

/** Ein Knopf im Dialog. */
export interface DialogAktion<T> {
  text: string;
  wert: T;
  variante?: KnopfVariante;
  /**
   * Optional: Prüfung vor dem Schließen. Gibt sie `false` zurück, bleibt der Dialog offen
   * (z. B. bei Pflichtfeldern).
   */
  pruefen?: () => boolean | Promise<boolean>;
}

/** Optionen für einen Dialog. */
export interface DialogOptionen<T> {
  titel: string;
  inhalt: Kind | Kind[];
  aktionen: DialogAktion<T>[];
  /** Breiter Dialog für große Formulare. */
  breit?: boolean;
}

/**
 * Statische Dialog-Hilfen.
 */
export class Dialog {
  /**
   * Öffnet einen Dialog und wartet auf die Auswahl.
   * @param opt - Titel, Inhalt, Knöpfe.
   * @returns Wert des gedrückten Knopfs oder null (Esc / Klick daneben).
   */
  static oeffnen<T>(opt: DialogOptionen<T>): Promise<T | null> {
    return new Promise((resolve) => {
      const vorherFokus = document.activeElement as HTMLElement | null;
      let fertig = false;
      const schliessen = (wert: T | null): void => {
        if (fertig) return;
        fertig = true;
        document.removeEventListener('keydown', taste);
        hintergrund.remove();
        vorherFokus?.focus?.();
        resolve(wert);
      };
      const taste = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') schliessen(null);
      };
      const knoepfe = opt.aktionen.map((a) =>
        knopf(
          a.text,
          async () => {
            if (a.pruefen && !(await a.pruefen())) return;
            schliessen(a.wert);
          },
          { variante: a.variante ?? 'standard' },
        ),
      );
      const fenster = h(
        'div',
        { class: `dialog${opt.breit ? ' dialog-breit' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': opt.titel },
        h('div', { class: 'dialog-kopf' }, h('h2', null, opt.titel), knopf('✕', () => schliessen(null), { variante: 'leise', klein: true, titel: 'Esc' })),
        h('div', { class: 'dialog-inhalt' }, opt.inhalt),
        h('div', { class: 'dialog-fuss' }, knoepfe),
      );
      const hintergrund = h('div', { class: 'dialog-hintergrund' }, fenster);
      hintergrund.addEventListener('mousedown', (e) => {
        if (e.target === hintergrund) schliessen(null);
      });
      document.addEventListener('keydown', taste);
      document.body.append(hintergrund);
      const erstes = fenster.querySelector<HTMLElement>('.dialog-inhalt input, .dialog-inhalt select, .dialog-inhalt textarea');
      (erstes ?? knoepfe[knoepfe.length - 1])?.focus();
    });
  }

  /**
   * Einfache Ja/Nein-Frage.
   * @param titel - Titel.
   * @param text - Frage.
   * @param ja - Text für „Ja“.
   * @param nein - Text für „Nein“.
   * @param gefahr - Ja-Knopf rot (z. B. Löschen).
   * @returns true bei Ja.
   */
  static async bestaetigen(titel: string, text: string, ja: string, nein: string, gefahr = false): Promise<boolean> {
    const ergebnis = await Dialog.oeffnen<boolean>({
      titel,
      inhalt: h('p', { class: 'dialog-text' }, text),
      aktionen: [
        { text: nein, wert: false },
        { text: ja, wert: true, variante: gefahr ? 'gefahr' : 'primaer' },
      ],
    });
    return ergebnis === true;
  }
}
