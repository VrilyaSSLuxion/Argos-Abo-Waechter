/**
 * @file Wandelt einfache Texte aus den Sprachdateien in Absätze und Listen um.
 *
 * Regeln: Leerzeile = neuer Absatz, Zeilen mit „• “ = Listenpunkt,
 * **fett** = hervorgehoben. Es wird kein HTML aus Texten übernommen (sicher gegen Einschleusen).
 */
import { h, type Kind } from '../dom';

/**
 * Zerlegt eine Zeile in Text und fett gesetzte Teile.
 * @param zeile - Zeile mit optionalen **…**-Stellen.
 * @returns Kind-Elemente.
 */
export function zeileMitFett(zeile: string): Kind[] {
  return zeile.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((teil) =>
    teil.startsWith('**') && teil.endsWith('**') ? h('strong', null, teil.slice(2, -2)) : teil,
  );
}

/**
 * Baut Absätze und Listen aus einem Text.
 * @param text - Text mit Leerzeilen, „• “-Zeilen und **fett**.
 * @returns Elemente zum Einfügen.
 */
export function fliesstext(text: string): HTMLElement[] {
  const bloecke = text.split(/\n\s*\n/);
  const aus: HTMLElement[] = [];
  for (const block of bloecke) {
    const zeilen = block.split('\n').filter((z) => z.trim() !== '');
    if (zeilen.length === 0) continue;
    if (zeilen.every((z) => z.startsWith('• '))) {
      aus.push(h('ul', { class: 'fliesstext-liste' }, zeilen.map((z) => h('li', null, zeileMitFett(z.slice(2))))));
    } else {
      aus.push(h('p', null, zeileMitFett(zeilen.join(' '))));
    }
  }
  return aus;
}
