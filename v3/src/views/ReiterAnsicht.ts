/**
 * @file Basisklasse aller Reiter-Ansichten (View-Schicht).
 */
import type { AppKontext } from '../controllers/AppKontext';
import type { Texte } from '../i18n/de';
import { h } from './dom';
import { info } from './komponenten/Info';

/**
 * Gemeinsame Grundlage: Zugriff auf den Kontext und eine Seitenüberschrift mit ⓘ.
 */
export abstract class ReiterAnsicht {
  /**
   * @param kontext - Zugriff auf Dienste und Controller.
   */
  constructor(protected readonly kontext: AppKontext) {}

  /** @returns Texte der aktiven Sprache. */
  protected get t(): Texte {
    return this.kontext.i18n.t;
  }

  /**
   * Seitenkopf mit Titel, ⓘ und optionalen Werkzeugen.
   * @param titel - Titel.
   * @param erklaerung - ⓘ-Text.
   * @param werkzeuge - Elemente rechts (Knöpfe, Suche …).
   * @returns Kopfbereich.
   */
  protected seitenKopf(titel: string, erklaerung: string, werkzeuge: (HTMLElement | null)[] = []): HTMLElement {
    return h(
      'header',
      { class: 'seiten-kopf' },
      h('h1', null, titel, ' ', info(titel, erklaerung)),
      h('div', { class: 'werkzeuge' }, werkzeuge),
    );
  }

  /** @returns Neu aufgebauter Inhalt des Reiters. */
  abstract zeichnen(): HTMLElement;
}
