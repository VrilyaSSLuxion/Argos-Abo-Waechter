/**
 * @file Gemeinsame Bausteine für Logo und Hintergrund-Zeichen
 * (genutzt von der Seite „Über“ und vom Dialog „Logos“).
 */
import type { Texte } from '../../i18n/de';
import { h } from '../dom';
import { Dialog } from './Dialog';
import { fliesstext } from './Fliesstext';

/**
 * Ein Abschnitt mit goldener Überschrift.
 * @param titel - Überschrift.
 * @param text - Fließtext (siehe {@link fliesstext}).
 * @returns Abschnitt.
 */
export function abschnitt(titel: string, text: string): HTMLElement {
  return h('section', { class: 'ueber-abschnitt' }, h('h2', null, titel), fliesstext(text));
}

/**
 * Bedeutung von Logo, Farben und Münze.
 * @param t - Texte der aktiven Sprache.
 * @returns Abschnitte.
 */
export function logoAbschnitte(t: Texte): HTMLElement[] {
  const u = t.ueberSeite;
  return [abschnitt(u.logoTitel, u.logoText), abschnitt(u.farbenTitel, u.farbenText), abschnitt(u.muenzeTitel, u.muenzeText)];
}

/**
 * Öffnet den Dialog „Logos“: Logo und Hintergrund-Zeichen groß, mit Bedeutung.
 * @param t - Texte der aktiven Sprache.
 * @returns Wartet, bis der Dialog geschlossen ist.
 */
export async function logosDialogOeffnen(t: Texte): Promise<void> {
  const l = t.logos;
  await Dialog.oeffnen<boolean>({
    titel: l.titel,
    breit: true,
    inhalt: [
      h('div', { class: 'logos-bilder' },
        h('figure', null, h('img', { src: './icon.svg', alt: l.logo, class: 'logo-gross' }), h('figcaption', null, l.logo)),
        h('figure', null, h('img', { src: './zeichen.svg', alt: l.zeichen, class: 'logo-gross' }), h('figcaption', null, l.zeichen)),
      ),
      h('p', { class: 'gedimmt' }, l.zeichenText),
      ...logoAbschnitte(t),
    ],
    aktionen: [{ text: t.allgemein.schliessen, wert: true, variante: 'gold' }],
  });
}
