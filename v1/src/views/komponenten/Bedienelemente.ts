/**
 * @file Kleine, wiederverwendbare Bedienelemente: Knöpfe, Felder, Schalter, Abzeichen, Meldungen.
 * Jeder Knopf hat einen klar sichtbaren Rand (siehe CSS `.knopf`).
 */
import { h, type Kind } from '../dom';
import { info } from './Info';

/** Optik eines Knopfs. */
export type KnopfVariante = 'standard' | 'primaer' | 'gold' | 'gefahr' | 'leise';

/** Optionen für Knöpfe. */
export interface KnopfOptionen {
  variante?: KnopfVariante;
  /** Erklärung beim Drüberfahren (title). */
  titel?: string;
  klein?: boolean;
  typ?: 'button' | 'submit';
  deaktiviert?: boolean;
}

/**
 * Erzeugt einen Knopf.
 * @param text - Beschriftung (oder Inhalt).
 * @param aktion - Klick-Funktion.
 * @param opt - Optionen.
 * @returns Knopf.
 */
export function knopf(text: Kind | Kind[], aktion: (e: MouseEvent) => void, opt: KnopfOptionen = {}): HTMLButtonElement {
  return h(
    'button',
    {
      type: opt.typ ?? 'button',
      class: `knopf knopf-${opt.variante ?? 'standard'}${opt.klein ? ' knopf-klein' : ''}`,
      title: opt.titel,
      disabled: opt.deaktiviert ?? false,
      onclick: aktion,
    },
    text,
  );
}

/**
 * Feld mit Beschriftung und ⓘ.
 * @param name - Beschriftung.
 * @param erklaerung - ⓘ-Text.
 * @param steuerung - Eingabeelement(e).
 * @param breit - Über die ganze Formularbreite.
 * @returns Feld-Container.
 */
export function feld(name: string, erklaerung: string, steuerung: Kind | Kind[], breit = false): HTMLDivElement {
  return h(
    'div',
    { class: `feld${breit ? ' feld-breit' : ''}` },
    h('div', { class: 'feld-kopf' }, h('span', { class: 'feld-name' }, name), info(name, erklaerung)),
    steuerung,
  );
}

/**
 * Texteingabe.
 * @param wert - Startwert.
 * @param opt - Weitere Attribute (type, placeholder …).
 * @returns Eingabefeld.
 */
export function eingabe(wert: string, opt: Record<string, unknown> = {}): HTMLInputElement {
  return h('input', { class: 'eingabe', type: 'text', value: wert, ...opt });
}

/**
 * Datumseingabe (leer = kein Datum).
 * @param wert - ISO-Datum oder null.
 * @returns Eingabefeld.
 */
export function datumsEingabe(wert: string | null): HTMLInputElement {
  return h('input', { class: 'eingabe', type: 'date', value: wert ?? '' });
}

/**
 * Zahleneingabe.
 * @param wert - Startwert (null = leer).
 * @param schritt - Schrittweite.
 * @returns Eingabefeld.
 */
export function zahlenEingabe(wert: number | null, schritt = '0.01'): HTMLInputElement {
  return h('input', { class: 'eingabe', type: 'number', step: schritt, inputmode: 'decimal', value: wert === null ? '' : String(wert) });
}

/**
 * Mehrzeiliger Text.
 * @param wert - Startwert.
 * @returns Textfeld.
 */
export function textfeld(wert: string): HTMLTextAreaElement {
  const t = h('textarea', { class: 'eingabe', rows: '3' });
  t.value = wert;
  return t;
}

/**
 * Auswahlliste.
 * @param optionen - [Wert, Beschriftung]-Paare.
 * @param wert - Gewählter Wert.
 * @param beiAenderung - Optional: Funktion bei Änderung.
 * @returns Auswahlliste.
 */
export function auswahl<T extends string>(
  optionen: readonly (readonly [T, string])[],
  wert: T,
  beiAenderung?: (neu: T) => void,
): HTMLSelectElement {
  const s = h(
    'select',
    { class: 'eingabe' },
    optionen.map(([w, text]) => h('option', { value: w, selected: w === wert }, text)),
  );
  s.value = wert;
  if (beiAenderung) s.addEventListener('change', () => beiAenderung(s.value as T));
  return s;
}

/**
 * Schalter (An/Aus) mit Beschriftung und ⓘ.
 * @param name - Beschriftung.
 * @param erklaerung - ⓘ-Text.
 * @param an - Aktueller Zustand.
 * @param beiAenderung - Funktion bei Änderung.
 * @returns Schalter-Zeile.
 */
export function schalter(name: string, erklaerung: string, an: boolean, beiAenderung: (an: boolean) => void): HTMLDivElement {
  const box = h('input', { type: 'checkbox', class: 'schalter-box', checked: an });
  box.addEventListener('change', () => beiAenderung(box.checked));
  return h(
    'div',
    { class: 'schalter-zeile' },
    h('label', { class: 'schalter' }, box, h('span', { class: 'schalter-bahn' }), h('span', { class: 'schalter-text' }, name)),
    info(name, erklaerung),
  );
}

/**
 * Farbiges Abzeichen.
 * @param text - Text.
 * @param klasse - CSS-Zusatzklasse (z. B. `status-laeuft`).
 * @returns Abzeichen.
 */
export function abzeichen(text: string, klasse: string): HTMLSpanElement {
  return h('span', { class: `abzeichen ${klasse}` }, text);
}

/**
 * Überschrift eines Blocks mit ⓘ.
 * @param name - Titel.
 * @param erklaerung - ⓘ-Text.
 * @param stufe - h2 oder h3.
 * @param rechts - Zusätzliche Elemente rechts (z. B. Knöpfe).
 * @returns Kopfzeile.
 */
export function blockKopf(name: string, erklaerung: string, stufe: 'h2' | 'h3' = 'h3', rechts: Kind[] = []): HTMLDivElement {
  return h('div', { class: 'block-kopf' }, h(stufe, null, name, ' ', info(name, erklaerung)), h('div', { class: 'block-kopf-rechts' }, rechts));
}

/**
 * Kurze Meldung unten am Bildschirm.
 * @param text - Meldung.
 * @param art - 'ok' oder 'fehler'.
 */
export function meldung(text: string, art: 'ok' | 'fehler' | 'hinweis' = 'ok'): void {
  let bereich = document.querySelector<HTMLDivElement>('.meldungen');
  if (!bereich) {
    bereich = h('div', { class: 'meldungen', 'aria-live': 'polite' });
    document.body.append(bereich);
  }
  const el = h('div', { class: `meldung meldung-${art}` }, text);
  bereich.append(el);
  window.setTimeout(() => el.classList.add('weg'), art === 'fehler' ? 7000 : 3500);
  window.setTimeout(() => el.remove(), art === 'fehler' ? 7600 : 4100);
}
