import { MAX_GROUPS } from './input.ts';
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

function shortName(name: string) {
  return name.length <= 60 ? name : Array.from(name).slice(0, 60).join('');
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
  private names = new Map<string, { name: string; uuid: string } | null>();
  private containers = new Map<string, Container>();

  displayName(bundle: string) {
    const lower = bundle.toLowerCase();
    const known = aliases.get(lower);
    if (known) return known;
    for (const part of lower.split('.').reverse()) {
      const match = this.names.get(part);
      if (match) return match.name;
    }
    return shortName(bundle);
  }

  match(path: string) {
    const bundle =
      /^\/(?:private\/)?var\/containers\/Bundle\/Application\/([^/]+)\/([^/]+)\.app(?:\/|$)/.exec(path);
    if (bundle) {
      const [, uuid, folder] = bundle;
      const id = `bundle:${uuid}`;
      const lower = folder.toLowerCase();
      const previous = this.names.get(lower);
      if (previous && previous.uuid !== uuid) this.names.set(lower, null);
      else if (
        previous === undefined &&
        this.names.size < MAX_GROUPS &&
        lower !== 'app' &&
        lower !== 'runner'
      )
        this.names.set(lower, { name: shortName(folder), uuid });
      return {
        key: id,
        resolve: (): Place => {
          // A later bundle can make a once unique folder name ambiguous.
          const name =
            aliases.get(lower) ?? this.names.get(lower)?.name ?? `Unnamed app ${uuid.slice(0, 8)}`;
          return { id, title: name, owner: app(name, null), bar: 'apps', fate: 'keep', remedy: null };
        },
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
      if (this.containers.size < MAX_GROUPS) this.containers.set(uuid, container);
    }
    identify(container, relative);
    const cache = /^(Library\/Caches|tmp)(\/|$)/.test(relative);
    return { key: uuid + (cache ? ':cache' : ':data'), container, cache };
  }

  place(container: Container, cache: boolean): Place {
    const { uuid, bundle, kind } = container;
    const name = bundle
      ? this.displayName(bundle)
      : `Unnamed ${kind === 'groups' ? 'group' : kind === 'plugins' ? 'plug-in' : 'app'} ${uuid.slice(0, 8)}`;
    const appleCache = cache && bundle?.toLowerCase().startsWith('com.apple.');
    const clearable = cache && !appleCache && bundle !== null && kind === 'applications';
    return {
      id: `${kind}:${bundle ?? uuid}${cache ? ':cache' : ':data'}`,
      title: name + (cache ? ' cache' : ' data'),
      owner: app(name, bundle),
      bar: 'apps',
      fate: appleCache ? 'melt' : clearable ? 'pour' : 'keep',
      remedy: clearable ? 'reinstall-app' : null,
    };
  }
}
