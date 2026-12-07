/**
 * @file Speichert den verschlüsselten Tresor als Datei in einem PRIVATEN GitHub-Repo
 * (GitHub Contents API). Jede Speicherung ist ein Commit – GitHub hebt also
 * automatisch alle früheren Versionen auf.
 */
import { KonfliktFehler, type SpeicherAdapter, type SpeicherStand } from './SpeicherAdapter';

/** Nicht geheime Sync-Einstellungen. */
export interface GitHubKonfig {
  /** GitHub-Benutzername. */
  besitzer: string;
  /** Name des privaten Daten-Repos. */
  repo: string;
  /** Dateipfad im Repo. */
  pfad: string;
  /** Branch. */
  zweig: string;
}

/** Fehler der GitHub-API mit HTTP-Status. */
export class GitHubFehler extends Error {
  constructor(
    readonly status: number,
    nachricht: string,
  ) {
    super(nachricht);
    this.name = 'GitHubFehler';
  }
}

/**
 * Kodiert Text (UTF-8) als Base64.
 * @param text - Eingabe.
 * @returns Base64.
 */
function utf8ZuBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/**
 * Dekodiert Base64 (mit Zeilenumbrüchen, wie GitHub sie liefert) zu UTF-8-Text.
 * @param b64 - Base64.
 * @returns Text.
 */
function base64ZuUtf8(b64: string): string {
  const s = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Speicher-Adapter für GitHub.
 */
export class GitHubSpeicher implements SpeicherAdapter {
  readonly kennung = 'github';
  private static readonly API = 'https://api.github.com';

  /**
   * @param konfig - Repo-Angaben.
   * @param token - Personal Access Token (nur im Arbeitsspeicher).
   */
  constructor(
    private readonly konfig: GitHubKonfig,
    private readonly token: string,
  ) {}

  /**
   * @param pfad - Pfad im Repo (Datei oder Ordner).
   * @returns URL in der Contents-API.
   */
  private inhaltUrl(pfad: string): string {
    const { besitzer, repo } = this.konfig;
    const pfadKodiert = pfad
      .split('/')
      .filter(Boolean)
      .map((teil) => encodeURIComponent(teil))
      .join('/');
    return `${GitHubSpeicher.API}/repos/${encodeURIComponent(besitzer)}/${encodeURIComponent(repo)}/contents/${pfadKodiert}`;
  }

  /**
   * Führt eine Anfrage an die GitHub-API aus.
   * @param url - Ziel.
   * @param init - Fetch-Optionen.
   * @param accept - Accept-Header.
   * @returns Antwort.
   */
  private async anfrage(url: string, init: RequestInit = {}, accept = 'application/vnd.github+json'): Promise<Response> {
    return fetch(url, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: accept,
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  }

  /**
   * Liest die Fehlermeldung aus einer Antwort.
   * @param antwort - Fehlerhafte Antwort.
   * @returns GitHubFehler.
   */
  private async fehler(antwort: Response): Promise<GitHubFehler> {
    let text = `${antwort.status} ${antwort.statusText}`;
    try {
      const json = (await antwort.json()) as { message?: string };
      if (json.message) text = `${antwort.status}: ${json.message}`;
    } catch {
      /* keine JSON-Antwort */
    }
    return new GitHubFehler(antwort.status, text);
  }

  /**
   * Prüft, ob das Repo erreichbar und privat ist.
   * @returns true = privat, false = öffentlich.
   * @throws GitHubFehler bei Zugriffsproblemen.
   */
  async istPrivat(): Promise<boolean> {
    const { besitzer, repo } = this.konfig;
    const antwort = await this.anfrage(
      `${GitHubSpeicher.API}/repos/${encodeURIComponent(besitzer)}/${encodeURIComponent(repo)}`,
    );
    if (!antwort.ok) throw await this.fehler(antwort);
    const json = (await antwort.json()) as { private?: boolean };
    return json.private === true;
  }

  /** @returns Gespeicherter Stand oder null, wenn die Datei noch nicht existiert. */
  async laden(): Promise<SpeicherStand | null> {
    return this.dateiLaden(this.konfig.pfad);
  }

  /**
   * Liest eine beliebige Datei im Repo.
   * @param pfad - Pfad im Repo.
   * @returns Inhalt und SHA oder null, wenn es die Datei nicht gibt.
   */
  async dateiLaden(pfad: string): Promise<SpeicherStand | null> {
    const url = `${this.inhaltUrl(pfad)}?ref=${encodeURIComponent(this.konfig.zweig)}`;
    const antwort = await this.anfrage(url);
    if (antwort.status === 404) return null;
    if (!antwort.ok) throw await this.fehler(antwort);
    const json = (await antwort.json()) as { sha: string; content?: string; encoding?: string; size?: number };
    if (json.content && json.encoding === 'base64') {
      return { inhalt: base64ZuUtf8(json.content), version: json.sha };
    }
    // Dateien über 1 MB liefert die API nur im Roh-Format.
    const roh = await this.anfrage(url, {}, 'application/vnd.github.raw+json');
    if (!roh.ok) throw await this.fehler(roh);
    return { inhalt: await roh.text(), version: json.sha };
  }

  /**
   * Speichert den Stand als Commit.
   * @param inhalt - Verschlüsselter Container (JSON).
   * @param basisVersion - SHA des Stands, auf dem die Änderung beruht.
   * @param nachricht - Commit-Nachricht.
   * @returns Neuer SHA.
   * @throws KonfliktFehler, wenn ein anderes Gerät inzwischen gespeichert hat.
   */
  async speichern(inhalt: string, basisVersion: string | null, nachricht: string): Promise<string | null> {
    return this.dateiSpeichern(this.konfig.pfad, inhalt, basisVersion, nachricht);
  }

  /**
   * Listet die Dateien eines Ordners im Repo.
   * @param ordner - Ordnerpfad.
   * @returns Dateien (Name und Pfad); leer, wenn der Ordner nicht existiert.
   */
  async ordnerListe(ordner: string): Promise<{ name: string; pfad: string }[]> {
    const antwort = await this.anfrage(`${this.inhaltUrl(ordner)}?ref=${encodeURIComponent(this.konfig.zweig)}`);
    if (antwort.status === 404) return [];
    if (!antwort.ok) throw await this.fehler(antwort);
    const json: unknown = await antwort.json();
    if (!Array.isArray(json)) return [];
    return json
      .filter((x): x is { type: string; name: string; path: string } => typeof x === 'object' && x !== null && (x as { type?: unknown }).type === 'file')
      .map((x) => ({ name: x.name, pfad: x.path }));
  }

  /**
   * Schreibt eine beliebige Datei als Commit.
   * @param pfad - Pfad im Repo.
   * @param inhalt - Text.
   * @param basisVersion - SHA der vorhandenen Datei oder null für eine neue.
   * @param nachricht - Commit-Nachricht.
   * @returns Neuer SHA.
   * @throws KonfliktFehler, wenn die Datei inzwischen anders aussieht oder schon existiert.
   */
  async dateiSpeichern(pfad: string, inhalt: string, basisVersion: string | null, nachricht: string): Promise<string | null> {
    const body: Record<string, string> = {
      message: nachricht,
      content: utf8ZuBase64(inhalt),
      branch: this.konfig.zweig,
    };
    if (basisVersion) body.sha = basisVersion;
    const antwort = await this.anfrage(this.inhaltUrl(pfad), { method: 'PUT', body: JSON.stringify(body) });
    if (antwort.status === 409 || antwort.status === 422) throw new KonfliktFehler();
    if (!antwort.ok) throw await this.fehler(antwort);
    const json = (await antwort.json()) as { content?: { sha?: string } };
    return json.content?.sha ?? null;
  }
}
