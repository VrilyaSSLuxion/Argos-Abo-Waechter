/**
 * @file Set-Files: ein Profil als verschlüsselte Datei (z. B. „Erika.argos-set“) speichern,
 * weitergeben und auf einem anderen Gerät öffnen.
 *
 * Ein Set-File enthält alle Daten des Profils (Abos, Geräte, To-dos, Einstellungen),
 * aber keinen Verlauf und keine Sync-Angaben (der GitHub-Token bleibt immer auf dem Gerät).
 * Es ist mit einem eigenen Passwort bzw. einer eigenen PIN verschlüsselt – ohne dieses
 * kann niemand die Datei lesen.
 *
 * Speicherorte: Ordner „Set-Files“ (Windows-Version) bzw. Download (Browser),
 * Ordner `set-files/` im privaten GitHub-Repo, Weitergabe per Gmail.
 */
import { DatenValidator } from '../models/DatenValidator';
import type { SchutzModus, TresorInhalt } from '../models/typen';
import { CryptoService, type VerschluesselterContainer } from './CryptoService';
import { desktop, type OrdnerDatei } from './DesktopBruecke';
import type { GitHubSpeicher } from './speicher/GitHubSpeicher';

/** Dateiendung der Set-Files. */
export const SET_ENDUNG = '.argos-set';
/** Ordner im privaten GitHub-Repo. */
export const GITHUB_SET_ORDNER = 'set-files';

/** Aufbau einer Set-File-Datei. Name und Datum sind lesbar, die Daten verschlüsselt. */
export interface SetDatei {
  format: 'argos-abo-set';
  version: 1;
  /** Name des Profils (z. B. „Erika“). */
  name: string;
  erstelltAm: string;
  container: VerschluesselterContainer;
}

/** Fehler: Die Datei ist kein Set-File. */
export class KeinSetFileFehler extends Error {
  constructor() {
    super('Kein Set-File');
    this.name = 'KeinSetFileFehler';
  }
}

/** Eintrag in einer Liste (Ordner oder GitHub). */
export interface SetEintrag {
  /** Dateiname. */
  name: string;
  /** Pfad (GitHub) bzw. Dateiname (Ordner). */
  schluessel: string;
  /** Änderungszeit, falls bekannt. */
  geaendertAm: string | null;
}

/**
 * Dienst für Set-Files.
 */
export class SetFileService {
  /**
   * @param krypto - Verschlüsselung.
   */
  constructor(private readonly krypto: CryptoService) {}

  /** @returns true in der Windows-Version (eigener Ordner „Set-Files“). */
  get mitOrdner(): boolean {
    return desktop() !== null;
  }

  /**
   * Verschlüsselt ein Profil als Set-File.
   * @param name - Profilname.
   * @param inhalt - Aktueller Inhalt des Profils.
   * @param geheimnis - Passwort oder PIN der Datei.
   * @param modus - Schutz-Art.
   * @returns Set-File.
   */
  async erzeugen(name: string, inhalt: TresorInhalt, geheimnis: string, modus: SchutzModus): Promise<SetDatei> {
    const sitzung = await this.krypto.schluesselAbleiten(geheimnis, modus);
    const nutzlast: TresorInhalt = { daten: JSON.parse(JSON.stringify(inhalt.daten)) as TresorInhalt['daten'], verlauf: [] };
    nutzlast.daten.einstellungen.funktionen.autoSync = false;
    return {
      format: 'argos-abo-set',
      version: 1,
      name: name.trim().slice(0, 60) || 'Profil',
      erstelltAm: new Date().toISOString(),
      container: await this.krypto.verschluesseln(JSON.stringify(nutzlast), sitzung, nutzlast.daten.geaendertAm),
    };
  }

  /**
   * Entschlüsselt ein Set-File.
   * @param set - Set-File.
   * @param geheimnis - Passwort oder PIN der Datei.
   * @returns Inhalt.
   * @throws EntschluesselungsFehler bei falschem Passwort.
   */
  async oeffnen(set: SetDatei, geheimnis: string): Promise<TresorInhalt> {
    const { klartext } = await this.krypto.oeffnen(set.container, geheimnis);
    return DatenValidator.tresorInhalt(JSON.parse(klartext));
  }

  /**
   * Liest den Text einer Datei als Set-File.
   * @param text - Dateiinhalt.
   * @returns Set-File.
   * @throws KeinSetFileFehler bei anderem Inhalt.
   */
  parsen(text: string): SetDatei {
    let roh: unknown;
    try {
      roh = JSON.parse(text);
    } catch {
      throw new KeinSetFileFehler();
    }
    if (typeof roh !== 'object' || roh === null) throw new KeinSetFileFehler();
    const r = roh as Record<string, unknown>;
    if (r.format !== 'argos-abo-set' || !CryptoService.istContainer(r.container)) throw new KeinSetFileFehler();
    return {
      format: 'argos-abo-set',
      version: 1,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 60) : 'Profil',
      erstelltAm: typeof r.erstelltAm === 'string' ? r.erstelltAm : '',
      container: r.container,
    };
  }

  /**
   * Dateiname mit Datum und Uhrzeit (so wird nie eine vorhandene Datei überschrieben).
   * @param name - Profilname.
   * @returns z. B. `Erika_2026-12-02_15-30-00.argos-set`.
   */
  dateiname(name: string): string {
    const sauber = name.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Profil';
    const d = new Date();
    const z = (n: number): string => String(n).padStart(2, '0');
    return `${sauber}_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}${SET_ENDUNG}`;
  }

  /**
   * @param set - Set-File.
   * @returns Dateiinhalt (JSON).
   */
  text(set: SetDatei): string {
    return JSON.stringify(set, null, 2);
  }

  // ───────────────────────── Lokal ─────────────────────────

  /**
   * Speichert lokal: Windows-Version → Ordner „Set-Files“, Browser → Download.
   * @param set - Set-File.
   * @returns Verwendeter Dateiname.
   */
  async lokalSpeichern(set: SetDatei): Promise<string> {
    const name = this.dateiname(set.name);
    const d = desktop();
    if (d) return d.setFileSpeichern(name, this.text(set));
    const url = URL.createObjectURL(new Blob([this.text(set)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    return name;
  }

  /** @returns Set-Files im Ordner (nur Windows-Version, sonst leer). */
  async ordnerListe(): Promise<SetEintrag[]> {
    const d = desktop();
    if (!d) return [];
    const liste: OrdnerDatei[] = await d.setFileListe();
    return liste.map((x) => ({ name: x.name, schluessel: x.name, geaendertAm: x.geaendertAm }));
  }

  /**
   * Liest ein Set-File aus dem Ordner.
   * @param name - Dateiname.
   * @returns Set-File.
   */
  async ordnerLesen(name: string): Promise<SetDatei> {
    const d = desktop();
    if (!d) throw new Error('Nur in der Windows-Version');
    return this.parsen(await d.setFileLesen(name));
  }

  /**
   * Lässt eine Datei auswählen und liest sie.
   * @returns Set-File oder null bei Abbruch.
   */
  dateiWaehlen(): Promise<SetDatei | null> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = `${SET_ENDUNG},.json,application/json`;
      input.addEventListener('change', () => {
        const datei = input.files?.[0];
        if (!datei) return resolve(null);
        datei.text().then((text) => resolve(this.parsen(text)), reject);
      });
      input.addEventListener('cancel', () => resolve(null));
      input.click();
    });
  }

  // ───────────────────────── GitHub ─────────────────────────

  /**
   * Speichert ein Set-File als neue Datei im Ordner `set-files/` des privaten Repos.
   * @param gh - GitHub-Verbindung (Repo geprüft privat).
   * @param set - Set-File.
   * @returns Pfad im Repo.
   */
  async githubSpeichern(gh: GitHubSpeicher, set: SetDatei): Promise<string> {
    const pfad = `${GITHUB_SET_ORDNER}/${this.dateiname(set.name)}`;
    await gh.dateiSpeichern(pfad, this.text(set), null, `Argos Abo-Wächter: Set-File ${set.name}`);
    return pfad;
  }

  /**
   * @param gh - GitHub-Verbindung.
   * @returns Set-Files im Repo, neueste zuerst (Dateiname enthält das Datum).
   */
  async githubListe(gh: GitHubSpeicher): Promise<SetEintrag[]> {
    const liste = await gh.ordnerListe(GITHUB_SET_ORDNER);
    return liste
      .filter((x) => x.name.endsWith(SET_ENDUNG))
      .map((x) => ({ name: x.name, schluessel: x.pfad, geaendertAm: null }))
      .sort((a, b) => b.name.localeCompare(a.name));
  }

  /**
   * Liest ein Set-File aus dem Repo.
   * @param gh - GitHub-Verbindung.
   * @param pfad - Pfad im Repo.
   * @returns Set-File.
   */
  async githubLesen(gh: GitHubSpeicher, pfad: string): Promise<SetDatei> {
    const stand = await gh.dateiLaden(pfad);
    if (!stand) throw new KeinSetFileFehler();
    return this.parsen(stand.inhalt);
  }

  // ───────────────────────── Gmail ─────────────────────────

  /**
   * Öffnet in Gmail eine neue Mail. Den Anhang fügt man selbst hinzu
   * (Browser dürfen Dateien aus Sicherheitsgründen nicht automatisch anhängen).
   * @param betreff - Betreff.
   * @param text - Mailtext.
   */
  async gmailOeffnen(betreff: string, text: string): Promise<void> {
    const url = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`;
    const d = desktop();
    if (d) await d.extern(url);
    else window.open(url, '_blank', 'noopener');
  }
}
