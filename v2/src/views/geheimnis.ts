/**
 * @file Prüfung und Eingabefelder für Passwort/PIN (Anmeldung und Einstellungen).
 */
import type { Texte } from '../i18n/de';
import type { SchutzModus } from '../models/typen';
import { eingabe } from './komponenten/Bedienelemente';

/** Mindestlängen. */
export const MIN_PASSWORT = 8;
export const MIN_PIN = 4;

/**
 * Prüft ein neues Passwort bzw. eine neue PIN.
 * @param t - Texte.
 * @param modus - Passwort oder PIN.
 * @param wert - Eingabe.
 * @param wiederholung - Wiederholung.
 * @returns Fehlermeldung oder null, wenn alles passt.
 */
export function geheimnisPruefen(t: Texte, modus: SchutzModus, wert: string, wiederholung: string): string | null {
  if (modus === 'pin') {
    if (!/^\d*$/.test(wert)) return t.login.nurZiffern;
    if (wert.length < MIN_PIN) return t.login.zuKurzPin;
  } else if (wert.length < MIN_PASSWORT) {
    return t.login.zuKurzPasswort;
  }
  if (wert !== wiederholung) return t.login.stimmtNicht;
  return null;
}

/**
 * Eingabefeld für Passwort oder PIN (PIN mit Ziffern-Tastatur auf dem Handy).
 * @param modus - Passwort oder PIN.
 * @param autocomplete - autocomplete-Attribut.
 * @returns Eingabefeld.
 */
export function geheimnisFeld(modus: SchutzModus, autocomplete: 'current-password' | 'new-password'): HTMLInputElement {
  const el = eingabe('', { type: 'password', autocomplete });
  geheimnisFeldModus(el, modus);
  return el;
}

/**
 * Stellt ein Feld auf Passwort oder PIN um.
 * @param el - Eingabefeld.
 * @param modus - Neuer Modus.
 */
export function geheimnisFeldModus(el: HTMLInputElement, modus: SchutzModus): void {
  if (modus === 'pin') {
    el.inputMode = 'numeric';
    el.pattern = '[0-9]*';
  } else {
    el.inputMode = 'text';
    el.removeAttribute('pattern');
  }
}
