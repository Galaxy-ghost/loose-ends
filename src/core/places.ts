import type { Bar, Deposit, Fate, Owner } from './phone.ts';

export type Place = Pick<Deposit, 'id' | 'title' | 'bar' | 'fate' | 'remedy' | 'owner'>;

const ios: Owner = { kind: 'ios' };
const you: Owner = { kind: 'you' };
export function app(name: string, bundleId: string | null): Owner {
  return { kind: 'app', name, bundleId };
}

const music = app('Apple Music', 'com.apple.Music');
const safari = app('Safari', 'com.apple.mobilesafari');
const mail = app('Mail', 'com.apple.mobilemail');
const podcasts = app('Podcasts', 'com.apple.podcasts');
const books = app('Books', 'com.apple.iBooks');

type Rule = [RegExp, string, string, Bar, Exclude<Fate, 'melt'>, Deposit['remedy'], Owner];

// Match the variable part of the path after /private/var. The first match wins.
const rules: Rule[] = [
  [
    /^\/db\/accessoryupdater\/uarpd\/assets\/([^/]+)\//,
    'airpods-firmware',
    'AirPods firmware copies',
    'system-data',
    'pour',
    'airpods-forget',
    ios,
  ],
  [
    /\/Shared\/SystemGroup\/systemgroup\.com\.apple\.lsd\.iconscache(\/|$)/,
    'iconcache',
    'App icon cache',
    'system-data',
    'stuck',
    'update-ios',
    ios,
  ],
  [
    /\/(CoreSpotlight|Spotlight|com\.apple\.corespotlight[^/]*)(\/|$)/i,
    'spotlight',
    'Search index',
    'system-data',
    'keep',
    null,
    ios,
  ],
  [
    /\/MobileAsset\/AssetsV2\/com_apple_MobileAsset_[^/]*(Voice|Vocalizer|SpeechSynth)/i,
    'voices',
    'Downloaded voices',
    'system-data',
    'pour',
    'voices',
    ios,
  ],
  [
    /\/MobileAsset\/AssetsV2\/com_apple_MobileAsset_[^/]*Dictionar/i,
    'dictionaries',
    'Dictionaries',
    'system-data',
    'keep',
    null,
    ios,
  ],
  [
    /\/MobileAsset\/AssetsV2\/com_apple_MobileAsset_[^/]*Translat/i,
    'translation',
    'Translation languages',
    'system-data',
    'keep',
    null,
    ios,
  ],
  [
    /\/MobileAsset\/AssetsV2\/com_apple_MobileAsset_[^/]*(UAF_FM|Generative|Intelligence|FoundationModel)/i,
    'intelligence',
    'Apple Intelligence models',
    'ios',
    'pour',
    'apple-intelligence',
    ios,
  ],
  [
    /\/MobileAsset\/AssetsV2\/com_apple_MobileAsset_[^/]*(SoftwareUpdate|MobileSoftwareUpdate|iOSUpdate)|\/MobileSoftwareUpdate\/.*\.(ipsw|zip)$/i,
    'ios-update',
    'Downloaded iOS update',
    'system-data',
    'pour',
    'ios-update-file',
    ios,
  ],
  [/\/db\/uuidtext\//, 'uuidtext', 'Log message dictionaries', 'system-data', 'keep', null, ios],
  [
    /\/(diagnostics|DiagnosticReports|CrashReporter)\//i,
    'diagnostics',
    'Diagnostics',
    'system-data',
    'keep',
    null,
    ios,
  ],
  [/\/(log|logs|Powerlog)\//i, 'logs', 'System logs', 'system-data', 'keep', null, ios],
  [
    /\/(com\.apple\.coresymbolicationd|SymbolCache|Symbols)\//i,
    'symbols',
    'Debug symbol cache',
    'system-data',
    'keep',
    null,
    ios,
  ],
  [/\/Biome\//i, 'biome', 'On-device activity history', 'system-data', 'keep', null, ios],
  [/\/DuetExpertCenter\//i, 'duet', 'Siri suggestions', 'system-data', 'keep', null, ios],
  [
    /\/(GeoServices|Maps)\/(Offline|OfflineMaps|Downloads)\//i,
    'offline-maps',
    'Offline maps',
    'apps',
    'pour',
    'offline-maps',
    app('Maps', 'com.apple.Maps'),
  ],
  [/\/(GeoServices|com\.apple\.geod)\//, 'maps-caches', 'Maps cache', 'system-data', 'keep', null, ios],
  [/^\/vm\/swapfile/, 'swap', 'Virtual memory', 'system-data', 'keep', null, ios],
  [/^\/\.overprovisioning_file$/, 'reserve', 'Reserved storage', 'system-data', 'keep', null, ios],
  [
    /\/((com\.apple\.)?PosterBoard|PRBPosterExtensionDataStore)\//i,
    'wallpapers',
    'Generated wallpapers',
    'system-data',
    'pour',
    'wallpaper-shuffle',
    ios,
  ],
  [
    /\/Library\/(Caches\/)?(com\.apple\.mobilesafari|Safari)\/(Caches|WebsiteData|WebKit|LocalStorage|Databases)\/|\/Library\/Caches\/com\.apple\.mobilesafari\//i,
    'safari',
    'Safari website data',
    'system-data',
    'pour',
    'clear-safari',
    safari,
  ],
  [/\/Library\/Safari\//, 'safari-data', 'Safari documents and settings', 'apps', 'keep', null, safari],
  [
    /\/Library\/SMS\/Attachments\//,
    'messages',
    'Message attachments',
    'media',
    'pour',
    'keep-messages',
    you,
  ],
  [/\/Library\/SMS\//, 'sms', 'Messages', 'media', 'keep', null, you],
  [/\/Media\/DCIM\//, 'photos', 'Your photos and videos', 'media', 'keep', null, you],
  [
    /\/Media\/PhotoData\/(RecentlyDeleted|Trash)\//i,
    'deleted-photos',
    'Recently deleted photos',
    'media',
    'pour',
    'recently-deleted-photos',
    you,
  ],
  [/\/Media\/PhotoData\//, 'photo-data', 'Photo library data', 'media', 'keep', null, you],
  [/\/Library\/Mail\//, 'mail', 'Mail and attachments', 'apps', 'keep', 'mail-reinstall', mail],
  [
    /\/(Podcasts|com\.apple\.podcasts)\/(Downloads|Media|Episodes)\//i,
    'podcasts',
    'Podcast downloads',
    'media',
    'pour',
    'podcasts',
    podcasts,
  ],
  [
    /\/(Podcasts|com\.apple\.podcasts)\//i,
    'podcast-data',
    'Podcasts data',
    'apps',
    'keep',
    null,
    podcasts,
  ],
  [/\/(Books|iBooks|com\.apple\.iBooks)\//, 'books', 'Books', 'media', 'keep', null, books],
  [
    /\/(Media\/(iTunes_Control|Purchases)\/Music|Media\/AppleMusic\/Music|Music\/Downloads)\//i,
    'music',
    'Music downloads',
    'media',
    'pour',
    'music-downloads',
    music,
  ],
  [
    /\/(Media\/(AppleMusic|iTunes_Control)\/(Cache|Streaming|CloudAssets)|Library\/Caches\/(com\.apple\.Music|com\.apple\.itunesstored|com\.apple\.MediaServices))\//i,
    'music-fragments',
    'Music streaming cache',
    'system-data',
    'stuck',
    null,
    music,
  ],
  [
    /^\/db\/(configurationprofiles|SystemConfiguration)\//i,
    'databases',
    'System databases and settings',
    'system-data',
    'keep',
    null,
    ios,
  ],
];

export const system: Place = {
  id: 'ios',
  title: 'iOS itself',
  bar: 'ios',
  fate: 'keep',
  remedy: null,
  owner: ios,
};
const places = rules.map(([pattern, id, title, bar, fate, remedy, owner]) => ({
  pattern,
  place: { id, title, bar, fate, remedy, owner },
}));

export function knownPlace(path: string): Place | undefined {
  if (/^\/(System|Applications|usr|bin|sbin|private\/(preboot|xarts)|Library)(\/|$)/.test(path))
    return system;
  const relative = path.replace(/^\/(private\/)?var\//, '/');
  for (const { pattern, place } of places) {
    if (pattern.test(relative)) return place;
  }
}

export function folderPlace(path: string): Place {
  const relative = path.replace(/^\/(private\/)?var\//, '/');
  // Keep the first unrecognised folder, not each UUID and filename below it.
  const parent = relative.slice(0, relative.lastIndexOf('/'));
  const prefix =
    /^\/(?:mobile\/|root\/)?(?:Library\/(?:Caches\/)?|Media\/|db\/|MobileAsset\/AssetsV2\/|containers\/(?:Shared|Data)\/)?/i.exec(
      relative,
    )?.[0] ?? '/';
  const folder =
    parent.length > prefix.length
      ? prefix + parent.slice(prefix.length).split('/', 1)[0]
      : parent || relative;
  return {
    id: `folder:${folder}`,
    title:
      parent && parent !== '/'
        ? (folder.split('/').pop() || folder).replace(/^com_apple_MobileAsset_/, 'iOS download ')
        : relative.slice(1),
    bar: 'system-data',
    fate: 'keep',
    remedy: null,
    owner: ios,
  };
}
