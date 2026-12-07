/**
 * @file Verwaltet den verschlüsselten Tresor: Einrichten, Entsperren, Speichern,
 * Passwortwechsel und den Abgleich mit GitHub.
 *
 * Ablauf beim Speichern:
 *   Daten → JSON → AES-GCM (Schlüssel aus Passwort/PIN) → Container
 *   → lokal im Browser → (optional) als Commit ins private GitHub-Repo.
 */
import { DatenValidator } from '../models/DatenValidator';
import { leereDaten } from '../models/standardwerte';
import type { SchutzModus, TresorInhalt } from '../models/typen';
import {
  CryptoService,
  EntschluesselungsFehler,
  type Sitzungsschluessel,
  type VerschluesselterContainer,
} from './CryptoService';
import { EventBus } from './EventBus';
import { GitHubSpeicher, type GitHubKonfig } from './speicher/GitHubSpeicher';
import { LokalerSpeicher } from './speicher/LokalerSpeicher';
import { KonfliktFehler } from './speicher/SpeicherAdapter';
import type { ProfilService } from './ProfilService';

/** Auf dem Gerät gespeicherte Sync-Konfiguration (Token verschlüsselt). */
interface GespeicherteSyncKonfig {
  konfig: GitHubKonfig;
  /** Token, verschlüsselt mit dem Tresor-Schlüssel. */
  token: VerschluesselterContainer | null;
  /** SHA des zuletzt abgeglichenen Stands auf GitHub. */
  sha: string | null;
  /** `geaendertAm` der Daten beim letzten Abgleich. */
  syncStand: string | null;
  /** Zeitpunkt des letzten erfolgreichen Abgleichs. */
  letzterSync: string | null;
}

/** Ergebnis eines Abgleichs. */
export type SyncErgebnis =
  | { art: 'hochgeladen' }
  | { art: 'aktuell' }
  | { art: 'geladen'; inhalt: TresorInhalt };

/** Zustand des Abgleichs für die Anzeige. */
export interface SyncZustand {
  zustand: 'aus' | 'bereit' | 'laeuft' | 'ok' | 'fehler';
  text: string;
}

/** Ereignisse des Tresor-Dienstes. */
export interface TresorEreignisse {
  /** Sync-Zustand hat sich geändert. */
  sync: SyncZustand;
  /** Bei einem automatischen Abgleich wurde ein neuerer Stand von GitHub übernommen. */
  remoteUebernommen: TresorInhalt;
}

/** Fehler: Repo ist öffentlich – es wird nichts hochgeladen. */
export class OeffentlichesRepoFehler extends Error {
  constructor() {
    super('Repo ist öffentlich');
    this.name = 'OeffentlichesRepoFehler';
  }
}

/** Fehler: Der Stand auf GitHub lässt sich mit dem aktuellen Schlüssel nicht öffnen. */
export class FremderSchluesselFehler extends Error {
  constructor() {
    super('Remote-Stand mit anderem Passwort verschlüsselt');
    this.name = 'FremderSchluesselFehler';
  }
}

/** Fehler: Auf GitHub liegt keine Datei. */
export class KeineRemoteDateiFehler extends Error {
  constructor() {
    super('Keine Datei auf GitHub');
    this.name = 'KeineRemoteDateiFehler';
  }
}

/**
 * Entscheidet bei einem Konflikt, welcher Stand gilt.
 * @param lokalAm - Änderungszeitpunkt lokal.
 * @param remoteAm - Änderungszeitpunkt auf GitHub.
 * @returns 'lokal' oder 'remote'.
 */
export type KonfliktLoeser = (lokalAm: string, remoteAm: string) => Promise<'lokal' | 'remote'>;

/**
 * Tresor-Dienst.
 */
export class TresorService extends EventBus<TresorEreignisse> {
  private sitzung: Sitzungsschluessel | null = null;
  private github: GitHubSpeicher | null = null;
  /** Wurde in dieser Sitzung geprüft, dass das Repo privat ist? */
  private repoGeprueftPrivat = false;
  private syncTimer: number | undefined;
  private letzterInhalt: TresorInhalt | null = null;
  private syncLaeuft: Promise<SyncErgebnis> | null = null;
  /** Wird vom Controller gesetzt, um den Nutzer bei Konflikten zu fragen. */
  konfliktLoeser: KonfliktLoeser = async () => 'remote';

  /**
   * @param krypto - Verschlüsselung.
   * @param profile - Profil-Verwaltung (bestimmt, welcher Tresor benutzt wird).
   */
  constructor(
    private readonly krypto: CryptoService,
    private readonly profile: ProfilService,
  ) {
    super();
  }

  /** @returns ID des gewählten Profils (oder „standard“, wenn noch keins existiert). */
  private get profilId(): string {
    return this.profile.aktiv()?.id ?? 'standard';
  }

  /** @returns Lokaler Speicher des gewählten Profils. */
  private get lokal(): LokalerSpeicher {
    return new LokalerSpeicher(this.profile.tresorSchluessel(this.profilId));
  }

  /** @returns localStorage-Schlüssel der Sync-Angaben des gewählten Profils. */
  private get syncSchluessel(): string {
    return this.profile.syncSchluessel(this.profilId);
  }

  /**
   * Legt einen fertigen, verschlüsselten Container als Tresor eines (neuen) Profils ab.
   * @param profilId - Ziel-Profil.
   * @param container - Verschlüsselter Container.
   */
  async containerAlsProfilAblegen(profilId: string, container: VerschluesselterContainer): Promise<void> {
    const ziel = new LokalerSpeicher(this.profile.tresorSchluessel(profilId));
    ziel.sicherungAnlegen();
    await ziel.speichern(JSON.stringify(container));
  }

  // ───────────────────────── Zustand ─────────────────────────

  /** @returns true, wenn auf diesem Gerät ein Tresor existiert. */
  vorhanden(): boolean {
    return this.lokal.vorhanden();
  }

  /** @returns true, wenn entsperrt. */
  get entsperrt(): boolean {
    return this.sitzung !== null;
  }

  /** @returns Schutz-Art des aktuellen Tresors (auch gesperrt lesbar). */
  schutzModus(): SchutzModus | null {
    if (this.sitzung) return this.sitzung.schutzModus;
    const roh = localStorage.getItem(this.profile.tresorSchluessel(this.profilId));
    if (!roh) return null;
    try {
      const c: unknown = JSON.parse(roh);
      return CryptoService.istContainer(c) ? c.schutzModus : null;
    } catch {
      return null;
    }
  }

  // ───────────────────────── Einrichten / Entsperren ─────────────────────────

  /**
   * Legt einen neuen, leeren Tresor an.
   * @param geheimnis - Passwort oder PIN.
   * @param modus - Schutz-Art.
   * @returns Leerer Tresor-Inhalt.
   */
  async einrichten(geheimnis: string, modus: SchutzModus): Promise<TresorInhalt> {
    this.lokal.sicherungAnlegen();
    this.sitzung = await this.krypto.schluesselAbleiten(geheimnis, modus);
    const inhalt: TresorInhalt = { daten: leereDaten(), verlauf: [] };
    await this.lokalSpeichern(inhalt);
    return inhalt;
  }

  /**
   * Entsperrt den lokalen Tresor.
   * @param geheimnis - Passwort oder PIN.
   * @returns Entschlüsselter Inhalt.
   * @throws EntschluesselungsFehler bei falschem Geheimnis.
   */
  async entsperren(geheimnis: string): Promise<TresorInhalt> {
    const stand = await this.lokal.laden();
    if (!stand) throw new Error('Kein Tresor vorhanden');
    const container = this.containerParsen(stand.inhalt);
    const { klartext, sitzung } = await this.krypto.oeffnen(container, geheimnis);
    this.sitzung = sitzung;
    const inhalt = DatenValidator.tresorInhalt(JSON.parse(klartext));
    this.letzterInhalt = inhalt;
    await this.githubVerbinden();
    return inhalt;
  }

  /**
   * Richtet dieses Gerät mit einem vorhandenen Tresor von GitHub ein.
   * @param konfig - Repo-Angaben.
   * @param token - Zugriffs-Token.
   * @param geheimnis - Passwort oder PIN des Tresors.
   * @returns Entschlüsselter Inhalt.
   */
  async vonGitHubEinrichten(konfig: GitHubKonfig, token: string, geheimnis: string): Promise<TresorInhalt> {
    const speicher = new GitHubSpeicher(konfig, token);
    if (!(await speicher.istPrivat())) throw new OeffentlichesRepoFehler();
    const stand = await speicher.laden();
    if (!stand) throw new KeineRemoteDateiFehler();
    const container = this.containerParsen(stand.inhalt);
    const { klartext, sitzung } = await this.krypto.oeffnen(container, geheimnis);
    const inhalt = DatenValidator.tresorInhalt(JSON.parse(klartext));
    // Vorhandenen lokalen Tresor nicht verlieren: Sicherungskopie anlegen.
    this.lokal.sicherungAnlegen();
    this.sitzung = sitzung;
    this.github = speicher;
    this.repoGeprueftPrivat = true;
    await this.lokal.speichern(JSON.stringify(container));
    await this.syncKonfigSchreiben({
      konfig,
      token: await this.krypto.verschluesseln(token, sitzung, ''),
      sha: stand.version,
      syncStand: inhalt.daten.geaendertAm,
      letzterSync: new Date().toISOString(),
    });
    this.letzterInhalt = inhalt;
    this.syncZustandMelden('ok');
    return inhalt;
  }

  /** Sperrt den Tresor (Schlüssel wird aus dem Speicher entfernt). */
  sperren(): void {
    window.clearTimeout(this.syncTimer);
    this.sitzung = null;
    this.github = null;
    this.repoGeprueftPrivat = false;
    this.letzterInhalt = null;
  }

  // ───────────────────────── Speichern ─────────────────────────

  /**
   * Speichert den Inhalt verschlüsselt lokal und stößt ggf. den automatischen Sync an.
   * @param inhalt - Aktueller Inhalt.
   */
  async speichern(inhalt: TresorInhalt): Promise<void> {
    await this.lokalSpeichern(inhalt);
    this.letzterInhalt = inhalt;
    if (this.github && inhalt.daten.einstellungen.funktionen.autoSync) {
      window.clearTimeout(this.syncTimer);
      this.syncTimer = window.setTimeout(() => void this.autoSync(), 2000);
    }
  }

  /**
   * Verschlüsselt und speichert lokal.
   * @param inhalt - Inhalt.
   */
  private async lokalSpeichern(inhalt: TresorInhalt): Promise<void> {
    const container = await this.containerErzeugen(inhalt);
    await this.lokal.speichern(JSON.stringify(container));
  }

  /**
   * Erzeugt den verschlüsselten Container.
   * @param inhalt - Inhalt.
   * @returns Container.
   */
  async containerErzeugen(inhalt: TresorInhalt): Promise<VerschluesselterContainer> {
    if (!this.sitzung) throw new Error('Tresor ist gesperrt');
    return this.krypto.verschluesseln(JSON.stringify(inhalt), this.sitzung, inhalt.daten.geaendertAm);
  }

  /**
   * Öffnet einen fremden Container (z. B. verschlüsselte Export-Datei).
   * @param container - Container.
   * @param geheimnis - Passwort oder PIN der Datei.
   * @returns Inhalt.
   */
  async fremdenContainerOeffnen(container: VerschluesselterContainer, geheimnis: string): Promise<TresorInhalt> {
    const { klartext } = await this.krypto.oeffnen(container, geheimnis);
    return DatenValidator.tresorInhalt(JSON.parse(klartext));
  }

  /**
   * Ändert Passwort/PIN: neuer Schlüssel mit neuem Salz, alles wird neu verschlüsselt.
   * @param neu - Neues Geheimnis.
   * @param modus - Neue Schutz-Art.
   * @param inhalt - Aktueller Inhalt.
   */
  async geheimnisAendern(neu: string, modus: SchutzModus, inhalt: TresorInhalt): Promise<void> {
    const token = await this.tokenLesen();
    this.lokal.sicherungAnlegen();
    this.sitzung = await this.krypto.schluesselAbleiten(neu, modus);
    await this.lokalSpeichern(inhalt);
    const sync = this.syncKonfigLesen();
    if (sync && token) {
      sync.token = await this.krypto.verschluesseln(token, this.sitzung, '');
      await this.syncKonfigSchreiben(sync);
    }
    if (this.github) {
      // Neuer Schlüssel → GitHub-Stand sofort ersetzen, sonst können andere Geräte nicht mehr lesen.
      await this.hochladen(inhalt, sync?.sha ?? null, 'Passwort/PIN geändert', true);
    }
  }

  // ───────────────────────── Sync-Konfiguration ─────────────────────────

  /** @returns Gespeicherte Sync-Konfiguration oder null. */
  private syncKonfigLesen(): GespeicherteSyncKonfig | null {
    const roh = localStorage.getItem(this.syncSchluessel);
    if (!roh) return null;
    try {
      return JSON.parse(roh) as GespeicherteSyncKonfig;
    } catch {
      return null;
    }
  }

  /**
   * Schreibt die Sync-Konfiguration.
   * @param k - Konfiguration.
   */
  private async syncKonfigSchreiben(k: GespeicherteSyncKonfig): Promise<void> {
    localStorage.setItem(this.syncSchluessel, JSON.stringify(k));
  }

  /** @returns Entschlüsselter Token oder null. */
  private async tokenLesen(): Promise<string | null> {
    const k = this.syncKonfigLesen();
    if (!k?.token || !this.sitzung) return null;
    try {
      return await this.krypto.entschluesseln(k.token, this.sitzung);
    } catch {
      return null;
    }
  }

  /** @returns Öffentliche Sync-Angaben (ohne Token) und Zeitpunkt des letzten Abgleichs. */
  syncInfo(): { konfig: GitHubKonfig; tokenVorhanden: boolean; letzterSync: string | null } | null {
    const k = this.syncKonfigLesen();
    return k ? { konfig: k.konfig, tokenVorhanden: k.token !== null, letzterSync: k.letzterSync } : null;
  }

  /** @returns true, wenn GitHub-Sync auf diesem Gerät aktiv verbunden ist. */
  get syncVerbunden(): boolean {
    return this.github !== null;
  }

  /**
   * Speichert neue Sync-Einstellungen für dieses Gerät.
   * @param konfig - Repo-Angaben.
   * @param token - Neuer Token oder null, um den vorhandenen zu behalten.
   */
  async syncKonfigSetzen(konfig: GitHubKonfig, token: string | null): Promise<void> {
    if (!this.sitzung) throw new Error('Tresor ist gesperrt');
    const alt = this.syncKonfigLesen();
    const gleichesZiel =
      alt &&
      alt.konfig.besitzer === konfig.besitzer &&
      alt.konfig.repo === konfig.repo &&
      alt.konfig.pfad === konfig.pfad &&
      alt.konfig.zweig === konfig.zweig;
    await this.syncKonfigSchreiben({
      konfig,
      token: token ? await this.krypto.verschluesseln(token, this.sitzung, '') : (alt?.token ?? null),
      sha: gleichesZiel ? alt.sha : null,
      syncStand: gleichesZiel ? alt.syncStand : null,
      letzterSync: gleichesZiel ? alt.letzterSync : null,
    });
    this.repoGeprueftPrivat = false;
    await this.githubVerbinden();
  }

  /** Entfernt die Sync-Einstellungen auf diesem Gerät (Daten auf GitHub bleiben). */
  syncEntfernen(): void {
    localStorage.removeItem(this.syncSchluessel);
    this.github = null;
    this.repoGeprueftPrivat = false;
    this.syncZustandMelden('aus');
  }

  /** Baut die GitHub-Verbindung aus der gespeicherten Konfiguration auf. */
  private async githubVerbinden(): Promise<void> {
    const k = this.syncKonfigLesen();
    const token = await this.tokenLesen();
    this.github = k && token ? new GitHubSpeicher(k.konfig, token) : null;
    this.syncZustandMelden(this.github ? 'bereit' : 'aus');
  }

  /**
   * Testet die Verbindung.
   * @returns true, wenn das Repo privat ist.
   * @throws GitHubFehler bei Zugriffsproblemen.
   */
  async verbindungTesten(): Promise<boolean> {
    if (!this.github) throw new Error('Sync nicht eingerichtet');
    const privat = await this.github.istPrivat();
    this.repoGeprueftPrivat = privat;
    return privat;
  }

  /**
   * Liefert die GitHub-Verbindung für Set-Files (prüft vorher, dass das Repo privat ist).
   * @returns Verbindung.
   * @throws Error, wenn der Sync nicht eingerichtet ist; OeffentlichesRepoFehler bei öffentlichem Repo.
   */
  async githubFuerSetFiles(): Promise<GitHubSpeicher> {
    if (!this.github) throw new Error('Sync nicht eingerichtet');
    if (!this.repoGeprueftPrivat && !(await this.verbindungTesten())) throw new OeffentlichesRepoFehler();
    return this.github;
  }

  // ───────────────────────── Abgleich ─────────────────────────

  /** Automatischer Abgleich im Hintergrund (Fehler werden nur gemeldet). */
  private async autoSync(): Promise<void> {
    if (!this.letzterInhalt) return;
    try {
      const ergebnis = await this.abgleichen(this.letzterInhalt);
      if (ergebnis.art === 'geladen') this.senden('remoteUebernommen', ergebnis.inhalt);
    } catch {
      /* Zustand wurde bereits als Fehler gemeldet */
    }
  }

  /**
   * Gleicht mit GitHub ab (holen oder hochladen, bei Konflikt nachfragen).
   * Läuft schon ein Abgleich, wird auf diesen gewartet.
   * @param inhalt - Aktueller lokaler Inhalt.
   * @returns Ergebnis.
   */
  async abgleichen(inhalt: TresorInhalt): Promise<SyncErgebnis> {
    if (this.syncLaeuft) return this.syncLaeuft;
    this.syncLaeuft = this.abgleichIntern(inhalt).finally(() => {
      this.syncLaeuft = null;
    });
    return this.syncLaeuft;
  }

  /**
   * Eigentlicher Abgleich.
   * @param inhalt - Lokaler Inhalt.
   * @returns Ergebnis.
   */
  private async abgleichIntern(inhalt: TresorInhalt): Promise<SyncErgebnis> {
    if (!this.github || !this.sitzung) throw new Error('Sync nicht eingerichtet');
    this.syncZustandMelden('laeuft');
    try {
      if (!this.repoGeprueftPrivat && !(await this.verbindungTesten())) throw new OeffentlichesRepoFehler();
      const k = this.syncKonfigLesen();
      const remote = await this.github.laden();
      const lokalGeaendert = inhalt.daten.geaendertAm !== k?.syncStand;

      if (!remote) {
        await this.hochladen(inhalt, null, 'Erster Upload');
        return { art: 'hochgeladen' };
      }
      if (remote.version === k?.sha) {
        if (!lokalGeaendert) {
          this.syncZustandMelden('ok');
          return { art: 'aktuell' };
        }
        await this.hochladen(inhalt, remote.version, 'Änderung');
        return { art: 'hochgeladen' };
      }

      // GitHub hat sich geändert.
      const container = this.containerParsen(remote.inhalt);
      if (container.salt !== this.sitzung.salt) throw new FremderSchluesselFehler();
      let remoteInhalt: TresorInhalt;
      try {
        remoteInhalt = DatenValidator.tresorInhalt(JSON.parse(await this.krypto.entschluesseln(container, this.sitzung)));
      } catch (e) {
        if (e instanceof EntschluesselungsFehler) throw new FremderSchluesselFehler();
        throw e;
      }
      const gleich = remoteInhalt.daten.geaendertAm === inhalt.daten.geaendertAm;
      if (gleich || !lokalGeaendert || (await this.konfliktLoeser(inhalt.daten.geaendertAm, remoteInhalt.daten.geaendertAm)) === 'remote') {
        await this.lokal.speichern(remote.inhalt);
        this.letzterInhalt = remoteInhalt;
        await this.syncStandMerken(remote.version, remoteInhalt.daten.geaendertAm);
        this.syncZustandMelden('ok');
        return gleich ? { art: 'aktuell' } : { art: 'geladen', inhalt: remoteInhalt };
      }
      await this.hochladen(inhalt, remote.version, 'Änderung (Konflikt: lokaler Stand gewählt)');
      return { art: 'hochgeladen' };
    } catch (e) {
      this.syncZustandMelden('fehler', e instanceof Error ? e.message : String(e));
      throw e;
    }
  }

  /**
   * Lädt den Inhalt zu GitHub hoch.
   * @param inhalt - Inhalt.
   * @param basis - SHA des Stands auf GitHub.
   * @param nachricht - Commit-Nachricht.
   * @param erzwingen - Bei Konflikt den aktuellen SHA holen und trotzdem schreiben.
   */
  private async hochladen(inhalt: TresorInhalt, basis: string | null, nachricht: string, erzwingen = false): Promise<void> {
    if (!this.github) return;
    if (!this.repoGeprueftPrivat && !(await this.verbindungTesten())) throw new OeffentlichesRepoFehler();
    const text = JSON.stringify(await this.containerErzeugen(inhalt));
    let sha: string | null;
    try {
      sha = await this.github.speichern(text, basis, `Argos Abo-Wächter: ${nachricht}`);
    } catch (e) {
      if (!(e instanceof KonfliktFehler) || !erzwingen) throw e;
      const aktuell = await this.github.laden();
      sha = await this.github.speichern(text, aktuell?.version ?? null, `Argos Abo-Wächter: ${nachricht}`);
    }
    await this.syncStandMerken(sha, inhalt.daten.geaendertAm);
    this.syncZustandMelden('ok');
  }

  /**
   * Merkt sich den zuletzt abgeglichenen Stand.
   * @param sha - SHA auf GitHub.
   * @param geaendertAm - Änderungszeitpunkt der Daten.
   */
  private async syncStandMerken(sha: string | null, geaendertAm: string): Promise<void> {
    const k = this.syncKonfigLesen();
    if (!k) return;
    k.sha = sha;
    k.syncStand = geaendertAm;
    k.letzterSync = new Date().toISOString();
    await this.syncKonfigSchreiben(k);
  }

  /**
   * Meldet den Sync-Zustand an die Oberfläche.
   * @param zustand - Neuer Zustand.
   * @param text - Optionaler Text (Fehlermeldung).
   */
  private syncZustandMelden(zustand: SyncZustand['zustand'], text = ''): void {
    this.senden('sync', { zustand, text });
  }

  // ───────────────────────── Hilfen ─────────────────────────

  /**
   * Parst und prüft einen gespeicherten Container.
   * @param text - JSON-Text.
   * @returns Container.
   */
  private containerParsen(text: string): VerschluesselterContainer {
    const roh: unknown = JSON.parse(text);
    if (!CryptoService.istContainer(roh)) throw new Error('Unbekanntes Tresor-Format');
    return roh;
  }
}
