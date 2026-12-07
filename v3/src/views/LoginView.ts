/**
 * @file Anmeldemaske: Tresor einrichten, entsperren oder von GitHub laden.
 */
import type { I18nService } from '../i18n/I18nService';
import type { SchutzModus, Sprache, TresorInhalt } from '../models/typen';
import { CryptoService, EntschluesselungsFehler } from '../services/CryptoService';
import type { ProfilService } from '../services/ProfilService';
import type { TresorService } from '../services/TresorService';
import type { SetFileDialoge } from './SetFileDialoge';
import { h } from './dom';
import { auswahl, eingabe, feld, knopf, meldung } from './komponenten/Bedienelemente';
import { info } from './komponenten/Info';
import { geheimnisFeld, geheimnisFeldModus, geheimnisPruefen } from './geheimnis';

/** Rückrufe der Anmeldemaske an den Controller. */
export interface LoginAktionen {
  /** Wird mit dem entschlüsselten Inhalt aufgerufen. */
  entsperrt: (inhalt: TresorInhalt) => void;
  /** Übersetzt Fehler in Meldungen. */
  fehlerText: (e: unknown) => string;
  /** Zeichnet die Maske neu (z. B. nach Profilwechsel). */
  neuZeichnen: () => void;
  /** Startet „Set-File öffnen“. */
  setFileOeffnen: () => void;
}

/**
 * Anmeldemaske.
 */
export class LoginView {
  private readonly beiEntsperrt: (inhalt: TresorInhalt) => void;
  private readonly fehlerText: (e: unknown) => string;
  /** Namensfeld, solange es noch gar kein Profil gibt. */
  private ersterName: HTMLInputElement | null = null;

  /**
   * @param i18n - Sprachdienst.
   * @param tresor - Tresor-Dienst.
   * @param profile - Profil-Verwaltung.
   * @param dialoge - Dialoge (für „Neues Profil“).
   * @param aktionen - Rückrufe an den Controller.
   */
  constructor(
    private readonly i18n: I18nService,
    private readonly tresor: TresorService,
    private readonly profile: ProfilService,
    private readonly dialoge: SetFileDialoge,
    private readonly aktionen: LoginAktionen,
  ) {
    this.beiEntsperrt = aktionen.entsperrt;
    this.fehlerText = aktionen.fehlerText;
  }

  /** @returns Profil-Auswahl (oder Namensfeld, wenn es noch keins gibt) und „Neues Profil“. */
  private profilZeile(): HTMLElement {
    const t = this.i18n.t;
    const liste = this.profile.liste();
    const aktiv = this.profile.aktiv();
    const neu = knopf(`＋ ${t.login.neuesProfil}`, async () => {
      const name = await this.dialoge.profilName();
      if (!name) return;
      const p = this.profile.anlegen(name);
      this.profile.waehlen(p.id);
      meldung(this.i18n.f(t.login.profilAngelegt, { name: p.name }));
      this.aktionen.neuZeichnen();
    });
    if (liste.length === 0 || !aktiv) {
      this.ersterName = eingabe('', { autocomplete: 'off', maxlength: '60', placeholder: 'Max Mustermann' });
      return h('div', { class: 'felder' }, feld(t.login.profilName, t.login.profilNameInfo, this.ersterName, true));
    }
    const wahl = auswahl<string>(liste.map((p) => [p.id, p.name] as const), aktiv.id, (id) => {
      this.profile.waehlen(id);
      this.aktionen.neuZeichnen();
    });
    return h('div', { class: 'profil-zeile' },
      feld(t.login.profil, t.login.profilInfo, wahl),
      h('span', { class: 'werkzeug' }, neu, info(t.login.neuesProfil, t.login.neuesProfilInfo)),
    );
  }

  /** Legt beim allerersten Start das Profil mit dem eingegebenen Namen an. */
  private profilSicherstellen(): void {
    if (this.profile.aktiv()) return;
    const p = this.profile.anlegen(this.ersterName?.value.trim() || 'Standard');
    this.profile.waehlen(p.id);
  }

  /**
   * Baut die Maske.
   * @param hinweis - Optionaler Hinweis oben (z. B. „automatisch gesperrt“).
   * @returns Element.
   */
  zeichnen(hinweis = ''): HTMLElement {
    const t = this.i18n.t;
    const vorhanden = this.tresor.vorhanden();
    const sprache = auswahl<Sprache>([['de', 'Deutsch'], ['en', 'English']], this.i18n.aktiv, (s) => this.i18n.setzen(s));
    sprache.setAttribute('aria-label', t.allgemein.sprache);
    return h(
      'main',
      { class: 'login' },
      h(
        'div',
        { class: 'login-karte karte' },
        h('div', { class: 'login-kopf' },
          h('img', { src: './icon.svg', alt: '', class: 'logo' }),
          h('div', null, h('h1', null, t.app.name), h('div', { class: 'gedimmt' }, t.app.untertitel)),
          h('div', { class: 'werkzeug login-sprache' }, sprache, info(t.allgemein.sprache, t.allgemein.spracheInfo)),
        ),
        hinweis ? h('p', { class: 'hinweis-box' }, hinweis) : null,
        !CryptoService.verfuegbar()
          ? h('p', { class: 'hinweis-box fehler' }, t.login.unsichererKontext)
          : [
              this.profilZeile(),
              vorhanden ? this.entsperren() : this.einrichten(),
              h('div', { class: 'trenner' }, h('span', null, t.login.oder)),
              this.vonGithub(vorhanden),
              h('div', { class: 'zeile login-setfile' },
                knopf(`📂 ${t.login.setFileOeffnen}`, () => this.aktionen.setFileOeffnen(), { variante: 'gold' }),
                info(t.login.setFileOeffnen, t.login.setFileOeffnenInfo),
              ),
            ],
      ),
    );
  }

  /** @returns Formular zum Entsperren. */
  private entsperren(): HTMLElement {
    const t = this.i18n.t;
    const modus: SchutzModus = this.tresor.schutzModus() ?? 'passwort';
    const name = modus === 'pin' ? t.login.pin : t.login.passwort;
    const feldGeheimnis = geheimnisFeld(modus, 'current-password');
    const los = knopf(this.i18n.f(t.login.entsperrenMit, { modus: name }), () => void ausfuehren(), { variante: 'primaer', typ: 'submit' });
    const ausfuehren = async (): Promise<void> => {
      if (!feldGeheimnis.value) return;
      los.disabled = true;
      try {
        this.beiEntsperrt(await this.tresor.entsperren(feldGeheimnis.value));
      } catch (e) {
        meldung(e instanceof EntschluesselungsFehler ? t.login.falsch : this.fehlerText(e), 'fehler');
        feldGeheimnis.select();
      } finally {
        los.disabled = false;
      }
    };
    const form = h('form', { class: 'formular', onsubmit: (e: Event) => { e.preventDefault(); void ausfuehren(); } },
      h('h2', null, t.login.titelEntsperren),
      feld(name, t.login.geheimnisInfo, feldGeheimnis, true),
      h('div', { class: 'zeile' }, los),
    );
    window.setTimeout(() => feldGeheimnis.focus());
    return form;
  }

  /** @returns Formular zum Einrichten eines neuen Tresors. */
  private einrichten(): HTMLElement {
    const t = this.i18n.t;
    let modus: SchutzModus = 'passwort';
    const neu = geheimnisFeld(modus, 'new-password');
    const wdh = geheimnisFeld(modus, 'new-password');
    const nameNeu = h('span', { class: 'feld-name' }, t.login.passwort);
    const modusWahl = auswahl<SchutzModus>([['passwort', t.login.passwort], ['pin', t.login.pin]], modus, (m) => {
      modus = m;
      geheimnisFeldModus(neu, m);
      geheimnisFeldModus(wdh, m);
      nameNeu.textContent = m === 'pin' ? t.login.pin : t.login.passwort;
    });
    const los = knopf(t.login.einrichten, () => void ausfuehren(), { variante: 'primaer', typ: 'submit' });
    const ausfuehren = async (): Promise<void> => {
      const fehler = geheimnisPruefen(t, modus, neu.value, wdh.value);
      if (fehler) {
        meldung(fehler, 'fehler');
        return;
      }
      los.disabled = true;
      try {
        this.profilSicherstellen();
        this.beiEntsperrt(await this.tresor.einrichten(neu.value, modus));
      } catch (e) {
        meldung(this.fehlerText(e), 'fehler');
      } finally {
        los.disabled = false;
      }
    };
    const feldNeu = h('div', { class: 'feld' }, h('div', { class: 'feld-kopf' }, nameNeu, info(`${t.login.passwort} / ${t.login.pin}`, t.login.geheimnisInfo)), neu);
    return h('form', { class: 'formular', onsubmit: (e: Event) => { e.preventDefault(); void ausfuehren(); } },
      h('h2', null, t.login.titelEinrichten),
      h('p', null, t.login.einrichtenText),
      h('p', { class: 'hinweis-box' }, t.login.warnung),
      h('div', { class: 'felder' },
        feld(t.login.schutzModus, t.login.schutzModusInfo, modusWahl, true),
        feldNeu,
        feld(t.login.wiederholen, t.login.wiederholenInfo, wdh),
      ),
      h('div', { class: 'zeile' }, los),
    );
  }

  /**
   * Ausklappbarer Bereich „Von GitHub laden“.
   * @param vorhanden - Existiert schon ein lokaler Tresor?
   * @returns Element.
   */
  private vonGithub(vorhanden: boolean): HTMLElement {
    const t = this.i18n.t;
    const g = t.einstellungen.github;
    const titel = vorhanden ? t.login.tresorZuruecksetzen : t.login.vonGithub;
    const besitzer = eingabe('VrilyaSSLuxion', { autocomplete: 'off', spellcheck: 'false' });
    const repo = eingabe('argos-abo-daten', { autocomplete: 'off', spellcheck: 'false' });
    const pfad = eingabe('tresor.argos.json', { autocomplete: 'off', spellcheck: 'false' });
    const zweig = eingabe('main', { autocomplete: 'off', spellcheck: 'false' });
    const token = eingabe('', { type: 'password', autocomplete: 'off', placeholder: 'github_pat_…' });
    const geheimnis = eingabe('', { type: 'password', autocomplete: 'current-password' });
    const los = knopf(t.login.vonGithubLaden, () => void ausfuehren(), { variante: 'gold', typ: 'submit' });
    const ausfuehren = async (): Promise<void> => {
      if (!besitzer.value.trim() || !repo.value.trim() || !pfad.value.trim() || !token.value.trim() || !geheimnis.value) {
        meldung(this.i18n.f(t.allgemein.pflichtfeld, { feld: `${g.besitzer}, ${g.repo}, ${g.pfad}, ${g.token}, ${t.login.passwort}/${t.login.pin}` }), 'fehler');
        return;
      }
      los.disabled = true;
      try {
        this.profilSicherstellen();
        const inhalt = await this.tresor.vonGitHubEinrichten(
          { besitzer: besitzer.value.trim(), repo: repo.value.trim(), pfad: pfad.value.trim(), zweig: zweig.value.trim() || 'main' },
          token.value.trim(),
          geheimnis.value,
        );
        this.beiEntsperrt(inhalt);
      } catch (e) {
        meldung(e instanceof EntschluesselungsFehler ? t.login.falsch : this.fehlerText(e), 'fehler');
      } finally {
        los.disabled = false;
      }
    };
    return h(
      'details',
      { class: 'aufklapp' },
      h('summary', null, titel, ' ', info(titel, vorhanden ? t.login.tresorZuruecksetzenInfo : t.login.vonGithubInfo)),
      h('form', { class: 'formular', onsubmit: (e: Event) => { e.preventDefault(); void ausfuehren(); } },
        h('div', { class: 'felder' },
          feld(g.besitzer, g.besitzerInfo, besitzer),
          feld(g.repo, g.repoInfo, repo),
          feld(g.pfad, g.pfadInfo, pfad),
          feld(g.zweig, g.zweigInfo, zweig),
          feld(g.token, g.tokenInfo, token, true),
          feld(`${t.login.passwort} / ${t.login.pin}`, t.login.geheimnisInfo, geheimnis, true),
        ),
        h('div', { class: 'zeile' }, los),
      ),
    );
  }
}
