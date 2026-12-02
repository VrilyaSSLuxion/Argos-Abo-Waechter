/**
 * @file Reiter „To-dos“.
 */
import { neuesTodo } from '../models/standardwerte';
import type { Todo } from '../models/typen';
import { ZahlungsRechner } from '../services/ZahlungsRechner';
import { h } from './dom';
import { abzeichen, datumsEingabe, eingabe, feld, knopf, meldung, schalter, textfeld } from './komponenten/Bedienelemente';
import { Dialog } from './komponenten/Dialog';
import { info } from './komponenten/Info';
import { ReiterAnsicht } from './ReiterAnsicht';

/**
 * Aufgabenliste mit Häkchen.
 */
export class TodosView extends ReiterAnsicht {
  /** Nur offene Aufgaben zeigen (bleibt beim Neuzeichnen erhalten). */
  private nurOffen = false;

  /** @returns Inhalt des Reiters. */
  zeichnen(): HTMLElement {
    const t = this.t;
    const td = t.todos;
    const { i18n, store } = this.kontext;
    const alle = [...store.daten.todos].sort((a, b) => Number(a.erledigt) - Number(b.erledigt) || a.nr - b.nr);
    const sichtbar = this.nurOffen ? alle.filter((x) => !x.erledigt) : alle;
    const offen = alle.filter((x) => !x.erledigt).length;
    return h(
      'section',
      { class: 'seite' },
      this.seitenKopf(t.reiter.todos, t.reiterInfo.todos, [
        abzeichen(i18n.f(td.offen, { n: offen }), offen ? 'status-pruefen' : 'status-laeuft'),
        schalter(td.nurOffen, td.nurOffenInfo, this.nurOffen, (an) => {
          this.nurOffen = an;
          this.kontext.neuZeichnen();
        }),
        h('div', { class: 'werkzeug' }, knopf(`+ ${td.neu}`, () => void this.bearbeiten(null), { variante: 'gold' }), info(td.neu, td.neuInfo)),
      ]),
      sichtbar.length === 0 ? h('p', { class: 'gedimmt leer' }, td.keineEintraege) : h('ul', { class: 'todo-liste' }, sichtbar.map((x) => this.eintrag(x))),
    );
  }

  /**
   * Ein To-do als Karte.
   * @param todo - Aufgabe.
   * @returns Listeneintrag.
   */
  private eintrag(todo: Todo): HTMLElement {
    const t = this.t;
    const td = t.todos;
    const { i18n, store } = this.kontext;
    const heute = this.kontext.heute();
    const box = h('input', { type: 'checkbox', class: 'todo-box', checked: todo.erledigt, 'aria-label': td.erledigt, title: `${td.erledigt}: ${td.info.erledigt}` });
    box.addEventListener('change', () => store.todoUmschalten(todo.id, box.checked, heute));
    let faellig: HTMLElement | null = null;
    if (todo.faelligAm) {
      const tage = ZahlungsRechner.tageZwischen(heute, todo.faelligAm);
      faellig = h(
        'span',
        { class: 'todo-faellig' },
        `${td.faellig}: ${i18n.datum(todo.faelligAm)} `,
        !todo.erledigt ? abzeichen(tage < 0 ? `${td.ueberfaellig} (${i18n.countdown(tage)})` : i18n.countdown(tage), tage < 0 ? 'status-gekuendigt' : tage <= 7 ? 'status-pruefen' : 'rest') : null,
      );
    }
    return h(
      'li',
      { class: `todo karte${todo.erledigt ? ' todo-erledigt' : ''}` },
      h('label', { class: 'todo-haken' }, box),
      h(
        'div',
        { class: 'todo-inhalt' },
        h('div', { class: 'todo-titel' }, h('span', { class: 'todo-nr' }, `${todo.nr}.`), ' ', h('strong', null, todo.aufgabe)),
        todo.details ? h('div', { class: 'todo-details' }, todo.details) : null,
        h('div', { class: 'zeile umbruch gedimmt' }, faellig, todo.erledigt && todo.erledigtAm ? h('span', null, i18n.f(td.erledigtAm, { datum: i18n.datum(todo.erledigtAm) })) : null),
      ),
      h(
        'div',
        { class: 'todo-aktionen' },
        knopf('✎', () => void this.bearbeiten(todo), { klein: true, titel: t.allgemein.bearbeiten }),
        knopf('🗑', () => void this.loeschen(todo), { klein: true, variante: 'gefahr', titel: t.allgemein.loeschen }),
      ),
    );
  }

  /**
   * Formular zum Anlegen/Bearbeiten.
   * @param todo - Aufgabe oder null für eine neue.
   */
  private async bearbeiten(todo: Todo | null): Promise<void> {
    const t = this.t;
    const td = t.todos;
    const { store, i18n } = this.kontext;
    const vorlage = todo ? { ...todo } : neuesTodo(store.naechsteTodoNr());
    const aufgabe = eingabe(vorlage.aufgabe);
    const details = textfeld(vorlage.details);
    details.rows = 5;
    const faellig = datumsEingabe(vorlage.faelligAm);
    const erledigt = h('input', { type: 'checkbox', checked: vorlage.erledigt });
    const ok = await Dialog.oeffnen<boolean>({
      titel: todo ? td.titelBearbeiten : td.titelNeu,
      inhalt: h(
        'div',
        { class: 'formular' },
        h('div', { class: 'felder' }, feld(td.aufgabe, td.info.aufgabe, aufgabe, true), feld(td.details, td.info.details, details, true), feld(td.faellig, td.info.faellig, faellig), feld(td.erledigt, td.info.erledigt, h('label', { class: 'zeile' }, erledigt, td.erledigt))),
      ),
      aktionen: [
        { text: t.allgemein.abbrechen, wert: false },
        {
          text: t.allgemein.speichern,
          wert: true,
          variante: 'primaer',
          pruefen: () => {
            if (aufgabe.value.trim()) return true;
            meldung(i18n.f(t.allgemein.pflichtfeld, { feld: td.aufgabe }), 'fehler');
            return false;
          },
        },
      ],
    });
    if (!ok) return;
    const istErledigt = erledigt.checked;
    store.todoSpeichern({
      ...vorlage,
      aufgabe: aufgabe.value.trim(),
      details: details.value.trim(),
      faelligAm: faellig.value || null,
      erledigt: istErledigt,
      erledigtAm: istErledigt ? (vorlage.erledigtAm ?? this.kontext.heute()) : null,
    });
    meldung(t.meldungen.gespeichert);
  }

  /**
   * Löscht nach Rückfrage.
   * @param todo - Aufgabe.
   */
  private async loeschen(todo: Todo): Promise<void> {
    const t = this.t;
    const ok = await Dialog.bestaetigen(t.allgemein.loeschenTitel, this.kontext.i18n.f(t.allgemein.loeschenFrage, { name: todo.aufgabe }), t.allgemein.loeschen, t.allgemein.abbrechen, true);
    if (!ok) return;
    this.kontext.store.todoLoeschen(todo.id);
    meldung(t.meldungen.geloescht);
  }
}
