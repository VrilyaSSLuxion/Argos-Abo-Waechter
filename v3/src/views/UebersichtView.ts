/**
 * @file Reiter „Übersicht“ (Dashboard).
 */
import type { Waehrung } from '../models/typen';
import { restText } from './anzeige';
import { h } from './dom';
import { abzeichen, blockKopf, knopf } from './komponenten/Bedienelemente';
import { info } from './komponenten/Info';
import { ReiterAnsicht } from './ReiterAnsicht';

/**
 * Übersicht: Summen, nächste Zahlungen, Erinnerungen, Kündigungen, Statistik.
 */
export class UebersichtView extends ReiterAnsicht {
  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const t = this.t;
    const { i18n, store, auswertung } = this.kontext;
    const daten = store.daten;
    const f = daten.einstellungen.funktionen;
    const heute = this.kontext.heute();
    const stat = auswertung.statistik(daten);
    const eur = (wert: number): string => i18n.betrag({ wert, waehrung: 'EUR' });

    const seite = h('section', { class: 'seite' }, this.seitenKopf(t.reiter.uebersicht, t.reiterInfo.uebersicht));

    if (daten.abos.length === 0) {
      seite.append(
        h(
          'div',
          { class: 'karte karte-leer' },
          h('h2', null, t.uebersicht.leerTitel),
          h('p', null, t.uebersicht.leerText),
          h('div', { class: 'zeile' }, knopf(t.uebersicht.importieren, () => void this.kontext.importieren(), { variante: 'gold', titel: t.uebersicht.importierenInfo }), info(t.uebersicht.importieren, t.uebersicht.importierenInfo)),
        ),
      );
      return seite;
    }

    // ── Kennzahlen ──
    const kacheln = h(
      'div',
      { class: 'kacheln' },
      this.kachel(t.uebersicht.monatlich, t.uebersicht.monatlichInfo, eur(stat.monatlich), i18n.f(t.uebersicht.laufend, { n: stat.laufend }), true),
      this.kachel(t.uebersicht.jaehrlich, t.uebersicht.jaehrlichInfo, eur(stat.jaehrlich), ''),
      f.statistik ? this.kachel(t.uebersicht.ersparnis, t.uebersicht.ersparnisInfo, this.ersparnisText(stat.ersparnis), stat.ersparnisEuro > 0 ? i18n.f(t.uebersicht.umgerechnet, { betrag: eur(stat.ersparnisEuro) }) : '') : null,
      f.statistik ? this.kachel(t.uebersicht.offeneTodos, t.reiterInfo.todos, String(stat.offeneTodos), '', false, () => this.kontext.reiterWechseln('todos')) : null,
    );
    seite.append(kacheln);

    const raster = h('div', { class: 'raster' });
    seite.append(raster);

    // ── Erinnerungen ──
    if (f.erinnerungen) {
      const vorlauf = daten.einstellungen.erinnerungVorlaufTage;
      const liste = auswertung.erinnerungen(daten, heute);
      raster.append(
        h(
          'div',
          { class: 'karte karte-gold' },
          blockKopf(t.uebersicht.erinnerungen, i18n.f(t.uebersicht.erinnerungenInfo, { n: vorlauf })),
          liste.length === 0
            ? h('p', { class: 'gedimmt' }, i18n.f(t.uebersicht.keineErinnerungen, { n: vorlauf }))
            : h(
                'ul',
                { class: 'liste' },
                liste.map((e) =>
                  h(
                    'li',
                    { class: 'liste-zeile' },
                    h('span', { class: `countdown ${e.tage < 0 ? 'countdown-alt' : e.tage <= 2 ? 'countdown-bald' : ''}` }, i18n.countdown(e.tage)),
                    h('span', { class: 'liste-haupt' }, h('strong', null, e.titel), e.zusatz ? h('span', { class: 'gedimmt' }, ` · ${e.zusatz}`) : null),
                    abzeichen(t.erinnerungArt[e.art], `art-${e.art}`),
                    h('span', { class: 'liste-rechts' }, e.zahlung ? i18n.betrag(e.zahlung.posten.betrag) : i18n.datum(e.datum)),
                  ),
                ),
              ),
        ),
      );
    }

    // ── Nächste Zahlungen ──
    const naechste = auswertung.naechsteZahlungen(daten, heute);
    raster.append(
      h(
        'div',
        { class: 'karte' },
        blockKopf(t.uebersicht.naechste, t.uebersicht.naechsteInfo),
        naechste.length === 0
          ? h('p', { class: 'gedimmt' }, t.uebersicht.keineZahlungen)
          : h(
              'ul',
              { class: 'liste' },
              naechste.map((z) =>
                h(
                  'li',
                  { class: 'liste-zeile' },
                  h('span', { class: 'datum' }, i18n.datum(z.datum)),
                  h('span', { class: `countdown ${z.tage <= 2 ? 'countdown-bald' : ''}` }, i18n.countdown(z.tage)),
                  h('span', { class: 'liste-haupt' }, h('strong', null, z.abo.haendler), z.posten.bezeichnung ? h('span', { class: 'gedimmt' }, ` · ${z.posten.bezeichnung}`) : null),
                  h('span', { class: 'liste-rechts betrag' }, i18n.betrag(z.posten.betrag)),
                ),
              ),
            ),
      ),
    );

    // ── Kündigungen ──
    if (f.kuendigungsStatus) {
      const liste = auswertung.kuendigungen(daten, heute);
      raster.append(
        h(
          'div',
          { class: 'karte' },
          blockKopf(t.uebersicht.kuendigungen, t.uebersicht.kuendigungenInfo),
          liste.length === 0
            ? h('p', { class: 'gedimmt' }, t.uebersicht.keineKuendigungen)
            : h(
                'ul',
                { class: 'liste' },
                liste.map(({ abo, rest }) =>
                  h(
                    'li',
                    { class: 'liste-zeile' },
                    h('span', { class: 'liste-haupt' }, h('strong', null, abo.haendler), h('span', { class: 'gedimmt' }, ` · ${abo.beschreibung}`)),
                    h(
                      'span',
                      { class: 'liste-rechts' },
                      abo.kuendigung.art === 'beendet'
                        ? abzeichen(t.kuendigung.beendet, 'kuendigung-beendet')
                        : [
                            abo.kuendigung.laeuftBis ? h('span', null, i18n.f(t.kuendigung.gekuendigtBis, { datum: i18n.datum(abo.kuendigung.laeuftBis) }), ' ') : null,
                            rest !== null ? abzeichen(restText(i18n, rest), rest <= 30 ? 'rest-bald' : 'rest') : null,
                          ],
                    ),
                  ),
                ),
              ),
        ),
      );
    }

    // ── Statistik ──
    if (f.statistik) {
      const s = stat.nachStatus;
      raster.append(
        h(
          'div',
          { class: 'karte' },
          blockKopf(t.uebersicht.statistik, t.uebersicht.statistikInfo),
          h(
            'dl',
            { class: 'werte' },
            h('dt', null, t.uebersicht.monatlich), h('dd', null, eur(stat.monatlich)),
            h('dt', null, t.uebersicht.jaehrlich), h('dd', null, eur(stat.jaehrlich)),
            h('dt', null, t.uebersicht.aktiveAbos), h('dd', null, String(stat.laufend)),
            h('dt', null, t.uebersicht.gekuendigteAbos), h('dd', null, String(stat.gekuendigt)),
            h('dt', null, t.uebersicht.ersparnis), h('dd', { class: 'gold' }, this.ersparnisText(stat.ersparnis)),
          ),
          h('div', { class: 'block-kopf klein' }, h('h4', null, t.uebersicht.nachStatus, ' ', info(t.uebersicht.nachStatus, t.uebersicht.nachStatusInfo))),
          h(
            'div',
            { class: 'zeile umbruch' },
            (['laeuft', 'nichtsAb', 'pruefen', 'gekuendigt'] as const).map((st) => abzeichen(`${t.abostatus[st]}: ${s[st]}`, `status-${st}`)),
          ),
        ),
      );
    }
    return seite;
  }

  /**
   * Kennzahl-Kachel.
   * @param name - Titel.
   * @param erklaerung - ⓘ-Text.
   * @param wert - Großer Wert.
   * @param unten - Kleiner Text darunter.
   * @param gross - Hervorgehoben.
   * @param klick - Optional: Aktion bei Klick.
   * @returns Kachel.
   */
  private kachel(name: string, erklaerung: string, wert: string, unten: string, gross = false, klick?: () => void): HTMLElement {
    return h(
      'div',
      { class: `kachel${gross ? ' kachel-gross' : ''}${klick ? ' klickbar' : ''}`, onclick: klick },
      h('div', { class: 'kachel-name' }, name, ' ', info(name, erklaerung)),
      h('div', { class: 'kachel-wert' }, wert),
      unten ? h('div', { class: 'kachel-unten' }, unten) : null,
    );
  }

  /**
   * Ersparnis je Währung als Text.
   * @param e - Ersparnis je Währung.
   * @returns z. B. „856,09 € + 1.439,88 $“.
   */
  private ersparnisText(e: Partial<Record<Waehrung, number>>): string {
    const teile = (Object.entries(e) as [Waehrung, number][]).map(([waehrung, wert]) => this.kontext.i18n.betrag({ wert, waehrung }));
    return teile.length ? teile.join(' + ') : '–';
  }
}
