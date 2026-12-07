/**
 * @file Reiter „Einstellungen“: Sprache, Funktionen, Erinnerungen, Geräte & Währung,
 * Schutz, Sync, Verlauf, Export/Import, Über.
 */
import { standardEinstellungen } from '../models/standardwerte';
import type { Einstellungen, Funktionen, GeraeteStatusModus, SchutzModus, SetFileLademodus, Sprache, VerlaufEintrag } from '../models/typen';
import { desktop } from '../services/DesktopBruecke';
import { h } from './dom';
import { auswahl, blockKopf, eingabe, feld, knopf, meldung, schalter, zahlenEingabe } from './komponenten/Bedienelemente';
import { Dialog } from './komponenten/Dialog';
import { info } from './komponenten/Info';
import { geheimnisFeld, geheimnisFeldModus, geheimnisPruefen } from './geheimnis';
import { ReiterAnsicht } from './ReiterAnsicht';

/** Version der App (wird im Abschnitt „Über“ gezeigt). */
export const APP_VERSION = 'v3 (3.0.0)';

/** Abschnitte in Anzeigereihenfolge. */
const ABSCHNITTE = ['sprache', 'funktionen', 'erinnerungen', 'darstellung', 'sicherheit', 'sync', 'profil', 'verlauf', 'export', 'standard', 'ueber'] as const;
type Abschnitt = (typeof ABSCHNITTE)[number];

/** Reihenfolge der Funktionsschalter. */
const FUNKTIONEN: readonly (keyof Funktionen)[] = ['erinnerungen', 'verlauf', 'kuendigungsStatus', 'statistik', 'benachrichtigungen', 'autoSync', 'setFiles', 'hintergrundZeichen'];

/**
 * Einstellungsseite.
 */
export class EinstellungenView extends ReiterAnsicht {
  /** Wie viele Verlaufseinträge sichtbar sind. */
  private verlaufAnzahl = 25;

  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const t = this.t;
    const navi = h(
      'nav',
      { class: 'unter-navi' },
      ABSCHNITTE.map((a) =>
        h('a', { href: `#einstellung-${a}`, class: 'unter-link', onclick: (e: Event) => { e.preventDefault(); document.getElementById(`einstellung-${a}`)?.scrollIntoView({ behavior: 'smooth' }); } }, t.einstellungen.abschnitt[a]),
      ),
    );
    return h(
      'section',
      { class: 'seite seite-einstellungen' },
      this.seitenKopf(t.reiter.einstellungen, t.reiterInfo.einstellungen),
      navi,
      h(
        'div',
        { class: 'einstellungs-raster' },
        this.karte('sprache', this.sprache()),
        this.karte('funktionen', this.funktionen()),
        this.karte('erinnerungen', this.erinnerungen()),
        this.karte('darstellung', this.darstellung()),
        this.karte('sicherheit', this.sicherheit()),
        this.karte('sync', this.sync()),
        this.karte('profil', this.profil()),
        this.karte('verlauf', this.verlauf()),
        this.karte('export', this.export()),
        this.karte('standard', this.standard()),
        this.karte('ueber', this.ueber()),
      ),
    );
  }

  /**
   * Karte für einen Abschnitt.
   * @param a - Abschnitt.
   * @param inhalt - Inhalt.
   * @returns Karte.
   */
  private karte(a: Abschnitt, inhalt: HTMLElement[]): HTMLElement {
    const t = this.t.einstellungen;
    return h('div', { class: `karte einstellung einstellung-${a}`, id: `einstellung-${a}` }, blockKopf(t.abschnitt[a], t.abschnittInfo[a], 'h2'), inhalt);
  }

  /**
   * Ändert die Einstellungen über den Datenspeicher (mit Verlauf).
   * @param fn - Ändert eine Kopie der Einstellungen.
   */
  private setzen(fn: (e: Einstellungen) => void): void {
    const kopie = JSON.parse(JSON.stringify(this.kontext.store.daten.einstellungen)) as Einstellungen;
    fn(kopie);
    this.kontext.store.einstellungenSetzen(kopie);
  }

  // ───────────────────────── Abschnitte ─────────────────────────

  /** @returns Sprachauswahl. */
  private sprache(): HTMLElement[] {
    const t = this.t;
    return [
      feld(
        t.allgemein.sprache,
        t.allgemein.spracheInfo,
        auswahl<Sprache>([['de', 'Deutsch'], ['en', 'English']], this.kontext.i18n.aktiv, (neu) => this.setzen((e) => (e.sprache = neu))),
      ),
    ];
  }

  /** @returns Funktionsschalter. */
  private funktionen(): HTMLElement[] {
    const t = this.t.einstellungen;
    const f = this.kontext.store.daten.einstellungen.funktionen;
    return FUNKTIONEN.map((name) =>
      schalter(t.funktion[name], t.funktionInfo[name], f[name], (an) => void this.funktionSetzen(name, an)),
    );
  }

  /**
   * Schaltet eine Funktion um (Benachrichtigungen brauchen die Erlaubnis des Browsers).
   * @param name - Funktion.
   * @param an - Neuer Zustand.
   */
  private async funktionSetzen(name: keyof Funktionen, an: boolean): Promise<void> {
    if (name === 'benachrichtigungen' && an && !(await this.kontext.benachrichtigung.erlaubnisAnfragen())) {
      meldung(this.t.einstellungen.benachrichtigungVerweigert, 'fehler');
      this.kontext.neuZeichnen();
      return;
    }
    this.setzen((e) => (e.funktionen[name] = an));
    if (name === 'autoSync' && an && this.kontext.tresor.syncVerbunden) void this.kontext.syncJetzt(true);
  }

  /** @returns Erinnerungs-Vorlauf. */
  private erinnerungen(): HTMLElement[] {
    const t = this.t.einstellungen;
    const vorlauf = zahlenEingabe(this.kontext.store.daten.einstellungen.erinnerungVorlaufTage, '1');
    vorlauf.min = '0';
    vorlauf.addEventListener('change', () => this.setzen((e) => (e.erinnerungVorlaufTage = Math.max(0, Math.round(Number(vorlauf.value) || 0)))));
    return [feld(t.vorlauf, t.vorlaufInfo, vorlauf)];
  }

  /** @returns Gerätestatus-Modus und Währungskurs. */
  private darstellung(): HTMLElement[] {
    const t = this.t.einstellungen;
    const e = this.kontext.store.daten.einstellungen;
    const kurs = zahlenEingabe(e.usdZuEurKurs, '0.0001');
    kurs.addEventListener('change', () => {
      const wert = Number(kurs.value);
      if (wert > 0) this.setzen((x) => (x.usdZuEurKurs = wert));
    });
    return [
      feld(
        t.statusModus,
        t.statusModusInfo,
        auswahl<GeraeteStatusModus>([['global', t.statusModusGlobal], ['proAbo', t.statusModusProAbo]], e.geraeteStatusModus, (neu) => this.setzen((x) => (x.geraeteStatusModus = neu))),
      ),
      feld(t.kurs, t.kursInfo, kurs),
    ];
  }

  /** @returns Passwort/PIN ändern und automatische Sperre. */
  private sicherheit(): HTMLElement[] {
    const t = this.t;
    const es = t.einstellungen;
    const { tresor, i18n, store } = this.kontext;
    const aktuell: SchutzModus = tresor.schutzModus() ?? 'passwort';
    let modus: SchutzModus = aktuell;
    const neu = geheimnisFeld(modus, 'new-password');
    const wdh = geheimnisFeld(modus, 'new-password');
    const modusWahl = auswahl<SchutzModus>([['passwort', t.login.passwort], ['pin', t.login.pin]], modus, (m) => {
      modus = m;
      geheimnisFeldModus(neu, m);
      geheimnisFeldModus(wdh, m);
    });
    const aendern = knopf(es.schutzAendern, async () => {
      const fehler = geheimnisPruefen(t, modus, neu.value, wdh.value);
      if (fehler) {
        meldung(fehler, 'fehler');
        return;
      }
      aendern.disabled = true;
      try {
        await tresor.geheimnisAendern(neu.value, modus, store.tresorInhalt);
        meldung(es.geaendert);
        this.kontext.neuZeichnen();
      } catch (e) {
        meldung(this.kontext.fehlerText(e), 'fehler');
      } finally {
        aendern.disabled = false;
      }
    }, { variante: 'primaer' });
    const sperre = zahlenEingabe(store.daten.einstellungen.autoSperreMinuten, '1');
    sperre.min = '0';
    sperre.addEventListener('change', () => this.setzen((e) => (e.autoSperreMinuten = Math.max(0, Math.round(Number(sperre.value) || 0)))));
    return [
      h('p', null, i18n.f(es.schutzAktuell, { modus: aktuell === 'pin' ? t.login.pin : t.login.passwort })),
      h(
        'div',
        { class: 'felder' },
        feld(t.login.schutzModus, t.login.schutzModusInfo, modusWahl),
        feld(es.neuesGeheimnis, t.login.geheimnisInfo, neu),
        feld(t.login.wiederholen, t.login.wiederholenInfo, wdh),
      ),
      h('div', { class: 'zeile' }, aendern, info(es.schutzAendern, es.schutzAendernInfo)),
      h('hr'),
      feld(es.autoSperre, es.autoSperreInfo, sperre),
      h('div', { class: 'zeile' }, knopf(`🔒 ${es.jetztSperren}`, () => void this.kontext.sperren()), info(es.jetztSperren, es.jetztSperrenInfo)),
    ];
  }

  /** @returns GitHub-Sync-Einstellungen. */
  private sync(): HTMLElement[] {
    const t = this.t;
    const g = t.einstellungen.github;
    const { tresor, i18n, store } = this.kontext;
    const syncInfo = tresor.syncInfo();
    const k = syncInfo?.konfig ?? { besitzer: 'VrilyaSSLuxion', repo: 'argos-abo-daten', pfad: 'tresor.argos.json', zweig: 'main' };
    const besitzer = eingabe(k.besitzer, { autocomplete: 'off', spellcheck: 'false' });
    const repo = eingabe(k.repo, { autocomplete: 'off', spellcheck: 'false' });
    const pfad = eingabe(k.pfad, { autocomplete: 'off', spellcheck: 'false' });
    const zweig = eingabe(k.zweig, { autocomplete: 'off', spellcheck: 'false' });
    const token = eingabe('', { type: 'password', autocomplete: 'off', placeholder: syncInfo?.tokenVorhanden ? g.tokenGespeichert : 'github_pat_…' });

    const zustand = this.kontext.syncZustand();
    const statusText = !tresor.syncVerbunden
      ? g.nichtEingerichtet
      : zustand.zustand === 'fehler'
        ? i18n.f(g.fehler, { text: zustand.text })
        : syncInfo?.letzterSync
          ? i18n.f(g.letzterSync, { zeit: i18n.zeitpunkt(syncInfo.letzterSync) })
          : '';

    const speichern = knopf(g.speichern, async () => {
      if (!besitzer.value.trim() || !repo.value.trim() || !pfad.value.trim()) {
        meldung(i18n.f(t.allgemein.pflichtfeld, { feld: `${g.besitzer} / ${g.repo} / ${g.pfad}` }), 'fehler');
        return;
      }
      if (!token.value.trim() && !syncInfo?.tokenVorhanden) {
        meldung(i18n.f(t.allgemein.pflichtfeld, { feld: g.token }), 'fehler');
        return;
      }
      try {
        await tresor.syncKonfigSetzen(
          { besitzer: besitzer.value.trim(), repo: repo.value.trim(), pfad: pfad.value.trim(), zweig: zweig.value.trim() || 'main' },
          token.value.trim() || null,
        );
        meldung(t.meldungen.gespeichert);
        await this.testen();
      } catch (e) {
        meldung(this.kontext.fehlerText(e), 'fehler');
      }
      this.kontext.neuZeichnen();
    }, { variante: 'primaer' });

    const teile: (HTMLElement | null)[] = [
      h('div', { class: 'felder' },
        feld(g.besitzer, g.besitzerInfo, besitzer),
        feld(g.repo, g.repoInfo, repo),
        feld(g.pfad, g.pfadInfo, pfad),
        feld(g.zweig, g.zweigInfo, zweig),
        feld(g.token, g.tokenInfo, token, true),
      ),
      h('div', { class: 'zeile umbruch' },
        speichern,
        h('span', { class: 'werkzeug' }, knopf(g.testen, () => void this.testen(), { deaktiviert: !tresor.syncVerbunden }), info(g.testen, g.testenInfo)),
        h('span', { class: 'werkzeug' }, knopf(`⟳ ${g.jetzt}`, () => void this.kontext.syncJetzt(false), { variante: 'gold', deaktiviert: !tresor.syncVerbunden }), info(g.jetzt, g.jetztInfo)),
        h('span', { class: 'werkzeug' }, knopf(g.trennen, () => void this.syncEntfernen(), { variante: 'gefahr', deaktiviert: syncInfo === null }), info(g.trennen, g.trennenInfo)),
      ),
      h('p', { class: `sync-status sync-${tresor.syncVerbunden ? zustand.zustand : 'aus'}` }, statusText),
      !store.daten.einstellungen.funktionen.autoSync && tresor.syncVerbunden
        ? h('p', { class: 'gedimmt' }, `${t.einstellungen.funktion.autoSync}: ${t.einstellungen.funktionInfo.autoSync}`)
        : null,
    ];
    return teile.filter((x): x is HTMLElement => x !== null);
  }

  /** Testet die GitHub-Verbindung und meldet das Ergebnis. */
  private async testen(): Promise<void> {
    const g = this.t.einstellungen.github;
    try {
      const privat = await this.kontext.tresor.verbindungTesten();
      meldung(privat ? g.ok : g.oeffentlich, privat ? 'ok' : 'fehler');
    } catch (e) {
      meldung(this.kontext.fehlerText(e), 'fehler');
    }
  }

  /** Entfernt den Sync auf diesem Gerät nach Rückfrage. */
  private async syncEntfernen(): Promise<void> {
    const t = this.t;
    const g = t.einstellungen.github;
    if (!(await Dialog.bestaetigen(g.trennen, g.trennenInfo, t.allgemein.ja, t.allgemein.abbrechen, true))) return;
    this.kontext.tresor.syncEntfernen();
    this.kontext.neuZeichnen();
  }

  /** @returns Verlaufsliste mit Rückgängig/Wiederherstellen. */
  private verlauf(): HTMLElement[] {
    const t = this.t;
    const es = t.einstellungen;
    const { store, i18n } = this.kontext;
    const max = zahlenEingabe(store.daten.einstellungen.verlaufMaxEintraege, '10');
    max.min = '10';
    max.addEventListener('change', () => this.setzen((e) => (e.verlaufMaxEintraege = Math.max(10, Math.round(Number(max.value) || 10)))));
    const eintraege = store.verlauf;
    const teile: HTMLElement[] = [feld(es.verlaufMax, es.verlaufMaxInfo, max)];
    if (!store.daten.einstellungen.funktionen.verlauf) teile.push(h('p', { class: 'gedimmt' }, es.verlaufAus));
    if (eintraege.length === 0) {
      teile.push(h('p', { class: 'gedimmt' }, es.verlaufLeer));
      return teile;
    }
    teile.push(
      h('h3', null, `${es.verlaufListe} (${eintraege.length})`),
      h(
        'ul',
        { class: 'verlauf-liste' },
        eintraege.slice(0, this.verlaufAnzahl).map((e) =>
          h(
            'li',
            { class: 'verlauf-zeile' },
            h('span', { class: 'verlauf-zeit' }, i18n.zeitpunkt(e.zeitpunkt)),
            h('span', { class: 'verlauf-text' }, h('strong', null, t.verlauf.bereich[e.bereich]), ` ${t.verlauf.aktion[e.aktion]}`, e.titel ? `: ${e.titel}` : ''),
            h(
              'span',
              { class: 'zeile' },
              knopf(es.rueckgaengig, () => this.rueckgaengig(e), { klein: true, titel: `${es.rueckgaengig}: ${es.rueckgaengigInfo}` }),
              knopf(es.bisHier, () => void this.bisHier(e), { klein: true, variante: 'gold', titel: `${es.bisHier}: ${es.bisHierInfo}` }),
            ),
          ),
        ),
      ),
    );
    if (eintraege.length > this.verlaufAnzahl) {
      teile.push(knopf(es.zeigeMehr, () => {
        this.verlaufAnzahl += 50;
        this.kontext.neuZeichnen();
      }, { klein: true }));
    }
    return teile;
  }

  /**
   * Macht eine einzelne Änderung rückgängig.
   * @param e - Verlaufseintrag.
   */
  private rueckgaengig(e: VerlaufEintrag): void {
    const t = this.t;
    const titel = this.kontext.i18n.f(t.verlauf.rueckgaengigVon, { titel: `${t.verlauf.bereich[e.bereich]} ${t.verlauf.aktion[e.aktion]}${e.titel ? `: ${e.titel}` : ''}` });
    this.kontext.store.rueckgaengig(e.id, titel);
    meldung(t.meldungen.rueckgaengig);
  }

  /**
   * Stellt den Stand vor einer Änderung wieder her.
   * @param e - Verlaufseintrag.
   */
  private async bisHier(e: VerlaufEintrag): Promise<void> {
    const t = this.t;
    const { i18n, store } = this.kontext;
    const zeit = i18n.zeitpunkt(e.zeitpunkt);
    if (!(await Dialog.bestaetigen(t.einstellungen.bisHier, i18n.f(t.einstellungen.bisHierFrage, { zeit }), t.einstellungen.bisHier, t.allgemein.abbrechen))) return;
    store.wiederherstellenBis(e.id, i18n.f(t.verlauf.wiederherstellungAuf, { zeit }));
    meldung(t.meldungen.wiederhergestellt);
  }

  /** @returns Export- und Import-Knöpfe. */
  private export(): HTMLElement[] {
    const t = this.t;
    const es = t.einstellungen;
    const { exporter, store, tresor, i18n } = this.kontext;
    return [
      h('div', { class: 'zeile umbruch' },
        h('span', { class: 'werkzeug' }, knopf(es.exportJson, () => {
          const name = exporter.exportKlar(store.tresorInhalt);
          meldung(i18n.f(t.meldungen.exportiert, { datei: name }));
        }), info(es.exportJson, es.exportJsonInfo)),
        h('span', { class: 'werkzeug' }, knopf(es.exportVerschluesselt, async () => {
          try {
            const name = exporter.exportVerschluesselt(await tresor.containerErzeugen(store.tresorInhalt));
            meldung(i18n.f(t.meldungen.exportiert, { datei: name }));
          } catch (e) {
            meldung(this.kontext.fehlerText(e), 'fehler');
          }
        }, { variante: 'primaer' }), info(es.exportVerschluesselt, es.exportVerschluesseltInfo)),
        h('span', { class: 'werkzeug' }, knopf(es.importieren, () => void this.kontext.importieren(), { variante: 'gold' }), info(es.importieren, es.importierenInfo)),
      ),
    ];
  }

  /** @returns Profil umbenennen/wechseln und Set-Files. */
  private profil(): HTMLElement[] {
    const t = this.t;
    const es = t.einstellungen;
    const s = t.setFile;
    const k = this.kontext;
    const profil = k.profilAktuell();
    const teile: HTMLElement[] = [];
    if (profil) {
      const name = eingabe(profil.name, { autocomplete: 'off', maxlength: '60' });
      teile.push(
        feld(es.profilAktuell, es.profilAktuellInfo, h('div', { class: 'zeile' }, name, knopf(es.profilUmbenennen, () => k.profilUmbenennen(name.value), { variante: 'primaer' }))),
      );
    }
    teile.push(h('div', { class: 'zeile' }, knopf(`⇄ ${es.profilWechseln}`, () => void k.sperren()), info(es.profilWechseln, es.profilWechselnInfo)));
    teile.push(h('hr'));
    const e = k.store.daten.einstellungen;
    if (!e.funktionen.setFiles) {
      teile.push(h('p', { class: 'gedimmt' }, s.aus));
      return teile;
    }
    teile.push(
      h('div', { class: 'zeile umbruch' },
        h('span', { class: 'werkzeug' }, knopf(`💾 ${s.speichern}`, () => void k.setFileSpeichern(), { variante: 'primaer', deaktiviert: profil === null }), info(s.speichern, s.speichernInfo)),
        h('span', { class: 'werkzeug' }, knopf(`📂 ${s.oeffnen}`, () => void k.setFileOeffnen(), { variante: 'gold' }), info(s.oeffnen, s.oeffnenInfo)),
        k.setFiles.mitOrdner
          ? h('span', { class: 'werkzeug' }, knopf(s.ordnerZeigen, () => void desktop()?.ordnerZeigen()), info(s.ordnerZeigen, s.ordnerZeigenInfo))
          : null,
      ),
      feld(
        s.lademodus,
        s.lademodusInfo,
        auswahl<SetFileLademodus>(
          [['fragen', s.lademodusFragen], ['profil', s.modusProfil], ['uebernehmen', s.modusUebernehmen], ['ansehen', s.modusAnsehen]],
          e.setFileLademodus,
          (neu) => this.setzen((x) => (x.setFileLademodus = neu)),
        ),
      ),
    );
    return teile;
  }

  /** @returns Knopf „Auf Standardeinstellungen zurücksetzen“. */
  private standard(): HTMLElement[] {
    const t = this.t;
    const es = t.einstellungen;
    return [
      h('div', { class: 'zeile' },
        knopf(`↺ ${es.standardZuruecksetzen}`, async () => {
          if (!(await Dialog.bestaetigen(es.standardZuruecksetzen, es.standardFrage, es.standardZuruecksetzen, t.allgemein.abbrechen, true))) return;
          const sprache = this.kontext.store.daten.einstellungen.sprache;
          this.kontext.store.einstellungenSetzen({ ...standardEinstellungen(), sprache });
          meldung(es.standardOk);
        }, { variante: 'gefahr' }),
        info(es.standardZuruecksetzen, es.standardZuruecksetzenInfo),
      ),
    ];
  }

  /** @returns Version und Speicherort. */
  private ueber(): HTMLElement[] {
    const es = this.t.einstellungen;
    const sync = this.kontext.tresor.syncInfo();
    return [
      h('dl', { class: 'werte' },
        h('dt', null, es.version), h('dd', null, APP_VERSION),
        h('dt', null, es.speicherort), h('dd', null, sync ? this.kontext.i18n.f(es.speicherortGithub, { repo: `${sync.konfig.besitzer}/${sync.konfig.repo}` }) : es.speicherortLokal),
      ),
    ];
  }
}
