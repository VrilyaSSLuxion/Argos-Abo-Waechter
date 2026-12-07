/**
 * @file Reiter „Abos & Zahlungen“: Tabelle aller Einträge (auf dem Handy als Karten).
 */
import { DatenValidator } from '../models/DatenValidator';
import { neuesAbo } from '../models/standardwerte';
import type { Abo, AboStatus } from '../models/typen';
import { ZahlungsRechner } from '../services/ZahlungsRechner';
import { kuendigungsAnzeige } from './anzeige';
import { h, type Kind } from './dom';
import { AboFormular } from './AboFormular';
import { abzeichen, auswahl, eingabe, knopf, meldung } from './komponenten/Bedienelemente';
import { Dialog } from './komponenten/Dialog';
import { GeraeteAuswahl } from './komponenten/GeraeteAuswahl';
import { info } from './komponenten/Info';
import { ReiterAnsicht } from './ReiterAnsicht';

/** Filter „alle“ oder ein Status. */
type StatusFilter = AboStatus | 'alle';

/** Eine Tabellenspalte. */
interface Spalte {
  name: string;
  info: string;
  klasse?: string;
  inhalt: (abo: Abo) => Kind | Kind[];
}

/**
 * Abo-Liste.
 */
export class AbosView extends ReiterAnsicht {
  /** Suchtext (bleibt beim Neuzeichnen erhalten). */
  private suche = '';
  private filter: StatusFilter = 'alle';

  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const t = this.t;
    const a = t.abos;
    const suchfeld = eingabe(this.suche, { type: 'search', placeholder: t.allgemein.suche, 'aria-label': t.allgemein.suche });
    const tabelle = h('div', { class: 'tabelle-rahmen' });
    suchfeld.addEventListener('input', () => {
      this.suche = suchfeld.value;
      tabelle.replaceChildren(this.tabelle());
    });
    const filter = auswahl<StatusFilter>(
      [['alle', a.alle], ...(['laeuft', 'nichtsAb', 'pruefen', 'gekuendigt'] as const).map((s) => [s, t.abostatus[s]] as const)],
      this.filter,
      (neu) => {
        this.filter = neu;
        tabelle.replaceChildren(this.tabelle());
      },
    );
    filter.setAttribute('aria-label', a.filterStatus);
    tabelle.append(this.tabelle());
    return h(
      'section',
      { class: 'seite' },
      this.seitenKopf(t.reiter.abos, t.reiterInfo.abos, [
        h('div', { class: 'werkzeug' }, suchfeld, info(t.allgemein.suche.replace(' …', ''), t.allgemein.sucheInfo)),
        h('div', { class: 'werkzeug' }, filter, info(a.filterStatus, a.info.filterStatus)),
        h('div', { class: 'werkzeug' }, knopf(`+ ${a.neu}`, () => void this.bearbeiten(null), { variante: 'gold' }), info(a.neu, a.neuInfo)),
      ]),
      tabelle,
    );
  }

  /** @returns Gefilterte, sortierte Abos. */
  private gefiltert(): Abo[] {
    const s = this.suche.trim().toLowerCase();
    return [...this.kontext.store.daten.abos]
      .filter((abo) => this.filter === 'alle' || abo.status === this.filter)
      .filter((abo) => !s || JSON.stringify(abo).toLowerCase().includes(s) || this.geraeteNamen(abo).toLowerCase().includes(s))
      .sort((x, y) => x.nr - y.nr);
  }

  /**
   * Namen der zugeordneten Geräte (für die Suche).
   * @param abo - Abo.
   * @returns Namen, durch Komma getrennt.
   */
  private geraeteNamen(abo: Abo): string {
    const geraete = this.kontext.store.daten.geraete;
    return abo.geraete.map((z) => geraete.find((g) => g.id === z.geraetId)?.name ?? '').join(', ');
  }

  /** @returns Spaltendefinitionen (Kündigungs-Spalte nur, wenn die Funktion an ist). */
  private spalten(): Spalte[] {
    const t = this.t;
    const a = t.abos;
    const i = a.info;
    const { i18n, store } = this.kontext;
    const heute = this.kontext.heute();
    const kurs = store.daten.einstellungen.usdZuEurKurs;
    const liste: Spalte[] = [
      { name: a.nr, info: i.nr, klasse: 'sp-nr', inhalt: (abo) => String(abo.nr) },
      { name: a.haendler, info: i.haendler, klasse: 'sp-haendler', inhalt: (abo) => h('strong', null, abo.haendler || t.allgemein.ohneName) },
      { name: a.beschreibung, info: i.beschreibung, klasse: 'sp-text', inhalt: (abo) => abo.beschreibung },
      { name: a.status, info: i.status, inhalt: (abo) => abzeichen(t.abostatus[abo.status], `status-${abo.status}`) },
      {
        name: a.euroMonat,
        info: i.euroMonat,
        klasse: 'sp-zahl',
        inhalt: (abo) => {
          const wert = ZahlungsRechner.euroProMonat(abo, kurs);
          return wert > 0 ? h('strong', null, i18n.betrag({ wert, waehrung: 'EUR' })) : '–';
        },
      },
      { name: a.betragRhythmus, info: i.betragRhythmus, klasse: 'sp-text', inhalt: (abo) => abo.betragText },
      { name: a.letzteZahlung, info: i.letzteZahlung, inhalt: (abo) => i18n.datum(ZahlungsRechner.letzteZahlung(abo, heute)) },
      { name: a.naechsteZahlung, info: i.naechsteZahlung, klasse: 'sp-naechste', inhalt: (abo) => this.naechsteZelle(abo, heute) },
    ];
    if (store.daten.einstellungen.funktionen.kuendigungsStatus) {
      liste.push({ name: a.kuendigung, info: i.kuendigung, inhalt: (abo) => kuendigungsAnzeige(i18n, abo, heute) });
    }
    liste.push(
      { name: a.zahlungsquelle, info: i.zahlungsquelle, klasse: 'sp-text', inhalt: (abo) => abo.zahlungsquelle },
      { name: a.account, info: i.account, klasse: 'sp-text', inhalt: (abo) => abo.account },
      { name: a.abrechnungsnr, info: i.abrechnungsnr, klasse: 'sp-mono', inhalt: (abo) => abo.abrechnungsnr },
      { name: a.geraete, info: i.geraete, klasse: 'sp-geraete', inhalt: (abo) => this.geraeteZelle(abo) },
      { name: a.hinweis, info: i.hinweis, klasse: 'sp-hinweis', inhalt: (abo) => abo.hinweis },
    );
    return liste;
  }

  /** @returns Tabelle (oder Hinweis bei leerer Liste). */
  private tabelle(): HTMLElement {
    const t = this.t;
    const abos = this.gefiltert();
    if (abos.length === 0) return h('p', { class: 'gedimmt leer' }, t.abos.keineEintraege);
    const spalten = this.spalten();
    return h(
      'table',
      { class: 'tabelle karten-auf-handy' },
      h('thead', null, h('tr', null, spalten.map((s) => h('th', { class: s.klasse }, h('span', { class: 'th-inhalt' }, s.name, info(s.name, s.info)))), h('th', { class: 'sp-aktionen' }))),
      h(
        'tbody',
        null,
        abos.map((abo) =>
          h(
            'tr',
            { class: `zeile-${abo.status}`, ondblclick: () => void this.bearbeiten(abo) },
            spalten.map((s) => h('td', { class: s.klasse, 'data-label': s.name }, s.inhalt(abo))),
            h(
              'td',
              { class: 'sp-aktionen' },
              h(
                'div',
                { class: 'zeile' },
                knopf('✎', () => void this.bearbeiten(abo), { klein: true, titel: t.allgemein.bearbeiten }),
                knopf('🗑', () => void this.loeschen(abo), { klein: true, variante: 'gefahr', titel: t.allgemein.loeschen }),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /**
   * Zelle „Nächste Zahlung“: berechnete Termine mit Countdown, sonst Text.
   * @param abo - Abo.
   * @param heute - Heute.
   * @returns Inhalt.
   */
  private naechsteZelle(abo: Abo, heute: string): Kind[] {
    const { i18n } = this.kontext;
    const anstehend = ZahlungsRechner.anstehend(abo, heute);
    if (anstehend.length === 0) return [h('span', { class: 'gedimmt' }, abo.naechsteZahlungText || '–')];
    return anstehend.map((z) =>
      h(
        'div',
        { class: 'naechste' },
        h('span', null, i18n.datum(z.datum)),
        ' ',
        h('span', { class: `countdown ${z.tage <= 2 ? 'countdown-bald' : ''}` }, i18n.countdown(z.tage)),
        anstehend.length > 1 ? h('span', { class: 'gedimmt' }, ` ${i18n.betrag(z.posten.betrag)}`) : null,
      ),
    );
  }

  /**
   * Zelle „PCs/Handys“ mit direkt bedienbarem Ausklappmenü.
   * @param abo - Abo.
   * @returns Menü-Element.
   */
  private geraeteZelle(abo: Abo): HTMLElement {
    const { store, i18n } = this.kontext;
    const modus = store.daten.einstellungen.geraeteStatusModus;
    const wahl = new GeraeteAuswahl(store.daten.geraete, abo.geraete, modus, i18n, (erg) => {
      erg.globaleStatus.forEach((status, id) => store.geraeteStatusSetzen(id, status));
      store.aboSpeichern({ ...DatenValidator.abo(abo), geraete: erg.zuordnungen });
    });
    return wahl.element;
  }

  /**
   * Öffnet das Formular.
   * @param abo - Zu bearbeitendes Abo oder null für ein neues.
   */
  private async bearbeiten(abo: Abo | null): Promise<void> {
    const { store, i18n } = this.kontext;
    const vorlage = abo ? DatenValidator.abo(JSON.parse(JSON.stringify(abo))) : neuesAbo(store.naechsteAboNr());
    const formular = new AboFormular(i18n, vorlage, store.daten.geraete, store.daten.einstellungen.geraeteStatusModus, abo === null);
    const ergebnis = await formular.oeffnen();
    if (!ergebnis) return;
    ergebnis.geraeteStatus.forEach((status, id) => store.geraeteStatusSetzen(id, status));
    store.aboSpeichern(ergebnis.abo);
    meldung(this.t.meldungen.gespeichert);
  }

  /**
   * Löscht nach Rückfrage.
   * @param abo - Abo.
   */
  private async loeschen(abo: Abo): Promise<void> {
    const t = this.t;
    const ok = await Dialog.bestaetigen(t.allgemein.loeschenTitel, this.kontext.i18n.f(t.allgemein.loeschenFrage, { name: abo.haendler }), t.allgemein.loeschen, t.allgemein.abbrechen, true);
    if (!ok) return;
    this.kontext.store.aboLoeschen(abo.id);
    meldung(t.meldungen.geloescht);
  }
}
