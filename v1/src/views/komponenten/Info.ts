/**
 * @file ⓘ-Symbol mit Erklärung beim Drüberfahren (bzw. Antippen auf dem Handy).
 * Der Text beginnt immer mit dem Namen des Elements: „Name: Erklärung“.
 */
import { h } from '../dom';

/**
 * Gemeinsames Tooltip-Fenster (eins für die ganze App), wird am Rand des
 * Bildschirms ausgerichtet, damit es nie abgeschnitten wird.
 */
class Tooltip {
  private static el: HTMLDivElement | null = null;

  /** @returns Das Tooltip-Element (wird beim ersten Aufruf angelegt). */
  private static element(): HTMLDivElement {
    if (!Tooltip.el) {
      Tooltip.el = h('div', { class: 'tooltip', role: 'tooltip' });
      document.body.append(Tooltip.el);
    }
    return Tooltip.el;
  }

  /**
   * Zeigt den Tooltip neben einem Anker.
   * @param anker - Element, an dem der Tooltip erscheint.
   * @param name - Fett gedruckter Name.
   * @param text - Erklärung.
   */
  static zeigen(anker: HTMLElement, name: string, text: string): void {
    const el = Tooltip.element();
    el.replaceChildren(h('strong', null, `${name}: `), text);
    el.classList.add('sichtbar');
    const r = anker.getBoundingClientRect();
    const breite = Math.min(360, window.innerWidth - 16);
    el.style.maxWidth = `${breite}px`;
    const eigene = el.getBoundingClientRect();
    let links = r.left + r.width / 2 - eigene.width / 2;
    links = Math.max(8, Math.min(links, window.innerWidth - eigene.width - 8));
    let oben = r.bottom + 8;
    if (oben + eigene.height > window.innerHeight - 8) oben = Math.max(8, r.top - eigene.height - 8);
    el.style.left = `${links}px`;
    el.style.top = `${oben}px`;
  }

  /** Versteckt den Tooltip. */
  static verstecken(): void {
    Tooltip.el?.classList.remove('sichtbar');
  }
}

window.addEventListener('scroll', () => Tooltip.verstecken(), true);

/**
 * Erzeugt ein ⓘ-Symbol.
 * @param name - Name des Elements (steht vorne im Text).
 * @param text - Erklärung.
 * @returns Element.
 */
export function info(name: string, text: string): HTMLSpanElement {
  const el = h('span', {
    class: 'info',
    tabindex: '0',
    role: 'button',
    'aria-label': `${name}: ${text}`,
  }, 'ⓘ');
  el.addEventListener('mouseenter', () => Tooltip.zeigen(el, name, text));
  el.addEventListener('mouseleave', () => Tooltip.verstecken());
  el.addEventListener('focus', () => Tooltip.zeigen(el, name, text));
  el.addEventListener('blur', () => Tooltip.verstecken());
  el.addEventListener('click', (e) => {
    // Antippen auf dem Handy: anzeigen, nicht das umgebende Element auslösen.
    e.preventDefault();
    e.stopPropagation();
    el.focus();
    Tooltip.zeigen(el, name, text);
  });
  return el;
}
