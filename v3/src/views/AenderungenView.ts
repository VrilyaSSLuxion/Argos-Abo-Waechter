/**
 * @file Reiter „Änderungen“ (neu in v3): was in welcher Version dazugekommen ist.
 */
import { h } from './dom';
import { fliesstext } from './komponenten/Fliesstext';
import { ReiterAnsicht } from './ReiterAnsicht';

/**
 * Liste aller Versionen, neueste zuerst.
 */
export class AenderungenView extends ReiterAnsicht {
  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const a = this.t.aenderungenSeite;
    const versionen: [string, string, string][] = [
      ['v3', a.v3datum, a.v3],
      ['v2', a.v2datum, a.v2],
      ['v1', a.v1datum, a.v1],
    ];
    return h(
      'section',
      { class: 'seite' },
      this.seitenKopf(a.titel, a.info),
      h('div', { class: 'versionen' },
        versionen.map(([v, datum, text], i) =>
          h('article', { class: `karte version${i === 0 ? ' version-neu' : ''}` },
            h('h2', null, h('span', { class: 'version-nr' }, v), ' ', h('span', { class: 'gedimmt' }, datum)),
            fliesstext(text),
          ),
        ),
      ),
    );
  }
}
