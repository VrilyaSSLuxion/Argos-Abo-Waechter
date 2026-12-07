/**
 * @file Kleiner, typisierter Ereignis-Verteiler (Beobachter-Muster).
 * Dienste erben davon, Ansichten melden sich als Zuhörer an.
 */

/** Zuhörer-Funktion für ein Ereignis mit Nutzlast `T`. */
export type Zuhoerer<T> = (nutzlast: T) => void;

/**
 * Basisklasse für alles, was Ereignisse aussendet.
 * @typeParam E - Abbildung Ereignisname → Nutzlast-Typ.
 */
export class EventBus<E extends object> {
  private readonly zuhoerer = new Map<keyof E, Set<Zuhoerer<never>>>();

  /**
   * Meldet einen Zuhörer an.
   * @param ereignis - Name des Ereignisses.
   * @param fn - Aufzurufende Funktion.
   * @returns Funktion zum Abmelden.
   */
  an<K extends keyof E>(ereignis: K, fn: Zuhoerer<E[K]>): () => void {
    let menge = this.zuhoerer.get(ereignis);
    if (!menge) {
      menge = new Set();
      this.zuhoerer.set(ereignis, menge);
    }
    menge.add(fn as Zuhoerer<never>);
    return () => menge?.delete(fn as Zuhoerer<never>);
  }

  /**
   * Sendet ein Ereignis an alle Zuhörer.
   * @param ereignis - Name des Ereignisses.
   * @param nutzlast - Mitgegebene Daten.
   */
  protected senden<K extends keyof E>(ereignis: K, nutzlast: E[K]): void {
    this.zuhoerer.get(ereignis)?.forEach((fn) => (fn as Zuhoerer<E[K]>)(nutzlast));
  }
}
