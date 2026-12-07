/**
 * @file Controller: verbindet Dienste (Model/Services) und Ansichten (Views).
 * Steuert Anmeldung, Reiterwechsel, Speichern, Sync, automatische Sperre und Import.
 */
import { I18nService } from '../i18n/I18nService';
import { DatenFehler } from '../models/DatenValidator';
import type { TresorInhalt } from '../models/typen';
import { AuswertungService } from '../services/AuswertungService';
import { BenachrichtigungService } from '../services/BenachrichtigungService';
import { CryptoService, EntschluesselungsFehler } from '../services/CryptoService';
import { DatenStore } from '../services/DatenStore';
import { desktop } from '../services/DesktopBruecke';
import { ExportService } from '../services/ExportService';
import { ProfilService, type Profil } from '../services/ProfilService';
import { KeinSetFileFehler, SetFileService, type SetDatei } from '../services/SetFileService';
import { GitHubFehler } from '../services/speicher/GitHubSpeicher';
import {
  FremderSchluesselFehler,
  KeineRemoteDateiFehler,
  OeffentlichesRepoFehler,
  TresorService,
  type SyncZustand,
} from '../services/TresorService';
import { ZahlungsRechner } from '../services/ZahlungsRechner';
import { AbosView } from '../views/AbosView';
import { AenderungenView } from '../views/AenderungenView';
import { AppLayout } from '../views/AppLayout';
import { h, leeren } from '../views/dom';
import { EinstellungenView } from '../views/EinstellungenView';
import { GeraeteView } from '../views/GeraeteView';
import { eingabe, feld, knopf, meldung } from '../views/komponenten/Bedienelemente';
import { Dialog } from '../views/komponenten/Dialog';
import { LoginView } from '../views/LoginView';
import type { ReiterAnsicht } from '../views/ReiterAnsicht';
import { SetFileDialoge, type SetModus } from '../views/SetFileDialoge';
import { TodosView } from '../views/TodosView';
import { UebersichtView } from '../views/UebersichtView';
import { UeberView } from '../views/UeberView';
import { REITER, type AppKontext, type ReiterId } from './AppKontext';

/**
 * Haupt-Controller der App.
 */
export class AppController implements AppKontext {
  readonly i18n = new I18nService();
  readonly auswertung = new AuswertungService();
  readonly exporter = new ExportService();
  readonly benachrichtigung = new BenachrichtigungService();
  private readonly krypto = new CryptoService();
  readonly profile = new ProfilService();
  readonly tresor = new TresorService(this.krypto, this.profile);
  readonly setFiles = new SetFileService(this.krypto);
  private readonly setDialoge = new SetFileDialoge(this.i18n);

  private datenStore: DatenStore | null = null;
  /** Name des Set-Files, das gerade „nur angesehen“ wird (sonst null). */
  private ansehenName: string | null = null;
  private layout: AppLayout | null = null;
  private ansichten = new Map<ReiterId, ReiterAnsicht>();
  private aktiv: ReiterId = 'uebersicht';
  private speicherTimer: number | undefined;
  private speichernLaeuft: Promise<void> = Promise.resolve();
  private letzteAktivitaet = Date.now();
  private sperrIntervall: number | undefined;
  private letzterSyncZustand: SyncZustand = { zustand: 'aus', text: '' };
  private letzterFokusSync = 0;

  /**
   * @param wurzel - Element, in das die App gezeichnet wird.
   */
  constructor(private readonly wurzel: HTMLElement) {}

  /** Startet die App (Anmeldemaske). */
  start(): void {
    this.tresor.konfliktLoeser = (lokal, remote) => this.konfliktFragen(lokal, remote);
    this.tresor.an('sync', (z) => {
      this.letzterSyncZustand = z;
      if (this.datenStore) this.menueAktualisieren();
    });
    this.tresor.an('remoteUebernommen', (inhalt) => this.remoteUebernehmen(inhalt));
    this.i18n.an('spracheGeaendert', () => (this.datenStore ? this.neuZeichnen() : this.loginZeigen()));
    window.addEventListener('hashchange', () => this.hashLesen());
    for (const ereignis of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) {
      window.addEventListener(ereignis, () => (this.letzteAktivitaet = Date.now()), { passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.beiFokus();
    });
    this.loginZeigen();
  }

  // ───────────────────────── AppKontext ─────────────────────────

  /** @returns Datenspeicher (nur nach dem Entsperren). */
  get store(): DatenStore {
    if (!this.datenStore) throw new Error('Tresor ist gesperrt');
    return this.datenStore;
  }

  /** @returns Heutiges Datum. */
  heute(): string {
    return ZahlungsRechner.heute();
  }

  /** @returns Letzter Sync-Zustand. */
  syncZustand(): SyncZustand {
    return this.letzterSyncZustand;
  }

  /**
   * Wechselt den Reiter (über die Adresse, damit „Zurück“ im Browser funktioniert).
   * @param id - Reiter.
   */
  reiterWechseln(id: ReiterId): void {
    location.hash = `#/${id}`;
  }

  /** Zeichnet Menü und aktuelle Ansicht neu (Scroll-Position bleibt). */
  neuZeichnen(): void {
    if (!this.layout || !this.datenStore) return;
    const scroll = window.scrollY;
    this.menueAktualisieren();
    const ansicht = this.ansicht(this.aktiv);
    leeren(this.layout.inhalt);
    if (this.ansehenName !== null) {
      const s = this.i18n.t.setFile;
      this.layout.inhalt.append(
        h('div', { class: 'ansehen-banner' },
          h('span', null, `👁 ${this.i18n.f(s.ansehenBanner, { name: this.ansehenName })}`),
          knopf(s.ansehenSchliessen, () => void this.sperren(), { variante: 'gold', klein: true }),
        ),
      );
    }
    this.layout.inhalt.append(ansicht.zeichnen());
    window.scrollTo(0, scroll);
  }

  /** Sperrt die App (vorher wird fertig gespeichert). */
  async sperren(hinweis = ''): Promise<void> {
    if (!this.datenStore) return;
    await this.abmelden();
    this.loginZeigen(hinweis);
  }

  /** Speichert fertig und meldet ab, ohne die Anmeldemaske zu zeigen. */
  private async abmelden(): Promise<void> {
    if (!this.datenStore) return;
    window.clearTimeout(this.speicherTimer);
    await this.jetztSpeichern();
    window.clearInterval(this.sperrIntervall);
    document.querySelectorAll('.dialog-hintergrund, .geraete-panel').forEach((el) => el.remove());
    this.tresor.sperren();
    this.datenStore = null;
    this.ansehenName = null;
    this.layout = null;
    this.ansichten.clear();
  }

  /** @returns Name des Set-Files, das nur angesehen wird, sonst null. */
  nurAnsehen(): string | null {
    return this.ansehenName;
  }

  /** @returns Angemeldetes Profil. */
  profilAktuell(): Profil | null {
    return this.ansehenName === null ? this.profile.aktiv() : null;
  }

  /**
   * Benennt das aktuelle Profil um.
   * @param name - Neuer Name.
   */
  profilUmbenennen(name: string): void {
    const p = this.profilAktuell();
    if (!p || !name.trim()) return;
    this.profile.umbenennen(p.id, name);
    meldung(this.i18n.t.einstellungen.profilUmbenannt);
    this.neuZeichnen();
  }

  // ───────────────────────── Set-Files ─────────────────────────

  /** Speichert das aktuelle Profil als Set-File (Ordner/Download, GitHub, Gmail). */
  async setFileSpeichern(): Promise<void> {
    const s = this.i18n.t.setFile;
    const profil = this.profilAktuell();
    if (!this.datenStore || !profil) return;
    const wahl = await this.setDialoge.speichern(profil.name, this.setFiles.mitOrdner, this.tresor.syncVerbunden);
    if (!wahl) return;
    try {
      const set = await this.setFiles.erzeugen(wahl.name, this.store.tresorInhalt, wahl.geheimnis, wahl.modus);
      let dateiname = this.setFiles.dateiname(set.name);
      if (wahl.lokal) {
        dateiname = await this.setFiles.lokalSpeichern(set);
        meldung(this.i18n.f(this.setFiles.mitOrdner ? s.gespeichertOrdner : s.gespeichertDownload, { datei: dateiname }));
      }
      if (wahl.github) {
        const pfad = await this.setFiles.githubSpeichern(await this.tresor.githubFuerSetFiles(), set);
        meldung(this.i18n.f(s.gespeichertGithub, { pfad }));
      }
      if (wahl.gmail) {
        // Ohne lokale Datei gibt es nichts zum Anhängen → dann zusätzlich herunterladen.
        if (!wahl.lokal) dateiname = await this.setFiles.lokalSpeichern(set);
        await this.setFiles.gmailOeffnen(this.i18n.f(s.gmailBetreff, { name: set.name }), this.i18n.f(s.gmailText, { datei: dateiname }));
        if (this.setFiles.mitOrdner) await desktop()?.ordnerZeigen(dateiname);
        meldung(this.i18n.f(s.gmailHinweis, { datei: dateiname }), 'hinweis');
      }
    } catch (e) {
      meldung(this.fehlerText(e), 'fehler');
    }
  }

  /** Öffnet ein Set-File (auch vor der Anmeldung) und fragt, was damit passieren soll. */
  async setFileOeffnen(): Promise<void> {
    const t = this.i18n.t;
    try {
      const angemeldet = this.datenStore !== null && this.ansehenName === null;
      const githubDa = angemeldet && this.tresor.syncVerbunden;
      const quelle = await this.setDialoge.quelle(this.setFiles.mitOrdner, githubDa);
      if (!quelle) return;
      let set: SetDatei | null = null;
      if (quelle === 'datei') {
        set = await this.setFiles.dateiWaehlen();
      } else if (quelle === 'ordner') {
        const name = await this.setDialoge.ausListe(await this.setFiles.ordnerListe());
        if (name) set = await this.setFiles.ordnerLesen(name);
      } else {
        const gh = await this.tresor.githubFuerSetFiles();
        const pfad = await this.setDialoge.ausListe(await this.setFiles.githubListe(gh));
        if (pfad) set = await this.setFiles.githubLesen(gh, pfad);
      }
      if (!set) return;
      const datei = set;
      let inhalt: TresorInhalt | null = null;
      let geheimnis = '';
      const ok = await this.setDialoge.geheimnis(datei.name, async (g) => {
        try {
          inhalt = await this.setFiles.oeffnen(datei, g);
          geheimnis = g;
          return true;
        } catch (e) {
          if (e instanceof EntschluesselungsFehler) return false;
          throw e;
        }
      });
      if (!ok || !inhalt) return;
      const geoeffnet: TresorInhalt = inhalt;
      const vorgabe = angemeldet ? this.store.daten.einstellungen.setFileLademodus : 'fragen';
      const modus: SetModus | null = vorgabe === 'fragen' ? await this.setDialoge.modus(datei.name, geoeffnet.daten, angemeldet) : vorgabe;
      if (!modus) return;
      if (modus === 'uebernehmen' && angemeldet) {
        const n = this.store.zusammenfuehren(geoeffnet.daten, `Set-File ${datei.name}`);
        meldung(n.abos + n.geraete + n.todos === 0 ? t.setFile.nichtsNeu : this.i18n.f(t.setFile.uebernommen, { ...n }));
      } else if (modus === 'ansehen') {
        await this.abmelden();
        this.entsperrt(geoeffnet, datei.name);
      } else {
        const profil = this.profile.anlegen(datei.name);
        await this.tresor.containerAlsProfilAblegen(profil.id, datei.container);
        await this.abmelden();
        this.profile.waehlen(profil.id);
        this.entsperrt(await this.tresor.entsperren(geheimnis));
        meldung(this.i18n.f(t.setFile.profilOk, { name: profil.name }));
      }
    } catch (e) {
      meldung(this.fehlerText(e), 'fehler');
    }
  }

  /** Datei-Import mit Rückfrage. */
  async importieren(): Promise<void> {
    const t = this.i18n.t;
    const datei = await this.exporter.dateiWaehlen();
    if (!datei) return;
    try {
      const ergebnis = await this.exporter.einlesen(datei);
      let inhalt: TresorInhalt;
      if (ergebnis.art === 'verschluesselt') {
        const pw = eingabe('', { type: 'password', autocomplete: 'off' });
        const ok = await Dialog.oeffnen<boolean>({
          titel: t.einstellungen.importieren,
          inhalt: feld(t.einstellungen.importGeheimnis, t.login.geheimnisInfo, pw, true),
          aktionen: [
            { text: t.allgemein.abbrechen, wert: false },
            { text: t.einstellungen.importieren, wert: true, variante: 'primaer' },
          ],
        });
        if (!ok) return;
        inhalt = await this.tresor.fremdenContainerOeffnen(ergebnis.container, pw.value);
      } else {
        inhalt = ergebnis.inhalt;
      }
      const leer = this.store.daten.abos.length === 0 && this.store.daten.todos.length === 0 && this.store.daten.geraete.length === 0;
      if (!leer) {
        const ok = await Dialog.bestaetigen(t.einstellungen.importieren, this.i18n.f(t.einstellungen.importFrage, { datei: datei.name }), t.einstellungen.importieren, t.allgemein.abbrechen);
        if (!ok) return;
      }
      this.store.allesErsetzen(inhalt.daten, datei.name);
      meldung(this.i18n.f(t.einstellungen.importOk, { abos: inhalt.daten.abos.length, geraete: inhalt.daten.geraete.length, todos: inhalt.daten.todos.length }));
    } catch (e) {
      meldung(e instanceof EntschluesselungsFehler ? t.login.falsch : this.fehlerText(e), 'fehler');
    }
  }

  /**
   * Gleicht mit GitHub ab.
   * @param still - true = Erfolg nicht melden.
   */
  async syncJetzt(still = false): Promise<void> {
    if (!this.datenStore || !this.tresor.syncVerbunden) return;
    const g = this.i18n.t.einstellungen.github;
    try {
      window.clearTimeout(this.speicherTimer);
      await this.jetztSpeichern();
      const ergebnis = await this.tresor.abgleichen(this.store.tresorInhalt);
      if (ergebnis.art === 'geladen') {
        this.remoteUebernehmen(ergebnis.inhalt);
        meldung(g.geladen);
      } else if (!still) {
        meldung(ergebnis.art === 'hochgeladen' ? g.hochgeladen : g.aktuell);
      }
    } catch (e) {
      meldung(this.i18n.f(this.i18n.t.meldungen.syncFehler, { text: this.fehlerText(e) }), 'fehler');
    }
    this.neuZeichnen();
  }

  /**
   * Übersetzt Fehler in verständliche Meldungen.
   * @param e - Fehler.
   * @returns Text.
   */
  fehlerText(e: unknown): string {
    const t = this.i18n.t;
    const g = t.einstellungen.github;
    if (e instanceof OeffentlichesRepoFehler) return g.oeffentlich;
    if (e instanceof FremderSchluesselFehler) return g.falschesGeheimnis;
    if (e instanceof KeineRemoteDateiFehler) return g.keineDatei;
    if (e instanceof KeinSetFileFehler) return t.setFile.keinSetFile;
    if (e instanceof EntschluesselungsFehler) return t.login.falsch;
    if (e instanceof GitHubFehler) return this.i18n.f(g.fehler, { text: e.message });
    if (e instanceof DatenFehler || e instanceof SyntaxError) return this.i18n.f(t.meldungen.fehler, { text: e.message });
    if (e instanceof TypeError && /fetch/i.test(e.message)) return this.i18n.f(g.fehler, { text: e.message });
    return this.i18n.f(t.meldungen.fehler, { text: e instanceof Error ? e.message : String(e) });
  }

  // ───────────────────────── Anmeldung ─────────────────────────

  /**
   * Zeigt die Anmeldemaske.
   * @param hinweis - Optionaler Hinweis.
   */
  private loginZeigen(hinweis = ''): void {
    document.title = this.i18n.t.app.name;
    const login = new LoginView(this.i18n, this.tresor, this.profile, this.setDialoge, {
      entsperrt: (inhalt) => this.entsperrt(inhalt),
      fehlerText: (e) => this.fehlerText(e),
      neuZeichnen: () => this.loginZeigen(),
      setFileOeffnen: () => void this.setFileOeffnen(),
    });
    leeren(this.wurzel);
    this.wurzel.append(login.zeichnen(hinweis));
  }

  /**
   * Nach dem Entsperren: Datenspeicher anlegen, Layout aufbauen, Sync und Erinnerungen.
   * @param inhalt - Entschlüsselter Inhalt.
   * @param ansehen - Name des Set-Files bei „Nur ansehen“ (dann wird nichts gespeichert).
   */
  private entsperrt(inhalt: TresorInhalt, ansehen: string | null = null): void {
    this.ansehenName = ansehen;
    this.datenStore = new DatenStore(inhalt, ansehen !== null);
    this.i18n.setzen(inhalt.daten.einstellungen.sprache);
    this.datenStore.an('geaendert', () => {
      this.i18n.setzen(this.store.daten.einstellungen.sprache);
      this.speichernPlanen();
      this.neuZeichnen();
    });
    this.datenStore.an('schreibgeschuetzt', () => {
      meldung(this.i18n.t.setFile.ansehenGesperrt, 'hinweis');
      document.querySelectorAll('.dialog-hintergrund, .geraete-panel').forEach((el) => el.remove());
      this.neuZeichnen();
    });
    this.layout = new AppLayout(this);
    leeren(this.wurzel);
    this.wurzel.append(this.layout.element);
    this.hashLesen();
    this.letzteAktivitaet = Date.now();
    this.sperrIntervall = window.setInterval(() => this.sperrePruefen(), 20_000);
    this.erinnerungenMelden();
    if (this.tresor.syncVerbunden && inhalt.daten.einstellungen.funktionen.autoSync) {
      this.letzterFokusSync = Date.now();
      void this.syncJetzt(true);
    }
  }

  // ───────────────────────── Ansichten ─────────────────────────

  /** Liest den Reiter aus der Adresse (#/abos …). */
  private hashLesen(): void {
    const id = location.hash.replace(/^#\/?/, '') as ReiterId;
    this.aktiv = REITER.includes(id) ? id : 'uebersicht';
    document.title = `${this.i18n.t.reiter[this.aktiv]} · ${this.i18n.t.app.name}`;
    this.neuZeichnen();
    window.scrollTo(0, 0);
  }

  /**
   * Liefert (und erzeugt bei Bedarf) die Ansicht eines Reiters.
   * Ansichten bleiben erhalten, damit Suche und Filter beim Neuzeichnen bleiben.
   * @param id - Reiter.
   * @returns Ansicht.
   */
  private ansicht(id: ReiterId): ReiterAnsicht {
    let a = this.ansichten.get(id);
    if (!a) {
      const fabrik: Record<ReiterId, () => ReiterAnsicht> = {
        uebersicht: () => new UebersichtView(this),
        abos: () => new AbosView(this),
        geraete: () => new GeraeteView(this),
        todos: () => new TodosView(this),
        einstellungen: () => new EinstellungenView(this),
        aenderungen: () => new AenderungenView(this),
        ueber: () => new UeberView(this),
      };
      a = fabrik[id]();
      this.ansichten.set(id, a);
    }
    return a;
  }

  /** Aktualisiert das Reiter-Menü (Zähler, Sprache, Sync-Knopf). */
  private menueAktualisieren(): void {
    if (!this.layout || !this.datenStore) return;
    const d = this.datenStore.daten;
    const offeneTodos = d.todos.filter((x) => !x.erledigt).length;
    const erinnerungen = d.einstellungen.funktionen.erinnerungen ? this.auswertung.erinnerungen(d, this.heute()).length : 0;
    this.layout.aktualisieren(this.aktiv, { todos: offeneTodos, uebersicht: erinnerungen });
  }

  // ───────────────────────── Speichern & Sync ─────────────────────────

  /** Speichert kurz verzögert (mehrere schnelle Änderungen = ein Speichervorgang). */
  private speichernPlanen(): void {
    window.clearTimeout(this.speicherTimer);
    this.speicherTimer = window.setTimeout(() => void this.jetztSpeichern(), 300);
  }

  /** Speichert sofort (wartet auf einen laufenden Speichervorgang). */
  private async jetztSpeichern(): Promise<void> {
    const store = this.datenStore;
    if (!store || store.nurLesen) return;
    this.speichernLaeuft = this.speichernLaeuft
      .then(() => this.tresor.speichern(store.tresorInhalt))
      .catch((e: unknown) => meldung(this.i18n.f(this.i18n.t.meldungen.speichernFehlgeschlagen, { text: this.fehlerText(e) }), 'fehler'));
    await this.speichernLaeuft;
  }

  /**
   * Übernimmt einen neueren Stand von GitHub.
   * @param inhalt - Inhalt von GitHub.
   */
  private remoteUebernehmen(inhalt: TresorInhalt): void {
    if (!this.datenStore) return;
    this.datenStore.extern(inhalt);
    this.i18n.setzen(inhalt.daten.einstellungen.sprache);
    this.neuZeichnen();
  }

  /**
   * Fragt bei einem Konflikt, welcher Stand gelten soll.
   * @param lokal - Änderungszeitpunkt lokal.
   * @param remote - Änderungszeitpunkt auf GitHub.
   * @returns Auswahl.
   */
  private async konfliktFragen(lokal: string, remote: string): Promise<'lokal' | 'remote'> {
    const g = this.i18n.t.einstellungen.github;
    const wahl = await Dialog.oeffnen<'lokal' | 'remote'>({
      titel: g.konfliktTitel,
      inhalt: h('p', { class: 'dialog-text' }, this.i18n.f(g.konfliktText, { lokal: this.i18n.zeitpunkt(lokal), remote: this.i18n.zeitpunkt(remote) })),
      aktionen: [
        { text: g.konfliktRemote, wert: 'remote', variante: 'gold' },
        { text: g.konfliktLokal, wert: 'lokal', variante: 'primaer' },
      ],
    });
    // Ohne Auswahl (Esc) wird nichts überschrieben: Stand von GitHub übernehmen wäre Datenverlust lokal,
    // daher im Zweifel den lokalen Stand behalten und hochladen (GitHub behält die alte Version als Commit).
    return wahl ?? 'lokal';
  }

  /** Holt beim Zurückkehren zur App den neuesten Stand (höchstens einmal pro Minute). */
  private beiFokus(): void {
    if (!this.datenStore || !this.tresor.syncVerbunden || !this.store.daten.einstellungen.funktionen.autoSync) return;
    if (Date.now() - this.letzterFokusSync < 60_000) return;
    this.letzterFokusSync = Date.now();
    void this.syncJetzt(true);
  }

  // ───────────────────────── Sperre & Erinnerungen ─────────────────────────

  /** Sperrt automatisch nach der eingestellten Zeit ohne Bedienung. */
  private sperrePruefen(): void {
    if (!this.datenStore) return;
    const minuten = this.store.daten.einstellungen.autoSperreMinuten;
    if (minuten > 0 && Date.now() - this.letzteAktivitaet > minuten * 60_000) {
      void this.sperren(this.i18n.t.allgemein.gesperrtNachInaktivitaet);
    }
  }

  /** Zeigt Erinnerungen als Browser-Benachrichtigung (wenn eingeschaltet). */
  private erinnerungenMelden(): void {
    const d = this.store.daten;
    if (!d.einstellungen.funktionen.erinnerungen || !d.einstellungen.funktionen.benachrichtigungen) return;
    const liste = this.auswertung.erinnerungen(d, this.heute());
    const t = this.i18n.t;
    this.benachrichtigung.taeglichZeigen(
      this.heute(),
      this.i18n.f(t.benachrichtigung.titel, { n: liste.length }),
      liste.map((e) => `${this.i18n.countdown(e.tage)}: ${e.titel} (${t.erinnerungArt[e.art]})${e.zahlung ? ` ${this.i18n.betrag(e.zahlung.posten.betrag)}` : ''}`),
    );
  }
}
