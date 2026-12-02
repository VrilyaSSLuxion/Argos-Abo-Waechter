/**
 * @file Dialoge rund um Set-Files: Speichern (Name, Passwort/PIN, Speicherorte),
 * Quelle wählen, Datei aus einer Liste wählen, Passwort abfragen, Lademodus wählen.
 * Die Dialoge fragen nur ab – was danach passiert, entscheidet der Controller.
 */
import type { I18nService } from '../i18n/I18nService';
import type { AppDaten, SchutzModus } from '../models/typen';
import type { SetEintrag } from '../services/SetFileService';
import { h } from './dom';
import { auswahl, eingabe, feld, meldung } from './komponenten/Bedienelemente';
import { Dialog } from './komponenten/Dialog';
import { info } from './komponenten/Info';
import { geheimnisFeld, geheimnisFeldModus, geheimnisPruefen } from './geheimnis';

/** Eingaben aus dem Speichern-Dialog. */
export interface SetSpeichernWahl {
  name: string;
  geheimnis: string;
  modus: SchutzModus;
  /** Ordner „Set-Files“ (Windows-Version) bzw. Download (Browser). */
  lokal: boolean;
  github: boolean;
  gmail: boolean;
}

/** Woher ein Set-File geöffnet wird. */
export type SetQuelle = 'datei' | 'ordner' | 'github';

/** Was mit einem geöffneten Set-File passiert. */
export type SetModus = 'profil' | 'uebernehmen' | 'ansehen';

/**
 * Häkchen mit Beschriftung und ⓘ.
 * @param text - Beschriftung.
 * @param erklaerung - ⓘ-Text.
 * @param an - Startzustand.
 * @param gesperrt - Nicht bedienbar.
 * @returns [Zeile, Eingabefeld].
 */
function haekchen(text: string, erklaerung: string, an: boolean, gesperrt = false): [HTMLElement, HTMLInputElement] {
  const box = h('input', { type: 'checkbox', checked: an, disabled: gesperrt });
  return [h('div', { class: 'haekchen-zeile' }, h('label', { class: `haekchen${gesperrt ? ' gedimmt' : ''}` }, box, ' ', text), info(text, erklaerung)), box];
}

/**
 * Dialoge für Set-Files.
 */
export class SetFileDialoge {
  /**
   * @param i18n - Sprachdienst.
   */
  constructor(private readonly i18n: I18nService) {}

  /**
   * Fragt Name, Passwort/PIN und Speicherorte ab.
   * @param standardName - Vorschlag (Profilname).
   * @param mitOrdner - Windows-Version mit Ordner „Set-Files“?
   * @param githubDa - Ist GitHub für das Profil eingerichtet?
   * @returns Eingaben oder null bei Abbruch.
   */
  async speichern(standardName: string, mitOrdner: boolean, githubDa: boolean): Promise<SetSpeichernWahl | null> {
    const t = this.i18n.t;
    const s = t.setFile;
    const name = eingabe(standardName, { autocomplete: 'off', maxlength: '60' });
    let modus: SchutzModus = 'passwort';
    const neu = geheimnisFeld(modus, 'new-password');
    const wdh = geheimnisFeld(modus, 'new-password');
    const modusWahl = auswahl<SchutzModus>([['passwort', t.login.passwort], ['pin', t.login.pin]], modus, (m) => {
      modus = m;
      geheimnisFeldModus(neu, m);
      geheimnisFeldModus(wdh, m);
    });
    const [zLokal, bLokal] = haekchen(mitOrdner ? s.zielOrdner : s.zielDownload, s.zielInfo, true);
    const [zGithub, bGithub] = haekchen(s.zielGithub, githubDa ? s.zielInfo : s.zielGithubAus, false, !githubDa);
    const [zGmail, bGmail] = haekchen(s.zielGmail, s.gmailHinweis.replace('„{datei}“ ', '').replace('“{datei}” ', ''), false);
    const ok = await Dialog.oeffnen<boolean>({
      titel: s.speichern,
      inhalt: [
        h('p', { class: 'dialog-text' }, s.speichernInfo),
        h('div', { class: 'felder' },
          feld(s.name, s.nameInfo, name, true),
          feld(t.login.schutzModus, s.schutzInfo, modusWahl),
          feld(`${t.login.passwort} / ${t.login.pin}`, s.schutzInfo, neu),
          feld(t.login.wiederholen, t.login.wiederholenInfo, wdh),
        ),
        h('div', { class: 'feld feld-breit' }, h('div', { class: 'feld-kopf' }, h('span', { class: 'feld-name' }, s.ziel), info(s.ziel, s.zielInfo)), zLokal, zGithub, zGmail),
      ],
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        {
          text: s.speichern,
          wert: true,
          variante: 'primaer',
          pruefen: () => {
            const fehler = !name.value.trim()
              ? this.i18n.f(t.allgemein.pflichtfeld, { feld: s.name })
              : geheimnisPruefen(t, modus, neu.value, wdh.value) ?? (!bLokal.checked && !bGithub.checked ? s.keinZiel : null);
            if (fehler) meldung(fehler, 'fehler');
            return fehler === null;
          },
        },
      ],
    });
    if (!ok) return null;
    return { name: name.value.trim(), geheimnis: neu.value, modus, lokal: bLokal.checked, github: bGithub.checked, gmail: bGmail.checked };
  }

  /**
   * Fragt, woher ein Set-File geöffnet wird (bei nur einer Möglichkeit ohne Dialog).
   * @param mitOrdner - Ordner „Set-Files“ vorhanden?
   * @param githubDa - GitHub eingerichtet?
   * @returns Quelle oder null.
   */
  async quelle(mitOrdner: boolean, githubDa: boolean): Promise<SetQuelle | null> {
    if (!mitOrdner && !githubDa) return 'datei';
    const s = this.i18n.t.setFile;
    const aktionen: { text: string; wert: SetQuelle; variante?: 'primaer' | 'gold' }[] = [{ text: s.quelleDatei, wert: 'datei' }];
    if (githubDa) aktionen.push({ text: s.quelleGithub, wert: 'github', variante: 'gold' });
    if (mitOrdner) aktionen.push({ text: s.quelleOrdner, wert: 'ordner', variante: 'primaer' });
    return Dialog.oeffnen<SetQuelle>({
      titel: s.oeffnen,
      inhalt: h('p', { class: 'dialog-text' }, s.quelle, ' ', info(s.quelle, s.quelleInfo)),
      aktionen,
    });
  }

  /**
   * Lässt ein Set-File aus einer Liste wählen.
   * @param eintraege - Set-Files (neueste zuerst).
   * @returns Schlüssel des gewählten Eintrags oder null.
   */
  async ausListe(eintraege: SetEintrag[]): Promise<string | null> {
    const t = this.i18n.t;
    const s = t.setFile;
    if (eintraege.length === 0) {
      meldung(s.leer, 'hinweis');
      return null;
    }
    const liste = auswahl<string>(eintraege.map((e) => [e.schluessel, e.name] as const), eintraege[0]?.schluessel ?? '');
    liste.size = Math.min(8, Math.max(3, eintraege.length));
    const ok = await Dialog.oeffnen<boolean>({
      titel: s.oeffnen,
      inhalt: feld(s.waehlen, s.waehlenInfo, liste, true),
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        { text: s.oeffnen, wert: true, variante: 'primaer' },
      ],
    });
    return ok ? liste.value : null;
  }

  /**
   * Fragt das Passwort bzw. die PIN eines Set-Files ab.
   * @param name - Name im Set-File.
   * @param pruefen - Prüft die Eingabe (true = richtig); bei falscher Eingabe bleibt der Dialog offen.
   * @returns true, wenn richtig eingegeben; null bei Abbruch.
   */
  async geheimnis(name: string, pruefen: (geheimnis: string) => Promise<boolean>): Promise<true | null> {
    const t = this.i18n.t;
    const s = t.setFile;
    const pw = eingabe('', { type: 'password', autocomplete: 'off' });
    const ok = await Dialog.oeffnen<boolean>({
      titel: this.i18n.f(s.modusTitel, { name }),
      inhalt: feld(s.geheimnis, s.geheimnisInfo, pw, true),
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        {
          text: s.oeffnen,
          wert: true,
          variante: 'primaer',
          pruefen: async () => {
            if (!pw.value) return false;
            const ok = await pruefen(pw.value);
            if (!ok) {
              meldung(t.login.falsch, 'fehler');
              pw.select();
            }
            return ok;
          },
        },
      ],
    });
    return ok ? true : null;
  }

  /**
   * Fragt, was mit dem geöffneten Set-File passieren soll.
   * @param name - Name im Set-File.
   * @param daten - Inhalt (für die Anzahl).
   * @param mitUebernehmen - Ist „In mein Profil übernehmen“ möglich (nur angemeldet)?
   * @returns Gewählter Modus oder null.
   */
  async modus(name: string, daten: AppDaten, mitUebernehmen: boolean): Promise<SetModus | null> {
    const t = this.i18n.t;
    const s = t.setFile;
    const zeile = (titel: string, erklaerung: string): HTMLElement => h('li', null, h('strong', null, titel), ' ', info(titel, erklaerung), h('div', { class: 'gedimmt' }, erklaerung));
    const aktionen: { text: string; wert: SetModus; variante?: 'primaer' | 'gold' }[] = [{ text: s.modusAnsehen, wert: 'ansehen' }];
    if (mitUebernehmen) aktionen.push({ text: s.modusUebernehmen, wert: 'uebernehmen', variante: 'gold' });
    aktionen.push({ text: s.modusProfil, wert: 'profil', variante: 'primaer' });
    return Dialog.oeffnen<SetModus>({
      titel: this.i18n.f(s.modusTitel, { name }),
      inhalt: [
        h('p', { class: 'dialog-text' }, this.i18n.f(s.modusText, { abos: daten.abos.length, geraete: daten.geraete.length, todos: daten.todos.length })),
        h('ul', { class: 'modus-liste' },
          zeile(s.modusProfil, this.i18n.f(s.modusProfilInfo, { name })),
          mitUebernehmen ? zeile(s.modusUebernehmen, s.modusUebernehmenInfo) : null,
          zeile(s.modusAnsehen, s.modusAnsehenInfo),
        ),
      ],
      aktionen,
      breit: true,
    });
  }

  /**
   * Fragt den Namen für ein neues Profil ab.
   * @returns Name oder null.
   */
  async profilName(): Promise<string | null> {
    const t = this.i18n.t;
    const name = eingabe('', { autocomplete: 'off', maxlength: '60' });
    const ok = await Dialog.oeffnen<boolean>({
      titel: t.login.neuesProfil,
      inhalt: [h('p', { class: 'dialog-text' }, t.login.neuesProfilInfo), feld(t.login.profilName, t.login.profilNameInfo, name, true)],
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        {
          text: t.login.neuesProfil,
          wert: true,
          variante: 'primaer',
          pruefen: () => {
            if (name.value.trim()) return true;
            meldung(this.i18n.f(t.allgemein.pflichtfeld, { feld: t.login.profilName }), 'fehler');
            return false;
          },
        },
      ],
    });
    return ok ? name.value.trim() : null;
  }
}
