import { app, type Place } from './places.ts';

type Kind = 'applications' | 'groups' | 'plugins';
export interface Container {
  kind: Kind;
  uuid: string;
  bundle: string | null;
  rank: number;
}

const aliases = new Map(
  Object.entries({
    'com.apple.mobilesafari': 'Safari',
    'com.apple.mobilemail': 'Mail',
    'com.apple.mail': 'Mail',
    'com.apple.mobilecal': 'Calendar',
    'com.apple.mobilenotes': 'Notes',
    'com.apple.mobiletimer': 'Clock',
    'com.apple.mobileaddressbook': 'Contacts',
    'com.apple.mobilesms': 'Messages',
    'com.apple.ibooks': 'Books',
    'com.apple.documentsapp': 'Files',
    'com.apple.mobilestore': 'iTunes Store',
    'com.apple.tv': 'Apple TV',
    'com.apple.music': 'Apple Music',
    'com.apple.appstore': 'App Store',
    'com.apple.findmy': 'Find My',
    'com.apple.posterboard': 'PosterBoard',
    'com.apple.translate': 'Translate',
    'com.apple.voicememos': 'Voice Memos',
    'org.whispersystems.signal': 'Signal',
    'io.olvid.messenger': 'Olvid',
    'is.workflow.my.app': 'Shortcuts',
    'com.zhiliaoapp.musically': 'TikTok',
    'com.google.photos': 'Google Photos',
    'com.google.photos.ios': 'Google Photos',
    'com.burbn.instagram': 'Instagram',
    'net.whatsapp.whatsapp': 'WhatsApp',
    'com.spotify.client': 'Spotify',
    'com.google.ios.youtube': 'YouTube',
    'com.google.ios.youtubemusic': 'YouTube Music',
    'com.google.chrome.ios': 'Chrome',
    'com.google.maps': 'Google Maps',
    'com.google.gmail': 'Gmail',
    'com.netflix.netflix': 'Netflix',
    'com.facebook.facebook': 'Facebook',
    'com.facebook.messenger': 'Messenger',
    'com.burbn.barcelona': 'Threads',
    'com.atebits.tweetie2': 'X',
    'com.reddit.reddit': 'Reddit',
    'com.tencent.xin': 'WeChat',
    'com.toyopagroup.picaboo': 'Snapchat',
    'com.hammerandchisel.discord': 'Discord',
    'ph.telegra.telegraph': 'Telegram',
  }),
);

export function displayName(bundle: string, names: ReadonlyMap<string, string>) {
  const lower = bundle.toLowerCase();
  const known = aliases.get(lower);
  if (known) return known;
  const match = lower
    .split('.')
    .reverse()
    .find((part) => names.has(part));
  return match ? (names.get(match) ?? bundle) : bundle;
}

function identify(container: Container, path: string) {
  if (container.rank === 3) return;
  const splash = /^Library\/SplashBoard\/Snapshots\/(?:sceneID:)?([\w.-]+)(?: |\/|$)/i.exec(path);
  const pref = /^Library\/Preferences\/([^/]+)\.plist$/.exec(path);
  const cache = /^Library\/Caches\/([^/]+)\//.exec(path);
  const rank = splash ? 3 : pref ? 2 : 1;
  let id = (splash ?? pref ?? cache)?.[1];
  if (!id || rank < container.rank) return;
  if (splash) id = id.replace(/-(default|[0-9A-F-]{36})$/i, '');
  if (container.kind === 'groups')
    id = id.replace(/^(?:[A-Z0-9]{10}\.)?groups?\./, '').replace(/\.group$/, '');
  if (
    !/^[\w-]+(?:\.[\w-]+){2,}$/.test(id) ||
    /^com\.apple\.(dyld|WebKit|CFNetwork|itunescloud|AppleAccount|AppleMediaServices|iTunesStore)(\.|$)/i.test(
      id,
    )
  )
    return;
  if (rank === container.rank && container.bundle && container.bundle.length <= id.length) return;
  container.bundle = id;
  container.rank = rank;
}

export class Applications {
  readonly names = new Map<string, string>();
  readonly containers = new Map<string, Container>();

  match(path: string) {
    const bundle =
      /^\/(?:private\/)?var\/containers\/Bundle\/Application\/[^/]+\/([^/]+)\.app(?:\/|$)/.exec(path);
    if (bundle) {
      const name = bundle[1];
      this.names.set(name.toLowerCase(), name);
      return {
        key: `bundle:${name}`,
        place: {
          id: `bundle:${name}`,
          title: name,
          owner: app(name, null),
          bar: 'apps',
          fate: 'keep',
          remedy: null,
        } satisfies Place,
      };
    }
    const match =
      /^\/(?:private\/)?var\/mobile\/Containers\/(Data\/Application|Shared\/AppGroup|Data\/PluginKitPlugin)\/([^/]+)\/(.*)$/i.exec(
        path,
      );
    if (!match) return null;
    const [, type, uuid, relative] = match;
    const kind =
      type.toLowerCase() === 'shared/appgroup'
        ? 'groups'
        : type.toLowerCase() === 'data/pluginkitplugin'
          ? 'plugins'
          : 'applications';
    let container = this.containers.get(uuid);
    if (!container) {
      container = { kind, uuid, bundle: null, rank: 0 };
      this.containers.set(uuid, container);
    }
    identify(container, relative);
    const cache = relative.startsWith('Library/Caches/') || relative.startsWith('tmp/');
    return { key: uuid + (cache ? ':cache' : ':data'), container, cache };
  }

  place(container: Container, cache: boolean): Place {
    const { uuid, bundle, kind } = container;
    const name = bundle
      ? displayName(bundle, this.names)
      : `Unnamed ${kind === 'groups' ? 'group' : kind === 'plugins' ? 'plug-in' : 'app'} ${uuid.slice(0, 8)}`;
    const clearable = cache && bundle !== null && kind === 'applications';
    return {
      id: `${kind}:${bundle ?? uuid}${cache ? ':cache' : ':data'}`,
      title: name + (cache ? ' cache' : ' data'),
      owner: app(name, bundle),
      bar: 'apps',
      fate: clearable ? 'pour' : 'keep',
      remedy: clearable ? 'reinstall-app' : null,
    };
  }

  unnamed() {
    const counts = { applications: 0, groups: 0, plugins: 0 };
    for (const { kind, bundle } of this.containers.values()) if (!bundle) counts[kind]++;
    return counts;
  }
}
