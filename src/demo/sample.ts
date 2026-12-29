import { buildPlist } from 'rork-plist';
import { tar } from './tar.ts';

const capacity = 128_000_000_000;
const day = 86400;
const recent = Date.UTC(2026, 11, 27) / 1000;
const data = '/private/var/mobile/Containers/Data/Application/';
const library = '/private/var/mobile/Library/';
const assets = '/private/var/MobileAsset/AssetsV2/com_apple_MobileAsset_';
const discarded = `${library}Caches/com.apple.cache_delete/com.apple.CacheDeleteAppContainerCaches.discardedCaches/`;

function uuid(id: number) {
  return `B007CAFE-0000-4000-A000-${id.toString(16).padStart(12, '0')}`;
}

export type Sample = 'older' | 'newer';

export function sampleSnapshot(which: Sample): Blob {
  const older = which === 'older';
  const takenAt = recent - (older ? 4 * day : 0);
  let seed = 271;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rows: string[] = [];
  const parts: Blob[] = [];
  function flush() {
    parts.push(new Blob([rows.join('')]));
    rows.length = 0;
  }
  let used = 0;
  let systemData = 0;
  function row(path: string, bytes: number, time: number, purgeable: boolean) {
    const mode = path.endsWith('/') ? 16877 : 33188;
    rows.push(
      `${bytes}\t${bytes}\t-\t${purgeable ? 517 : 0}\t${time}\t${mode}\t501\t501\t-\t-\t-\t-\t${path}\n`,
    );
    if (rows.length === 4096) flush();
    used += bytes;
  }
  function files(
    folder: string,
    mb: number,
    days: number,
    count: number,
    purgeable: boolean,
    system: boolean,
  ) {
    let left = mb * 1_000_000;
    if (system) systemData += left;
    for (let i = 0; i < count; i++) {
      const size = i === count - 1 ? left : Math.floor((left / (count - i)) * (0.5 + random()));
      const time =
        (folder.startsWith(discarded) ? Date.UTC(2026, 2, 1) / 1000 : takenAt) -
        Math.floor(random() * days * day);
      let prefix = folder;
      if (folder.startsWith(discarded)) prefix = folder.replace('{copy}', uuid(i % 11));
      if (folder.endsWith('{bundle}'))
        prefix = folder.replace('{bundle}', `${uuid((i % 97) + 4)}/App ${(i % 97) + 1}.app`);
      row(`${prefix}/${i}`, size, time, purgeable);
      left -= size;
    }
  }

  // The example has 611,204 entries, including 54,429 directory entries.
  for (let i = 0; i < 54426; i++) row(`/System/Library/Frameworks/Module${i}/`, 0, takenAt, false);
  files('/System/Library/Frameworks', 18400, 4, 318220, false, false);
  files('/private/var/mobile/Media/DCIM/100APPLE', older ? 16500 : 17900, 2800, 14380, false, false);
  files(`${library}SMS/Attachments`, older ? 9400 : 9600, 2300, 21940, false, false);
  files(`${discarded}{copy}/Google Photos`, 900, 90, 4980, false, true);
  if (!older) {
    const total = 12_800_000_000;
    const payload = 18_000_000;
    const extraFiles = 18891 - 683;
    let remaining = total - payload * 683;
    for (let i = 0; i < 18891; i++) {
      const copy = i % 683;
      const folder = `/private/var/db/accessoryupdater/uarpd/assets/${uuid(copy)}`;
      const time = recent - (copy < 158 ? 3 : copy < 349 ? 2 : 1) * day + copy * 90;
      if (i < 683) {
        row(`${folder}/A3064-9B47.uarp`, payload, time, false);
      } else {
        const bytes = Math.floor(remaining / (extraFiles - (i - 683)));
        row(`${folder}/asset-${Math.floor(i / 683)}`, bytes, time, false);
        remaining -= bytes;
      }
    }
    systemData += total;
  }
  files('/private/var/mobile/Media/AppleMusic/Streaming', older ? 5600 : 8800, 90, 9120, false, true);
  files(`${library}PosterBoard/Wallpapers`, older ? 4100 : 6100, 120, 2960, false, true);
  files(`${library}Spotlight/CoreSpotlight`, 5800, 77, 1410, false, true);
  files(`${assets}UAF_FM_GenerativeModels`, 6600, 60, 820, false, false);
  if (older) files(`${assets}SoftwareUpdate`, 4700, 5, 12, false, true);

  function application(
    id: number,
    bundle: string,
    folder: string,
    mb: number,
    days: number,
    count: number,
  ) {
    const path = data + uuid(id);
    files(path + folder, mb, days, count, false, false);
    row(`${path}/Library/SplashBoard/Snapshots/${bundle} - {DEFAULT GROUP}/`, 0, takenAt, false);
  }
  application(1, 'com.burbn.instagram', '/Library/Caches', older ? 5800 : 5200, 540, 33800);
  application(2, 'com.zhiliaoapp.musically', '/Library/Caches', older ? 3900 : 4400, 250, 18700);
  application(3, 'net.whatsapp.WhatsApp', '/Documents', 4900, 2150, 26100);
  files('/private/var/containers/Bundle/Application/{bundle}', 9300, 920, 61200, false, false);
  files(`${library}Safari/WebsiteData`, 1900, 200, 8300, false, true);
  files(`${assets}VoiceServices_VoiceResources`, 3200, 290, 4100, true, true);
  files(`${library}Logs`, older ? 2900 : 2400, 50, 5200, true, true);
  files(`${library}Caches/GeoServices`, 2600, 65, 3900, true, true);
  files(
    '/private/var/containers/Shared/SystemGroup/systemgroup.com.apple.lsd.iconscache',
    2900,
    70,
    2750,
    false,
    true,
  );
  files('/private/var/db/SystemConfiguration', 2000, 350, 4, false, true);

  flush();
  const free = capacity - used;
  const listing = [
    'Version:\t27',
    'Hashed:\tNO',
    `Total:\t${capacity}`,
    `Used:\t${used}`,
    `Free:\t${free}`,
    '--------',
    'Size-On-Disk\tFile-Size\tCompression\tFS-Purgeable-Flags\tmtime\tMode\tUID\tGID\tExtra1\tExtra2\tExtra3\tExtra4\tPath',
    '--------',
    '<BEGIN>',
    '',
  ].join('\n');
  const encoder = new TextEncoder();
  return tar({
    'device.fslisting': new Blob([listing, ...parts, '<END>\n']),
    'metadata.plist': encoder.encode(
      buildPlist({
        MarketingName: 'iPhone 15 Pro',
        OSVersion: 'iOS 27.2.1',
        TimestampBegin: new Date(takenAt * 1000),
        Volumes: {
          '/': { CapacityBytes: capacity, FreeBytes: free, FSListingFilename: 'device.fslisting' },
        },
      }),
    ),
    'SpaceAttributionSnapshot.plist': encoder.encode(
      buildPlist({
        'App Sizer': {
          'Apps Data': [
            { Bundles: ['com.apple.fakeapp.System'], fixedSize: 25_000_000_000, dataSize: 0 },
            { Bundles: ['com.apple.fakeapp.SystemData'], fixedSize: 0, dataSize: systemData },
          ],
        },
      }),
    ),
  });
}
