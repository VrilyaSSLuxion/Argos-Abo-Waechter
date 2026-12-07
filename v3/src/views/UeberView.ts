/**
 * @file Reiter „Über Argos Abo-Wächter“ (neu in v3): Idee, Name, Funktionen, Logo und Farben –
 * im Stil der Seiten „Über“ von ABEM Vault und ARGOS-Tracker.
 */
import { h } from './dom';
import { knopf } from './komponenten/Bedienelemente';
import { abschnitt, logoAbschnitte, logosDialogOeffnen } from './komponenten/LogoBedeutung';
import { ReiterAnsicht } from './ReiterAnsicht';

/** Version und Datum dieser Programmversion (für die Kopfzeile). */
export const VERSION_KURZ = '3';
export const VERSION_DATUM = '07.12.2026';

/**
 * Seite mit allen Hintergründen zum Programm.
 */
export class UeberView extends ReiterAnsicht {
  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const t = this.t;
    const u = t.ueberSeite;
    return h(
      'section',
      { class: 'seite ueber-seite' },
      h('header', { class: 'ueber-kopf' },
        h('img', { src: './icon.svg', alt: '', class: 'ueber-logo' }),
        h('div', null,
          h('h1', null, u.titel),
          h('div', { class: 'ueber-akronym' }, u.akronym),
          h('div', { class: 'gedimmt' }, this.kontext.i18n.f(u.meta, { version: VERSION_KURZ, datum: VERSION_DATUM })),
          h('div', { class: 'gedimmt' }, u.idee),
          h('div', { class: 'werkzeug ueber-knoepfe' }, knopf(t.logos.knopf, () => void logosDialogOeffnen(t), { klein: true, titel: `${t.logos.knopf}: ${t.logos.knopfInfo}` })),
        ),
      ),
      abschnitt(u.worumTitel, u.worum),
      abschnitt(u.ideeTitel, u.ideeText),
      abschnitt(u.nameTitel, u.nameText),
      abschnitt(u.kannTitel, u.kann),
      ...logoAbschnitte(t),
    );
  }
}
