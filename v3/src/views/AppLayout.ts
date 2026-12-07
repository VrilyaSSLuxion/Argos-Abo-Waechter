/**
 * @file Grundgerüst nach dem Entsperren: Reiter-Menü links (auf dem Handy oben)
 * und Inhaltsbereich rechts.
 */
import type { AppKontext, ReiterId } from '../controllers/AppKontext';
import { REITER } from '../controllers/AppKontext';
import type { Einstellungen, Sprache } from '../models/typen';
import { anhaengen, h } from './dom';
import { auswahl, knopf } from './komponenten/Bedienelemente';
import { info } from './komponenten/Info';
import { logosDialogOeffnen } from './komponenten/LogoBedeutung';

/** Symbole der Reiter. */
const SYMBOL: Record<ReiterId, string> = {
  uebersicht: '◈',
  abos: '⟳',
  geraete: '▣',
  todos: '☑',
  einstellungen: '⚙',
  aenderungen: '✎',
  ueber: '✦',
};

/**
 * Layout mit Seitenleiste.
 */
export class AppLayout {
  readonly element: HTMLElement;
  /** Bereich, in den die Reiter-Ansicht gezeichnet wird. */
  readonly inhalt: HTMLElement;
  private readonly navi: HTMLElement;
  private readonly fuss: HTMLElement;

  /**
   * @param kontext - App-Kontext.
   */
  constructor(private readonly kontext: AppKontext) {
    this.navi = h('nav', { class: 'reiter-navi', 'aria-label': 'Reiter' });
    this.fuss = h('div', { class: 'seitenleiste-fuss' });
    this.inhalt = h('main', { class: 'inhalt', id: 'inhalt' });
    this.element = h(
      'div',
      { class: 'app' },
      h('aside', { class: 'seitenleiste' },
        h('div', { class: 'marke' }, h('img', { src: './icon.svg', alt: '', class: 'logo' }), h('div', { class: 'marke-text' }, h('strong', null, ''), h('span', { class: 'gedimmt' }, ''))),
        // v3: großes Logo unter dem Namen (wie ABEM Vault / ARGOS-Tracker); Klick öffnet „Logos“.
        h('button', { type: 'button', class: 'logo-seite', onclick: () => void logosDialogOeffnen(this.kontext.i18n.t) }, h('img', { src: './icon.svg', alt: '' })),
        this.navi,
        this.fuss,
      ),
      this.inhalt,
    );
    // Pfad relativ zur Seite (nicht zur CSS-Datei), damit es auch in der Windows-Version (file://) klappt.
    this.element.style.setProperty('--zeichen', "url('./zeichen.svg')");
  }

  /**
   * Aktualisiert Menü und Fußbereich (z. B. nach Sprachwechsel).
   * @param aktiv - Aktiver Reiter.
   * @param zaehler - Optionale Zähler je Reiter (z. B. offene To-dos).
   */
  aktualisieren(aktiv: ReiterId, zaehler: Partial<Record<ReiterId, number>>): void {
    const t = this.kontext.i18n.t;
    const marke = this.element.querySelector('.marke-text');
    if (marke) marke.replaceChildren(h('strong', null, t.app.name), h('span', { class: 'gedimmt' }, t.app.untertitel));
    this.navi.replaceChildren(
      ...REITER.map((id) =>
        h(
          'a',
          {
            href: `#/${id}`,
            class: `reiter${id === aktiv ? ' aktiv' : ''}`,
            'aria-current': id === aktiv ? 'page' : null,
            title: `${t.reiter[id]}: ${t.reiterInfo[id]}`,
          },
          h('span', { class: 'reiter-symbol', 'aria-hidden': 'true' }, SYMBOL[id]),
          h('span', { class: 'reiter-lang' }, t.reiter[id]),
          h('span', { class: 'reiter-kurz' }, t.reiterKurz[id]),
          zaehler[id] ? h('span', { class: 'zaehler' }, String(zaehler[id])) : null,
        ),
      ),
    );
    const sprache = auswahl<Sprache>([['de', 'DE · Deutsch'], ['en', 'EN · English']], this.kontext.i18n.aktiv, (s) => {
      // Beim „Nur ansehen“ wird nichts gespeichert – die Sprache gilt dann nur für die Anzeige.
      if (this.kontext.store.nurLesen) return this.kontext.i18n.setzen(s);
      const e = JSON.parse(JSON.stringify(this.kontext.store.daten.einstellungen)) as Einstellungen;
      e.sprache = s;
      this.kontext.store.einstellungenSetzen(e);
    });
    sprache.setAttribute('aria-label', t.allgemein.sprache);
    // v3: blasses Hintergrund-Zeichen (abschaltbar unter Einstellungen → Funktionen).
    this.element.classList.toggle('mit-zeichen', this.kontext.store.daten.einstellungen.funktionen.hintergrundZeichen);
    const logoKnopf = this.element.querySelector('.logo-seite');
    if (logoKnopf) logoKnopf.setAttribute('title', `${t.logos.knopf}: ${t.logos.knopfInfo}`);
    const sync = this.kontext.syncZustand();
    this.fuss.replaceChildren();
    const profil = this.kontext.profilAktuell();
    const ansehen = this.kontext.nurAnsehen();
    anhaengen(this.fuss, [
      h('div', { class: 'profil-name', title: `${t.login.profil}: ${t.login.profilInfo}` }, `👤 ${ansehen ?? profil?.name ?? ''}`),
      h('div', { class: 'werkzeug' }, sprache, info(t.allgemein.sprache, t.allgemein.spracheInfo)),
      knopf(`${t.logos.knopf} ▾`, () => void logosDialogOeffnen(t), { klein: true, titel: `${t.logos.knopf}: ${t.logos.knopfInfo}` }),
      this.kontext.tresor.syncVerbunden
        ? knopf(`⟳ ${t.einstellungen.github.jetzt}`, () => void this.kontext.syncJetzt(false), {
            klein: true,
            variante: sync.zustand === 'fehler' ? 'gefahr' : 'standard',
            titel: `${t.einstellungen.github.jetzt}: ${t.einstellungen.github.jetztInfo}${sync.text ? ` (${sync.text})` : ''}`,
          })
        : null,
      knopf(`🔒 ${t.allgemein.sperren}`, () => void this.kontext.sperren(), { klein: true, titel: `${t.einstellungen.jetztSperren}: ${t.einstellungen.jetztSperrenInfo}` }),
    ]);
    if (sync.zustand === 'laeuft') this.fuss.classList.add('sync-laeuft');
    else this.fuss.classList.remove('sync-laeuft');
  }
}
