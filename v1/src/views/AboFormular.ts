/**
 * @file Formular zum Anlegen/Bearbeiten eines Abos (im Dialog).
 */
import type { I18nService } from '../i18n/I18nService';
import type {
  Abo,
  AboStatus,
  Geraet,
  GeraeteStatus,
  GeraeteStatusModus,
  KuendigungsArt,
  Rhythmus,
  Waehrung,
  ZahlungsPosten,
} from '../models/typen';
import { neuerPosten } from '../models/standardwerte';
import { h } from './dom';
import { auswahl, datumsEingabe, eingabe, feld, knopf, meldung, textfeld, zahlenEingabe } from './komponenten/Bedienelemente';
import { Dialog } from './komponenten/Dialog';
import { GeraeteAuswahl } from './komponenten/GeraeteAuswahl';
import { info } from './komponenten/Info';

/** Ergebnis des Formulars. */
export interface AboFormularErgebnis {
  abo: Abo;
  /** Im Modus `global` geänderte Gerätestatus. */
  geraeteStatus: Map<string, GeraeteStatus>;
}

/** Eingabefelder eines Zahlungspostens. */
interface PostenFelder {
  id: string;
  bezeichnung: HTMLInputElement;
  betrag: HTMLInputElement;
  waehrung: HTMLSelectElement;
  rhythmus: HTMLSelectElement;
  naechste: HTMLInputElement;
  zeile: HTMLElement;
}

/**
 * Abo-Formular.
 */
export class AboFormular {
  private readonly posten: PostenFelder[] = [];
  private readonly postenListe = h('div', { class: 'posten-liste' });

  /**
   * @param i18n - Sprachdienst.
   * @param abo - Zu bearbeitendes Abo (Kopie).
   * @param geraete - Alle Geräte.
   * @param modus - Gerätestatus-Modus.
   * @param neu - true beim Anlegen.
   */
  constructor(
    private readonly i18n: I18nService,
    private readonly abo: Abo,
    private readonly geraete: readonly Geraet[],
    private readonly modus: GeraeteStatusModus,
    private readonly neu: boolean,
  ) {}

  /**
   * Öffnet das Formular.
   * @returns Ergebnis oder null bei Abbruch.
   */
  async oeffnen(): Promise<AboFormularErgebnis | null> {
    const t = this.i18n.t;
    const a = t.abos;
    const i = a.info;
    const abo = this.abo;

    const nr = zahlenEingabe(abo.nr, '1');
    const haendler = eingabe(abo.haendler, { required: true });
    const beschreibung = eingabe(abo.beschreibung);
    const status = auswahl<AboStatus>(
      (['laeuft', 'nichtsAb', 'pruefen', 'gekuendigt'] as const).map((s) => [s, t.abostatus[s]] as const),
      abo.status,
    );
    const betragText = eingabe(abo.betragText);
    const letzte = datumsEingabe(abo.letzteZahlung);
    const naechsteText = eingabe(abo.naechsteZahlungText);
    const kArt = auswahl<KuendigungsArt>(
      (['laeuft', 'gekuendigt', 'beendet'] as const).map((s) => [s, t.kuendigung[s]] as const),
      abo.kuendigung.art,
    );
    const gekuendigtAm = datumsEingabe(abo.kuendigung.gekuendigtAm);
    const laeuftBis = datumsEingabe(abo.kuendigung.laeuftBis);
    const ersparnisWert = zahlenEingabe(abo.ersparnisProJahr?.wert ?? null);
    const ersparnisWaehrung = this.waehrungsAuswahl(abo.ersparnisProJahr?.waehrung ?? 'EUR');
    const quelle = eingabe(abo.zahlungsquelle);
    const account = eingabe(abo.account);
    const abrechnung = eingabe(abo.abrechnungsnr);
    const hinweis = textfeld(abo.hinweis);
    let geraeteStatus = new Map<string, GeraeteStatus>();
    const geraeteWahl = new GeraeteAuswahl(this.geraete, abo.geraete, this.modus, this.i18n, (erg) => {
      geraeteStatus = new Map([...geraeteStatus, ...erg.globaleStatus]);
    });

    abo.posten.forEach((p) => this.postenHinzufuegen(p));

    const inhalt = h(
      'div',
      { class: 'formular' },
      this.abschnitt(a.allgemeinAbschnitt, [
        feld(a.nr, i.nr, nr),
        feld(a.haendler, i.haendler, haendler),
        feld(a.beschreibung, i.beschreibung, beschreibung, true),
        feld(a.status, i.status, status),
      ]),
      this.abschnitt(a.zahlungAbschnitt, [
        h(
          'div',
          { class: 'feld feld-breit' },
          h('div', { class: 'feld-kopf' }, h('span', { class: 'feld-name' }, a.posten), info(a.posten, i.posten)),
          this.postenListe,
          knopf(`+ ${a.postenNeu}`, () => this.postenHinzufuegen(neuerPosten(), true), { klein: true }),
        ),
        feld(a.betragRhythmus, i.betragRhythmus, betragText, true),
        feld(a.letzteZahlung, i.letzteZahlung, letzte),
        feld(a.naechsteZahlungText, i.naechsteZahlungText, naechsteText),
      ]),
      this.abschnitt(a.kuendigungAbschnitt, [
        feld(a.kuendigung, i.kuendigung, kArt),
        feld(a.gekuendigtAm, i.gekuendigtAm, gekuendigtAm),
        feld(a.laeuftBis, i.laeuftBis, laeuftBis),
        feld(a.ersparnis, i.ersparnis, h('div', { class: 'zeile' }, ersparnisWert, ersparnisWaehrung)),
      ]),
      this.abschnitt(a.zuordnungAbschnitt, [
        feld(a.zahlungsquelle, i.zahlungsquelle, quelle),
        feld(a.account, i.account, account),
        feld(a.abrechnungsnr, i.abrechnungsnr, abrechnung),
        feld(a.geraete, i.geraete, geraeteWahl.element),
        feld(a.hinweis, i.hinweis, hinweis, true),
      ]),
    );

    const ok = await Dialog.oeffnen<boolean>({
      titel: this.neu ? a.titelNeu : a.titelBearbeiten,
      inhalt,
      breit: true,
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        {
          text: t.allgemein.speichern,
          wert: true,
          variante: 'primaer',
          pruefen: () => {
            if (haendler.value.trim()) return true;
            meldung(this.i18n.f(t.allgemein.pflichtfeld, { feld: a.haendler }), 'fehler');
            haendler.focus();
            return false;
          },
        },
      ],
    });
    geraeteWahl.schliessen();
    if (!ok) return null;

    const ersparnis = ersparnisWert.value.trim() === '' ? null : { wert: Number(ersparnisWert.value), waehrung: ersparnisWaehrung.value as Waehrung };
    return {
      abo: {
        ...abo,
        nr: Number(nr.value) || abo.nr,
        haendler: haendler.value.trim(),
        beschreibung: beschreibung.value.trim(),
        status: status.value as AboStatus,
        posten: this.posten.map((p): ZahlungsPosten => ({
          id: p.id,
          bezeichnung: p.bezeichnung.value.trim(),
          betrag: { wert: Number(p.betrag.value) || 0, waehrung: p.waehrung.value as Waehrung },
          rhythmus: p.rhythmus.value as Rhythmus,
          naechsteZahlung: p.naechste.value || null,
        })),
        betragText: betragText.value.trim(),
        letzteZahlung: letzte.value || null,
        naechsteZahlungText: naechsteText.value.trim(),
        kuendigung: { art: kArt.value as KuendigungsArt, gekuendigtAm: gekuendigtAm.value || null, laeuftBis: laeuftBis.value || null },
        ersparnisProJahr: ersparnis,
        zahlungsquelle: quelle.value.trim(),
        account: account.value.trim(),
        abrechnungsnr: abrechnung.value.trim(),
        geraete: geraeteWahl.wert,
        hinweis: hinweis.value.trim(),
      },
      geraeteStatus,
    };
  }

  /**
   * Formularabschnitt mit Überschrift.
   * @param titel - Überschrift.
   * @param felder - Felder.
   * @returns Abschnitt.
   */
  private abschnitt(titel: string, felder: HTMLElement[]): HTMLElement {
    return h('fieldset', { class: 'abschnitt' }, h('legend', null, titel), h('div', { class: 'felder' }, felder));
  }

  /**
   * Währungsauswahl.
   * @param wert - Startwert.
   * @returns Auswahlliste.
   */
  private waehrungsAuswahl(wert: Waehrung): HTMLSelectElement {
    return auswahl<Waehrung>([['EUR', '€ EUR'], ['USD', '$ USD']], wert);
  }

  /**
   * Fügt eine Zeile für einen Zahlungsposten hinzu.
   * @param p - Posten.
   * @param fokus - Fokus auf das erste Feld setzen.
   */
  private postenHinzufuegen(p: ZahlungsPosten, fokus = false): void {
    const t = this.i18n.t;
    const a = t.abos;
    const felder: PostenFelder = {
      id: p.id,
      bezeichnung: eingabe(p.bezeichnung, { placeholder: a.postenBezeichnung, 'aria-label': a.postenBezeichnung }),
      betrag: zahlenEingabe(p.betrag.wert),
      waehrung: this.waehrungsAuswahl(p.betrag.waehrung),
      rhythmus: auswahl<Rhythmus>(
        (['monatlich', 'vierteljaehrlich', 'halbjaehrlich', 'jaehrlich', 'einmalig', 'keiner'] as const).map((r) => [r, t.rhythmus[r]] as const),
        p.rhythmus,
      ),
      naechste: datumsEingabe(p.naechsteZahlung),
      zeile: h('div'),
    };
    felder.betrag.setAttribute('aria-label', a.betrag);
    felder.naechste.setAttribute('aria-label', a.naechsteZahlung);
    felder.zeile = h(
      'div',
      { class: 'posten-zeile' },
      h('label', { class: 'mini' }, h('span', null, a.postenBezeichnung), felder.bezeichnung),
      h('label', { class: 'mini' }, h('span', null, a.betrag), felder.betrag),
      h('label', { class: 'mini' }, h('span', null, a.waehrung), felder.waehrung),
      h('label', { class: 'mini' }, h('span', null, a.rhythmus), felder.rhythmus),
      h('label', { class: 'mini' }, h('span', null, a.naechsteZahlung), felder.naechste),
      knopf(
        '✕',
        () => {
          felder.zeile.remove();
          this.posten.splice(this.posten.indexOf(felder), 1);
        },
        { variante: 'gefahr', klein: true, titel: a.postenEntfernen },
      ),
    );
    this.posten.push(felder);
    this.postenListe.append(felder.zeile);
    if (fokus) felder.bezeichnung.focus();
  }
}
