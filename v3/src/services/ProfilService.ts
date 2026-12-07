/**
 * @file Verwaltet mehrere Profile (z. B. „Max Mustermann“, „Erika“) auf einem Gerät.
 * Jedes Profil hat einen eigenen, eigens verschlüsselten Tresor und eigene Sync-Angaben.
 *
 * Gespeichert wird nur die Profil-Liste (Name + ID) im Klartext; alle Daten
 * des Profils liegen verschlüsselt in seinem Tresor.
 * Das Profil „standard“ benutzt die Speicherplätze von v1, damit vorhandene Daten weiter funktionieren.
 */
import { neueId } from '../models/standardwerte';
import type { IsoZeitpunkt } from '../models/typen';

/** Ein Profil. */
export interface Profil {
  id: string;
  name: string;
  angelegtAm: IsoZeitpunkt;
}

/** localStorage-Schlüssel der Profil-Liste. */
const LISTE = 'argos-abo.profile';
/** localStorage-Schlüssel des zuletzt gewählten Profils. */
const AKTIV = 'argos-abo.profil.aktiv';
/** ID des Profils, das die Speicherplätze von v1 benutzt. */
export const STANDARD_PROFIL = 'standard';

/**
 * Profil-Verwaltung.
 */
export class ProfilService {
  /** @returns Alle Profile (alphabetisch). */
  liste(): Profil[] {
    const roh = localStorage.getItem(LISTE);
    let profile: Profil[] = [];
    if (roh) {
      try {
        const json: unknown = JSON.parse(roh);
        if (Array.isArray(json)) profile = json.filter(ProfilService.istProfil);
      } catch {
        profile = [];
      }
    }
    // v1-Tresor ohne Profil-Liste → als Profil „Standard“ übernehmen.
    if (profile.length === 0 && localStorage.getItem(this.tresorSchluessel(STANDARD_PROFIL)) !== null) {
      profile = [{ id: STANDARD_PROFIL, name: 'Standard', angelegtAm: new Date().toISOString() }];
      this.schreiben(profile);
    }
    return profile.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /** @returns Gewähltes Profil oder null, wenn noch keins existiert. */
  aktiv(): Profil | null {
    const liste = this.liste();
    const id = localStorage.getItem(AKTIV);
    return liste.find((p) => p.id === id) ?? liste[0] ?? null;
  }

  /**
   * Wählt ein Profil.
   * @param id - Profil-ID.
   */
  waehlen(id: string): void {
    localStorage.setItem(AKTIV, id);
  }

  /**
   * Legt ein Profil an (gleiche Namen bekommen eine Nummer angehängt).
   * @param name - Gewünschter Name.
   * @returns Neues Profil.
   */
  anlegen(name: string): Profil {
    const liste = this.liste();
    const profil: Profil = { id: neueId(), name: this.freierName(name, liste), angelegtAm: new Date().toISOString() };
    this.schreiben([...liste, profil]);
    return profil;
  }

  /**
   * Benennt ein Profil um.
   * @param id - Profil-ID.
   * @param name - Neuer Name.
   */
  umbenennen(id: string, name: string): void {
    const liste = this.liste();
    const p = liste.find((x) => x.id === id);
    if (!p || !name.trim()) return;
    p.name = this.freierName(name, liste.filter((x) => x.id !== id));
    this.schreiben(liste);
  }

  /**
   * @param id - Profil-ID.
   * @returns localStorage-Schlüssel des Tresors.
   */
  tresorSchluessel(id: string): string {
    return id === STANDARD_PROFIL ? 'argos-abo.tresor' : `argos-abo.tresor.${id}`;
  }

  /**
   * @param id - Profil-ID.
   * @returns localStorage-Schlüssel der Sync-Angaben.
   */
  syncSchluessel(id: string): string {
    return id === STANDARD_PROFIL ? 'argos-abo.sync' : `argos-abo.sync.${id}`;
  }

  /**
   * Liefert einen Namen, den noch kein Profil hat („Erika“ → „Erika (2)“).
   * @param wunsch - Gewünschter Name.
   * @param liste - Vorhandene Profile.
   * @returns Freier Name.
   */
  private freierName(wunsch: string, liste: Profil[]): string {
    const basis = wunsch.trim().slice(0, 60) || 'Profil';
    const belegt = new Set(liste.map((p) => p.name.toLowerCase()));
    if (!belegt.has(basis.toLowerCase())) return basis;
    for (let i = 2; ; i++) {
      const name = `${basis} (${i})`;
      if (!belegt.has(name.toLowerCase())) return name;
    }
  }

  /**
   * Speichert die Liste.
   * @param liste - Profile.
   */
  private schreiben(liste: Profil[]): void {
    localStorage.setItem(LISTE, JSON.stringify(liste));
  }

  /**
   * Prüft einen gespeicherten Eintrag.
   * @param wert - Unbekannter Wert.
   * @returns true, wenn es ein Profil ist.
   */
  private static istProfil(wert: unknown): wert is Profil {
    if (typeof wert !== 'object' || wert === null) return false;
    const r = wert as Record<string, unknown>;
    return typeof r.id === 'string' && typeof r.name === 'string';
  }
}
