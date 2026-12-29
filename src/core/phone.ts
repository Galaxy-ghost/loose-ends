/** What can happen to a deposit. The simulation's physics and the copy both follow this. */
export type Fate =
  /** Yours, or the phone needs it. */
  | 'keep'
  /** The owner of the phone can clear it today, with the steps in its remedy. */
  | 'pour'
  /** iOS lists it as space it releases by itself when the phone runs low. */
  | 'melt'
  /** Nothing in Settings removes it. An iOS update or an erase and restore may. */
  | 'stuck';

/** The bar in Settings > General > iPhone Storage that Apple counts these bytes under. */
export type Bar = 'ios' | 'system-data' | 'apps' | 'media';

export type Owner =
  | { readonly kind: 'ios' }
  | { readonly kind: 'app'; readonly name: string; readonly bundleId: string | null }
  | { readonly kind: 'you' };

export interface FileSample {
  readonly path: string;
  readonly bytes: number;
  /** Unix seconds. */
  readonly writtenAt: number;
}

/** Bytes written in one calendar month, UTC. `month` is year * 12 + monthIndex. */
export interface MonthLayer {
  readonly month: number;
  readonly bytes: number;
}

/** One thing a person can recognise: "Google Photos caches iOS threw away but could not delete". */
export interface Deposit {
  /** Stable across snapshots of the same phone, so two snapshots can be compared. */
  readonly id: string;
  readonly title: string;
  readonly owner: Owner;
  readonly bar: Bar;
  readonly fate: Fate;
  readonly bytes: number;
  readonly files: number;
  readonly months: readonly MonthLayer[];
  /** Largest files first, at most eight. */
  readonly largest: readonly FileSample[];
  /** Key into the remedy table, or null when there is nothing to do. */
  readonly remedy: string | null;
}

export interface Phone {
  readonly model: string | null;
  readonly system: string | null;
  /** Unix seconds. */
  readonly takenAt: number;
  readonly capacity: number;
  readonly free: number;
  /** Largest first. */
  readonly deposits: readonly Deposit[];
  /** Used space that no listed file explains. Never hidden from the reader. */
  readonly unexplained: number;
  readonly fileCount: number;
}
