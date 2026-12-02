/**
 * @file Gemeinsame Anzeige-Hilfen für mehrere Ansichten.
 */
import type { I18nService } from '../i18n/I18nService';
import type { Abo } from '../models/typen';
import { ZahlungsRechner } from '../services/ZahlungsRechner';
import { h } from './dom';
import { abzeichen } from './komponenten/Bedienelemente';

/**
 * Restlaufzeit als Text.
 * @param i18n - Sprachdienst.
 * @param rest - Resttage.
 * @returns z. B. „noch 59 Tage“.
 */
export function restText(i18n: I18nService, rest: number): string {
  const k = i18n.t.kuendigung;
  if (rest < 0) return k.abgelaufen;
  if (rest === 0) return k.endetHeute;
  return i18n.f(k.restlaufzeit, { n: rest });
}

/**
 * Kündigungs-Status eines Abos als Element (mit Restlaufzeit).
 * @param i18n - Sprachdienst.
 * @param abo - Abo.
 * @param heute - Heute.
 * @returns Element.
 */
export function kuendigungsAnzeige(i18n: I18nService, abo: Abo, heute: string): HTMLElement {
  const k = i18n.t.kuendigung;
  const art = abo.kuendigung.art;
  if (art === 'laeuft') return abzeichen(k.laeuft, 'kuendigung-laeuft');
  if (art === 'beendet') return abzeichen(k.beendet, 'kuendigung-beendet');
  const rest = ZahlungsRechner.restTage(abo, heute);
  return h(
    'span',
    { class: 'kuendigung-info' },
    abzeichen(abo.kuendigung.laeuftBis ? i18n.f(k.gekuendigtBis, { datum: i18n.datum(abo.kuendigung.laeuftBis) }) : k.gekuendigt, 'kuendigung-gekuendigt'),
    rest !== null ? abzeichen(restText(i18n, rest), rest <= 30 ? 'rest-bald' : 'rest') : null,
  );
}
