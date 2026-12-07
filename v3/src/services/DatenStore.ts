/**
 * @file Zentrale Datenhaltung (Model-Schicht): alle Änderungen laufen hier durch.
 * Jede Änderung wird – wenn eingeschaltet – im Verlauf gespeichert und kann
 * einzeln oder als „Stand bis hierhin“ rückgängig gemacht werden.
 */
import { neueId } from '../models/standardwerte';
import type {
  Abo,
  AppDaten,
  Einstellungen,
  Geraet,
  Todo,
  TresorInhalt,
  VerlaufAktion,
  VerlaufBereich,
  VerlaufEintrag,
} from '../models/typen';
import { EventBus } from './EventBus';

/** Ereignisse des Datenspeichers. */
export interface DatenEreignisse {
  /** Daten wurden geändert (Nutzlast: Grund für die Commit-Nachricht). */
  geaendert: string;
  /** Eine Änderung wurde abgelehnt, weil nur angesehen wird. */
  schreibgeschuetzt: null;
}

/** Ergebnis beim Übernehmen fremder Daten. */
export interface Uebernahme {
  abos: number;
  geraete: number;
  todos: number;
}

/** Tiefe Kopie (Daten sind reines JSON). */
function kopie<T>(wert: T): T {
  return JSON.parse(JSON.stringify(wert)) as T;
}

/** Listenbereiche mit Objekten, die eine `id` haben. */
type ListenBereich = 'abo' | 'geraet' | 'todo';

/**
 * Datenspeicher mit Verlauf.
 */
export class DatenStore extends EventBus<DatenEreignisse> {
  private inhalt: TresorInhalt;

  /**
   * @param inhalt - Entschlüsselter Tresor-Inhalt.
   * @param nurLesen - true = „Nur ansehen“ (jede Änderung wird abgelehnt).
   */
  constructor(
    inhalt: TresorInhalt,
    readonly nurLesen = false,
  ) {
    super();
    this.inhalt = inhalt;
  }

  /**
   * Prüft den Schreibschutz und meldet eine abgelehnte Änderung.
   * @returns true, wenn die Änderung abgelehnt wird.
   */
  private gesperrt(): boolean {
    if (this.nurLesen) this.senden('schreibgeschuetzt', null);
    return this.nurLesen;
  }

  /** @returns Aktuelle Daten (nur lesen – Änderungen über die Methoden). */
  get daten(): Readonly<AppDaten> {
    return this.inhalt.daten;
  }

  /** @returns Verlauf, neueste zuerst. */
  get verlauf(): readonly VerlaufEintrag[] {
    return this.inhalt.verlauf;
  }

  /** @returns Kompletter Inhalt (für Speichern/Export). */
  get tresorInhalt(): TresorInhalt {
    return this.inhalt;
  }

  /**
   * Ersetzt den Inhalt ohne Verlaufseintrag (z. B. neuer Stand von GitHub).
   * @param inhalt - Neuer Inhalt.
   */
  extern(inhalt: TresorInhalt): void {
    this.inhalt = inhalt;
  }

  // ───────────────────────── Abos ─────────────────────────

  /**
   * Legt ein Abo an oder ändert es.
   * @param abo - Vollständiges Abo.
   */
  aboSpeichern(abo: Abo): void {
    this.listeSpeichern('abo', this.inhalt.daten.abos, abo, abo.haendler);
  }

  /**
   * Löscht ein Abo.
   * @param id - ID des Abos.
   */
  aboLoeschen(id: string): void {
    this.listeLoeschen('abo', this.inhalt.daten.abos, id, (a) => a.haendler);
  }

  /** @returns Nächste freie Abo-Nummer. */
  naechsteAboNr(): number {
    return Math.max(0, ...this.inhalt.daten.abos.map((a) => a.nr)) + 1;
  }

  // ───────────────────────── Geräte ─────────────────────────

  /**
   * Legt ein Gerät an oder ändert es.
   * @param geraet - Vollständiges Gerät.
   */
  geraetSpeichern(geraet: Geraet): void {
    this.listeSpeichern('geraet', this.inhalt.daten.geraete, geraet, geraet.name);
  }

  /**
   * Ändert nur den Status eines Geräts.
   * @param id - Geräte-ID.
   * @param status - Neuer Status.
   */
  geraeteStatusSetzen(id: string, status: Geraet['status']): void {
    const g = this.inhalt.daten.geraete.find((x) => x.id === id);
    if (g && g.status !== status) this.geraetSpeichern({ ...g, status });
  }

  /**
   * Löscht ein Gerät (Zuordnungen in Abos bleiben als „unbekanntes Gerät“ erkennbar
   * und werden beim Wiederherstellen wieder sichtbar).
   * @param id - Geräte-ID.
   */
  geraetLoeschen(id: string): void {
    this.listeLoeschen('geraet', this.inhalt.daten.geraete, id, (g) => g.name);
  }

  // ───────────────────────── To-dos ─────────────────────────

  /**
   * Legt ein To-do an oder ändert es.
   * @param todo - Vollständiges To-do.
   */
  todoSpeichern(todo: Todo): void {
    this.listeSpeichern('todo', this.inhalt.daten.todos, todo, todo.aufgabe);
  }

  /**
   * Hakt ein To-do ab bzw. wieder auf.
   * @param id - To-do-ID.
   * @param erledigt - Neuer Zustand.
   * @param heute - Heutiges Datum (ISO).
   */
  todoUmschalten(id: string, erledigt: boolean, heute: string): void {
    const t = this.inhalt.daten.todos.find((x) => x.id === id);
    if (t) this.todoSpeichern({ ...t, erledigt, erledigtAm: erledigt ? heute : null });
  }

  /**
   * Löscht ein To-do.
   * @param id - To-do-ID.
   */
  todoLoeschen(id: string): void {
    this.listeLoeschen('todo', this.inhalt.daten.todos, id, (t) => t.aufgabe);
  }

  /** @returns Nächste freie To-do-Nummer. */
  naechsteTodoNr(): number {
    return Math.max(0, ...this.inhalt.daten.todos.map((t) => t.nr)) + 1;
  }

  // ───────────────────────── Einstellungen ─────────────────────────

  /**
   * Ändert Einstellungen.
   * @param neu - Vollständige neue Einstellungen.
   */
  einstellungenSetzen(neu: Einstellungen): void {
    if (this.gesperrt()) return;
    const vorher = kopie(this.inhalt.daten.einstellungen);
    if (JSON.stringify(vorher) === JSON.stringify(neu)) return;
    this.inhalt.daten.einstellungen = kopie(neu);
    this.protokollieren('einstellungen', 'geaendert', '', '', vorher, kopie(neu));
    // Ein Abschalten des Verlaufs wird selbst noch protokolliert, danach nicht mehr.
    this.fertig('Einstellungen geändert');
  }

  // ───────────────────────── Alles ersetzen / Verlauf ─────────────────────────

  /**
   * Ersetzt alle Daten (Import). Der alte Stand kommt in den Verlauf.
   * @param daten - Neue Daten.
   * @param titel - Beschreibung (z. B. Dateiname).
   */
  allesErsetzen(daten: AppDaten, titel: string): void {
    if (this.gesperrt()) return;
    const vorher = kopie(this.inhalt.daten);
    this.inhalt.daten = kopie(daten);
    this.protokollieren('alles', 'importiert', '', titel, vorher, kopie(daten));
    this.fertig(`Import: ${titel}`);
  }

  /**
   * Übernimmt Abos, Geräte und To-dos aus fremden Daten (z. B. Set-File von Erika).
   * Einträge, die es schon gibt (gleiche ID), bleiben unverändert; neue werden ergänzt
   * und bekommen die nächste freie Nummer. Einstellungen werden nicht übernommen.
   * Der alte Stand kommt in den Verlauf (wiederherstellbar).
   * @param fremd - Fremde Daten.
   * @param titel - Beschreibung für den Verlauf.
   * @returns Anzahl übernommener Einträge.
   */
  zusammenfuehren(fremd: AppDaten, titel: string): Uebernahme {
    const ergebnis: Uebernahme = { abos: 0, geraete: 0, todos: 0 };
    if (this.gesperrt()) return ergebnis;
    const vorher = kopie(this.inhalt.daten);
    const d = this.inhalt.daten;
    const neu = <T extends { id: string }>(liste: T[], quelle: T[]): T[] => {
      const ids = new Set(liste.map((x) => x.id));
      return kopie(quelle.filter((x) => !ids.has(x.id)));
    };
    for (const g of neu(d.geraete, fremd.geraete)) {
      d.geraete.push(g);
      ergebnis.geraete++;
    }
    let aboNr = this.naechsteAboNr();
    for (const a of neu(d.abos, fremd.abos)) {
      d.abos.push({ ...a, nr: aboNr++ });
      ergebnis.abos++;
    }
    let todoNr = this.naechsteTodoNr();
    for (const t of neu(d.todos, fremd.todos)) {
      d.todos.push({ ...t, nr: todoNr++ });
      ergebnis.todos++;
    }
    if (ergebnis.abos + ergebnis.geraete + ergebnis.todos === 0) return ergebnis;
    this.protokollieren('alles', 'importiert', '', titel, vorher, kopie(d));
    this.fertig(`Übernommen: ${titel}`);
    return ergebnis;
  }

  /**
   * Macht einen einzelnen Verlaufseintrag rückgängig.
   * @param eintragId - ID des Verlaufseintrags.
   * @param titel - Text für den neuen Verlaufseintrag.
   */
  rueckgaengig(eintragId: string, titel: string): void {
    if (this.gesperrt()) return;
    const e = this.inhalt.verlauf.find((v) => v.id === eintragId);
    if (!e) return;
    const vorher = kopie(this.inhalt.daten);
    this.anwenden(e, 'vorher');
    this.protokollieren('alles', 'wiederhergestellt', '', titel, vorher, kopie(this.inhalt.daten));
    this.fertig(titel);
  }

  /**
   * Stellt den Stand direkt vor einem Verlaufseintrag wieder her
   * (alle neueren Einträge werden – neueste zuerst – rückgängig gemacht).
   * @param eintragId - ID des Verlaufseintrags.
   * @param titel - Text für den neuen Verlaufseintrag.
   */
  wiederherstellenBis(eintragId: string, titel: string): void {
    if (this.gesperrt()) return;
    const index = this.inhalt.verlauf.findIndex((v) => v.id === eintragId);
    if (index < 0) return;
    const vorher = kopie(this.inhalt.daten);
    // Verlauf ist „neueste zuerst“: Einträge 0..index rückwärts anwenden.
    for (let i = 0; i <= index; i++) {
      const e = this.inhalt.verlauf[i];
      if (e) this.anwenden(e, 'vorher');
    }
    this.protokollieren('alles', 'wiederhergestellt', '', titel, vorher, kopie(this.inhalt.daten));
    this.fertig(titel);
  }

  /**
   * Setzt den gespeicherten Zustand eines Verlaufseintrags in die Daten ein.
   * @param e - Verlaufseintrag.
   * @param seite - 'vorher' (rückgängig) oder 'nachher'.
   */
  private anwenden(e: VerlaufEintrag, seite: 'vorher' | 'nachher'): void {
    const wert = kopie(e[seite]);
    const d = this.inhalt.daten;
    switch (e.bereich) {
      case 'alles':
        if (wert) this.inhalt.daten = wert as AppDaten;
        return;
      case 'einstellungen':
        if (wert) d.einstellungen = wert as Einstellungen;
        return;
      case 'abo':
        this.listeErsetzen(d.abos, e.objektId, wert as Abo | null);
        return;
      case 'geraet':
        this.listeErsetzen(d.geraete, e.objektId, wert as Geraet | null);
        return;
      case 'todo':
        this.listeErsetzen(d.todos, e.objektId, wert as Todo | null);
        return;
    }
  }

  // ───────────────────────── interne Hilfen ─────────────────────────

  /**
   * Ersetzt, ergänzt oder entfernt ein Objekt in einer Liste.
   * @param liste - Zielliste.
   * @param id - Objekt-ID.
   * @param wert - Neuer Wert oder null (= entfernen).
   */
  private listeErsetzen<T extends { id: string }>(liste: T[], id: string, wert: T | null): void {
    const i = liste.findIndex((x) => x.id === id);
    if (wert === null) {
      if (i >= 0) liste.splice(i, 1);
    } else if (i >= 0) {
      liste[i] = wert;
    } else {
      liste.push(wert);
    }
  }

  /**
   * Speichert ein Objekt in einer Liste und protokolliert die Änderung.
   * @param bereich - Bereich für den Verlauf.
   * @param liste - Zielliste.
   * @param objekt - Neues Objekt.
   * @param titel - Lesbarer Titel.
   */
  private listeSpeichern<T extends { id: string }>(bereich: ListenBereich, liste: T[], objekt: T, titel: string): void {
    if (this.gesperrt()) return;
    const alt = liste.find((x) => x.id === objekt.id) ?? null;
    if (alt && JSON.stringify(alt) === JSON.stringify(objekt)) return;
    const neu = kopie(objekt);
    this.listeErsetzen(liste, objekt.id, neu);
    this.protokollieren(bereich, alt ? 'geaendert' : 'angelegt', objekt.id, titel, alt ? kopie(alt) : null, kopie(neu));
    this.fertig(`${titel} ${alt ? 'geändert' : 'angelegt'}`);
  }

  /**
   * Löscht ein Objekt aus einer Liste und protokolliert es.
   * @param bereich - Bereich.
   * @param liste - Liste.
   * @param id - Objekt-ID.
   * @param titelVon - Liefert den Titel.
   */
  private listeLoeschen<T extends { id: string }>(
    bereich: ListenBereich,
    liste: T[],
    id: string,
    titelVon: (o: T) => string,
  ): void {
    if (this.gesperrt()) return;
    const alt = liste.find((x) => x.id === id);
    if (!alt) return;
    this.listeErsetzen(liste, id, null);
    this.protokollieren(bereich, 'geloescht', id, titelVon(alt), kopie(alt), null);
    this.fertig(`${titelVon(alt)} gelöscht`);
  }

  /**
   * Schreibt einen Verlaufseintrag (wenn der Verlauf eingeschaltet ist).
   */
  private protokollieren(
    bereich: VerlaufBereich,
    aktion: VerlaufAktion,
    objektId: string,
    titel: string,
    vorher: unknown,
    nachher: unknown,
  ): void {
    const verlaufAn =
      this.inhalt.daten.einstellungen.funktionen.verlauf ||
      // Das Ausschalten selbst wird noch gespeichert, damit es rückgängig gemacht werden kann.
      (bereich === 'einstellungen' && (vorher as Einstellungen | null)?.funktionen.verlauf === true);
    if (!verlaufAn) return;
    this.inhalt.verlauf.unshift({
      id: neueId(),
      zeitpunkt: new Date().toISOString(),
      bereich,
      aktion,
      objektId,
      titel,
      vorher,
      nachher,
    });
    const max = this.inhalt.daten.einstellungen.verlaufMaxEintraege;
    if (this.inhalt.verlauf.length > max) this.inhalt.verlauf.length = max;
  }

  /**
   * Schließt eine Änderung ab: Zeitstempel setzen und Zuhörer benachrichtigen.
   * @param grund - Beschreibung.
   */
  private fertig(grund: string): void {
    this.inhalt.daten.geaendertAm = new Date().toISOString();
    this.senden('geaendert', grund);
  }
}
