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

export type Remedy =
  | 'update-ios'
  | 'restart'
  | 'erase-restore'
  | 'keep-messages'
  | 'clear-safari'
  | 'reinstall-app'
  | 'apple-intelligence'
  | 'wallpaper-shuffle'
  | 'music-downloads'
  | 'ios-update-file'
  | 'voices'
  | 'offline-maps'
  | 'podcasts'
  | 'recently-deleted-photos'
  | 'mail-reinstall'
  | 'airpods-forget';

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
  /** Upper bound on space recovered by deletion. Clones can share physical blocks. */
  readonly bytes: number;
  readonly files: number;
  /** Earliest write among nonempty files, in Unix seconds. */
  readonly firstWrite: number;
  readonly months: readonly MonthLayer[];
  /** Largest files first, at most eight. */
  readonly largest: readonly FileSample[];
  /** Sibling copy folders inferred from listing metadata. The file contents are unavailable. */
  readonly copies: number | null;
  /** Key into the remedy table, or null when there is nothing to do. */
  readonly remedy: Remedy | null;
}

export interface Phone {
  readonly model: string | null;
  readonly system: string | null;
  /** Unix seconds. Zero when the export has no capture time. */
  readonly takenAt: number;
  readonly capacity: number;
  /** The snapshot's own free-space reading, independent of listed file sizes. */
  readonly free: number;
  /** Largest first. */
  readonly deposits: readonly Deposit[];
  /** Reported used space beyond what the listings account for. */
  readonly unexplained: number;
  /** Listed bytes above reported use, from files that share blocks. */
  readonly listedExcess: number;
  /** Listing entries, including directory rows. */
  readonly fileCount: number;
  readonly volumes: readonly Volume[];
  readonly unnamedContainers: {
    readonly applications: number;
    readonly groups: number;
    readonly plugins: number;
  };
  /** Separate iOS estimates. Do not add them to listed bytes or across urgency levels. */
  readonly purgeEstimates: readonly PurgeEstimate[];
  readonly appSizes: readonly AppSize[];
}

export interface Volume {
  readonly name: string;
  readonly mount: string | null;
  readonly rows: number;
  /** Sum of the listed sizes. */
  readonly bytes: number;
  /** What the volume says it occupies. Lower than `bytes` when files share blocks. */
  readonly used: number | null;
}

export interface PurgeEstimate {
  readonly mount: string;
  readonly urgency: string;
  readonly services: Readonly<Record<string, number>>;
}

export interface AppSize {
  readonly bundles: readonly string[];
  readonly fixedSize: number | null;
  readonly dataSize: number | null;
  readonly bar: 'ios' | 'system-data' | 'apps';
}
