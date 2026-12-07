/**
 * @file „PCs/Handys“-Ausklappmenü: mehrere Geräte per Häkchen auswählen,
 * rechts neben jedem Gerät steht (und ändert sich) der Status.
 *
 * Modus `global`: Der Status ist der des Geräts – Änderungen gelten überall.
 * Modus `proAbo`: Jedes Abo hat einen eigenen Status pro Gerät.
 */
import type { I18nService } from '../../i18n/I18nService';
import type { Geraet, GeraeteStatus, GeraeteStatusModus, GeraeteZuordnung } from '../../models/typen';
import { h } from '../dom';

/** Ergebnis beim Schließen des Menüs. */
export interface GeraeteAuswahlErgebnis {
  zuordnungen: GeraeteZuordnung[];
  /** Im Modus `global` geänderte Gerätestatus (Geräte-ID → Status). */
  globaleStatus: Map<string, GeraeteStatus>;
}

/** Reihenfolge der Status in der Auswahl. */
const STATUS: GeraeteStatus[] = ['inBenutzung', 'kaputt', 'ausgemustert', 'unbekannt'];

/** Gerade geöffnetes Menü (es ist immer nur eins offen). */
let offenesMenue: GeraeteAuswahl | null = null;

/**
 * Ausklappmenü zur Geräteauswahl.
 */
export class GeraeteAuswahl {
  readonly element: HTMLDivElement;
  private readonly knopf: HTMLButtonElement;
  private panel: HTMLDivElement | null = null;
  private zuordnungen: GeraeteZuordnung[];
  private readonly globaleStatus = new Map<string, GeraeteStatus>();
  private geaendert = false;
  private readonly aussenKlick = (e: MouseEvent): void => {
    if (!this.element.contains(e.target as Node) && !this.panel?.contains(e.target as Node)) this.schliessen();
  };
  private readonly tastatur = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.schliessen();
  };

  /**
   * @param geraete - Alle Geräte.
   * @param zuordnungen - Aktuelle Zuordnungen des Abos.
   * @param modus - Status-Modus aus den Einstellungen.
   * @param i18n - Sprachdienst.
   * @param beiSchliessen - Wird beim Schließen aufgerufen, wenn sich etwas geändert hat.
   */
  constructor(
    private readonly geraete: readonly Geraet[],
    zuordnungen: readonly GeraeteZuordnung[],
    private readonly modus: GeraeteStatusModus,
    private readonly i18n: I18nService,
    private readonly beiSchliessen: (ergebnis: GeraeteAuswahlErgebnis) => void,
  ) {
    this.zuordnungen = zuordnungen.map((z) => ({ ...z }));
    this.knopf = h('button', { type: 'button', class: 'knopf knopf-standard geraete-knopf', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    this.knopf.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.panel) this.schliessen();
      else this.oeffnen();
    });
    this.element = h('div', { class: 'geraete-auswahl' }, this.knopf);
    this.knopfBeschriften();
  }

  /** @returns Aktuelle Zuordnungen. */
  get wert(): GeraeteZuordnung[] {
    return this.zuordnungen.map((z) => ({ ...z }));
  }

  /** @returns Im Modus `global` vorgemerkte Statusänderungen. */
  get statusAenderungen(): Map<string, GeraeteStatus> {
    return new Map(this.globaleStatus);
  }

  /**
   * Status, der für ein Gerät angezeigt wird.
   * @param g - Gerät.
   * @returns Status oder null (= wie Gerät, nur Modus proAbo).
   */
  private anzeigeStatus(g: Geraet): GeraeteStatus | null {
    if (this.modus === 'global') return this.globaleStatus.get(g.id) ?? g.status;
    return this.zuordnungen.find((z) => z.geraetId === g.id)?.status ?? null;
  }

  /** Beschriftet den Knopf mit den gewählten Geräten. */
  private knopfBeschriften(): void {
    const t = this.i18n.t;
    const namen = this.zuordnungen.map((z) => this.geraete.find((g) => g.id === z.geraetId)).filter((g): g is Geraet => !!g);
    const inhalt =
      namen.length === 0
        ? [h('span', { class: 'gedimmt' }, t.geraeteAuswahl.keine)]
        : namen.map((g) => {
            const s = this.anzeigeStatus(g) ?? g.status;
            return h('span', { class: `chip geraet-${s}`, title: t.geraeteStatus[s] }, g.name);
          });
    this.knopf.replaceChildren(h('span', { class: 'chips' }, inhalt), h('span', { class: 'pfeil' }, '▾'));
  }

  /** Öffnet das Menü. */
  private oeffnen(): void {
    offenesMenue?.schliessen();
    offenesMenue = this;
    const t = this.i18n.t;
    const zeilen =
      this.geraete.length === 0
        ? [h('div', { class: 'gedimmt panel-leer' }, t.geraeteAuswahl.keineGeraete)]
        : this.geraete.map((g) => this.zeile(g));
    this.panel = h(
      'div',
      { class: 'geraete-panel', role: 'menu' },
      h('div', { class: 'panel-hinweis' }, this.modus === 'global' ? t.geraeteAuswahl.statusInfo : t.geraeteAuswahl.statusInfoProAbo),
      zeilen,
    );
    document.body.append(this.panel);
    this.panelPositionieren();
    this.knopf.setAttribute('aria-expanded', 'true');
    window.setTimeout(() => {
      document.addEventListener('mousedown', this.aussenKlick);
      document.addEventListener('keydown', this.tastatur);
    });
  }

  /** Richtet das Menü unter dem Knopf aus (auf schmalen Bildschirmen volle Breite). */
  private panelPositionieren(): void {
    if (!this.panel) return;
    const r = this.knopf.getBoundingClientRect();
    const breite = Math.min(440, window.innerWidth - 16);
    this.panel.style.width = `${breite}px`;
    const links = Math.max(8, Math.min(r.left, window.innerWidth - breite - 8));
    const hoehe = this.panel.getBoundingClientRect().height;
    let oben = r.bottom + 4;
    if (oben + hoehe > window.innerHeight - 8 && r.top - hoehe - 4 > 8) oben = r.top - hoehe - 4;
    this.panel.style.left = `${links}px`;
    this.panel.style.top = `${Math.max(8, oben)}px`;
  }

  /**
   * Baut eine Zeile: Häkchen · Name · Status.
   * @param g - Gerät.
   * @returns Zeile.
   */
  private zeile(g: Geraet): HTMLDivElement {
    const t = this.i18n.t;
    const gewaehlt = this.zuordnungen.some((z) => z.geraetId === g.id);
    const box = h('input', { type: 'checkbox', checked: gewaehlt });
    const optionen: [string, string][] = STATUS.map((s) => [s, t.geraeteStatus[s]]);
    if (this.modus === 'proAbo') optionen.unshift(['', `${t.geraeteAuswahl.statusGeraet} (${t.geraeteStatus[g.status]})`]);
    const aktuell = this.anzeigeStatus(g) ?? '';
    const status = h(
      'select',
      { class: `eingabe eingabe-klein geraet-${aktuell || g.status}`, disabled: this.modus === 'proAbo' && !gewaehlt },
      optionen.map(([w, text]) => h('option', { value: w, selected: w === aktuell }, text)),
    );
    status.value = aktuell;
    box.addEventListener('change', () => {
      this.geaendert = true;
      if (box.checked) this.zuordnungen.push({ geraetId: g.id, status: null });
      else this.zuordnungen = this.zuordnungen.filter((z) => z.geraetId !== g.id);
      if (this.modus === 'proAbo') status.disabled = !box.checked;
      this.knopfBeschriften();
    });
    status.addEventListener('change', () => {
      this.geaendert = true;
      const wert = (status.value || null) as GeraeteStatus | null;
      if (this.modus === 'global' && wert) {
        this.globaleStatus.set(g.id, wert);
      } else {
        const z = this.zuordnungen.find((x) => x.geraetId === g.id);
        if (z) z.status = wert;
      }
      status.className = `eingabe eingabe-klein geraet-${wert ?? g.status}`;
      this.knopfBeschriften();
    });
    return h(
      'div',
      { class: 'geraete-zeile' },
      h('label', { class: 'geraete-name' }, box, h('span', null, g.name), h('span', { class: 'gedimmt' }, t.geraeteArt[g.art])),
      status,
    );
  }

  /** Schließt das Menü und meldet Änderungen. */
  schliessen(): void {
    if (!this.panel) return;
    this.panel.remove();
    this.panel = null;
    if (offenesMenue === this) offenesMenue = null;
    this.knopf.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', this.aussenKlick);
    document.removeEventListener('keydown', this.tastatur);
    if (this.geaendert) {
      this.geaendert = false;
      this.beiSchliessen({ zuordnungen: this.wert, globaleStatus: this.statusAenderungen });
    }
  }
}
