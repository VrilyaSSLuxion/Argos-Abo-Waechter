/**
 * @file Winzige Hilfsfunktion zum Bauen von DOM-Elementen ohne Framework.
 *
 * Beispiel: h('button', { class: 'knopf', onclick: () => … }, 'Speichern')
 */

/** Erlaubte Kind-Elemente. */
export type Kind = Node | string | number | null | undefined | false;

/** Attribute: normale Attribute, Ereignisse (`on…`) und einige Eigenschaften. */
export type Attribute = Record<string, unknown>;

/** Eigenschaften, die direkt am Element gesetzt werden (statt als Attribut). */
const EIGENSCHAFTEN = new Set(['value', 'checked', 'disabled', 'selected', 'indeterminate']);

/**
 * Erzeugt ein HTML-Element.
 * @param tag - Tag-Name.
 * @param attr - Attribute, Ereignisse (`onclick` …) und Eigenschaften.
 * @param kinder - Kind-Elemente oder Texte (verschachtelte Arrays erlaubt).
 * @returns Das fertige Element.
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attr: Attribute | null = null,
  ...kinder: (Kind | Kind[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attr) {
    for (const [name, wert] of Object.entries(attr)) {
      if (wert === undefined || wert === null || wert === false) {
        if (EIGENSCHAFTEN.has(name)) (el as unknown as Record<string, unknown>)[name] = wert ?? false;
        continue;
      }
      if (name.startsWith('on') && typeof wert === 'function') {
        el.addEventListener(name.slice(2).toLowerCase(), wert as EventListener);
      } else if (EIGENSCHAFTEN.has(name)) {
        (el as unknown as Record<string, unknown>)[name] = wert;
      } else if (name === 'class') {
        el.className = String(wert);
      } else {
        el.setAttribute(name, wert === true ? '' : String(wert));
      }
    }
  }
  anhaengen(el, kinder);
  return el;
}

/**
 * Hängt Kinder an ein Element an.
 * @param el - Ziel.
 * @param kinder - Kinder (verschachtelt erlaubt).
 */
export function anhaengen(el: Element, kinder: (Kind | Kind[])[]): void {
  for (const k of kinder.flat()) {
    if (k === null || k === undefined || k === false) continue;
    el.append(typeof k === 'number' ? String(k) : k);
  }
}

/**
 * Entfernt alle Kinder eines Elements.
 * @param el - Element.
 */
export function leeren(el: Element): void {
  el.replaceChildren();
}
