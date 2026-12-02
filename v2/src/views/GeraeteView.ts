/**
 * @file Reiter „Geräte“.
 */
import { neuesGeraet } from '../models/standardwerte';
import type { Geraet, GeraeteArt, GeraeteStatus } from '../models/typen';
import { h } from './dom';
import { abzeichen, auswahl, eingabe, feld, knopf, meldung, textfeld } from './komponenten/Bedienelemente';
import { Dialog } from './komponenten/Dialog';
import { info } from './komponenten/Info';
import { ReiterAnsicht } from './ReiterAnsicht';

/** Status-Reihenfolge. */
const STATUS: readonly GeraeteStatus[] = ['inBenutzung', 'kaputt', 'ausgemustert', 'unbekannt'];

/**
 * Geräte-Liste mit direkt änderbarem Status.
 */
export class GeraeteView extends ReiterAnsicht {
  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const t = this.t;
    const g = t.geraete;
    const geraete = this.kontext.store.daten.geraete;
    return h(
      'section',
      { class: 'seite' },
      this.seitenKopf(t.reiter.geraete, t.reiterInfo.geraete, [
        h('div', { class: 'werkzeug' }, knopf(`+ ${g.neu}`, () => void this.bearbeiten(null), { variante: 'gold' }), info(g.neu, g.neuInfo)),
      ]),
      geraete.length === 0
        ? h('p', { class: 'gedimmt leer' }, g.keineEintraege)
        : h('div', { class: 'tabelle-rahmen' }, this.tabelle(geraete)),
    );
  }

  /**
   * Tabelle der Geräte.
   * @param geraete - Geräte.
   * @returns Tabelle.
   */
  private tabelle(geraete: readonly Geraet[]): HTMLElement {
    const t = this.t;
    const g = t.geraete;
    const kopf = (name: string, text: string, klasse = ''): HTMLElement => h('th', { class: klasse }, h('span', { class: 'th-inhalt' }, name, info(name, text)));
    return h(
      'table',
      { class: 'tabelle karten-auf-handy' },
      h(
        'thead',
        null,
        h('tr', null, kopf(g.name, g.info.name), kopf(g.art, g.info.art), kopf(g.sim, g.info.sim), kopf(g.status, g.info.status), kopf(g.notiz, g.info.notiz, 'sp-hinweis'), kopf(g.genutztVon, g.info.genutztVon, 'sp-text'), h('th', { class: 'sp-aktionen' })),
      ),
      h(
        'tbody',
        null,
        geraete.map((geraet) => {
          const status = auswahl<GeraeteStatus>(STATUS.map((s) => [s, t.geraeteStatus[s]] as const), geraet.status, (neu) => {
            this.kontext.store.geraeteStatusSetzen(geraet.id, neu);
            meldung(t.meldungen.gespeichert);
          });
          status.classList.add('eingabe-klein', `geraet-${geraet.status}`);
          status.setAttribute('aria-label', g.status);
          return h(
            'tr',
            { ondblclick: () => void this.bearbeiten(geraet) },
            h('td', { 'data-label': g.name }, h('strong', null, geraet.name || t.allgemein.ohneName)),
            h('td', { 'data-label': g.art }, t.geraeteArt[geraet.art]),
            h('td', { 'data-label': g.sim, class: 'sp-mono' }, geraet.simNummer || '–'),
            h('td', { 'data-label': g.status }, status),
            h('td', { 'data-label': g.notiz, class: 'sp-hinweis' }, geraet.notiz),
            h('td', { 'data-label': g.genutztVon, class: 'sp-text' }, h('div', { class: 'zeile umbruch' }, this.genutztVon(geraet.id))),
            h(
              'td',
              { class: 'sp-aktionen' },
              h(
                'div',
                { class: 'zeile' },
                knopf('✎', () => void this.bearbeiten(geraet), { klein: true, titel: t.allgemein.bearbeiten }),
                knopf('🗑', () => void this.loeschen(geraet), { klein: true, variante: 'gefahr', titel: t.allgemein.loeschen }),
              ),
            ),
          );
        }),
      ),
    );
  }

  /**
   * Abos, die dieses Gerät nutzen.
   * @param id - Geräte-ID.
   * @returns Abzeichen.
   */
  private genutztVon(id: string): HTMLElement[] {
    return this.kontext.store.daten.abos
      .filter((a) => a.geraete.some((z) => z.geraetId === id))
      .map((a) => abzeichen(a.haendler, `status-${a.status}`));
  }

  /**
   * Formular zum Anlegen/Bearbeiten.
   * @param geraet - Gerät oder null für ein neues.
   */
  private async bearbeiten(geraet: Geraet | null): Promise<void> {
    const t = this.t;
    const g = t.geraete;
    const vorlage = geraet ? { ...geraet } : neuesGeraet();
    const name = eingabe(vorlage.name);
    const art = auswahl<GeraeteArt>((['pc', 'handy', 'tablet'] as const).map((a) => [a, t.geraeteArt[a]] as const), vorlage.art);
    // Als Text-Feld (nicht Zahl), damit die führende 0 erhalten bleibt.
    const sim = eingabe(vorlage.simNummer, { inputmode: 'tel', autocomplete: 'off' });
    const status = auswahl<GeraeteStatus>(STATUS.map((s) => [s, t.geraeteStatus[s]] as const), vorlage.status);
    const notiz = textfeld(vorlage.notiz);
    const ok = await Dialog.oeffnen<boolean>({
      titel: geraet ? g.titelBearbeiten : g.titelNeu,
      inhalt: h('div', { class: 'formular' }, h('div', { class: 'felder' }, feld(g.name, g.info.name, name), feld(g.art, g.info.art, art), feld(g.sim, g.info.sim, sim), feld(g.status, g.info.status, status), feld(g.notiz, g.info.notiz, notiz, true))),
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        {
          text: t.allgemein.speichern,
          wert: true,
          variante: 'primaer',
          pruefen: () => {
            if (name.value.trim()) return true;
            meldung(this.kontext.i18n.f(t.allgemein.pflichtfeld, { feld: g.name }), 'fehler');
            return false;
          },
        },
      ],
    });
    if (!ok) return;
    this.kontext.store.geraetSpeichern({
      ...vorlage,
      name: name.value.trim(),
      art: art.value as GeraeteArt,
      simNummer: sim.value.trim(),
      status: status.value as GeraeteStatus,
      notiz: notiz.value.trim(),
    });
    meldung(t.meldungen.gespeichert);
  }

  /**
   * Löscht nach Rückfrage.
   * @param geraet - Gerät.
   */
  private async loeschen(geraet: Geraet): Promise<void> {
    const t = this.t;
    const ok = await Dialog.bestaetigen(t.allgemein.loeschenTitel, this.kontext.i18n.f(t.allgemein.loeschenFrage, { name: geraet.name }), t.allgemein.loeschen, t.allgemein.abbrechen, true);
    if (!ok) return;
    this.kontext.store.geraetLoeschen(geraet.id);
    meldung(t.meldungen.geloescht);
  }
}
