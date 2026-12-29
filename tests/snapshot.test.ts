import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BlobReader, BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js/index-native.js';
import { buildBinaryPlist } from 'rork-plist';
import { pieces } from '../src/cloth/pieces.ts';
import { remedies } from '../src/copy/remedies.ts';
import { day, facts, headline, size } from '../src/copy/words.ts';
import { compare } from '../src/core/compare.ts';
import { finding } from '../src/core/finding.ts';
import { readSnapshot } from '../src/core/read.ts';
import { summarize } from '../src/core/summary.ts';
import { sampleSnapshot } from '../src/demo/sample.ts';
import { tar } from '../src/demo/tar.ts';

const read = (blob: Blob) => readSnapshot(blob, () => {});
const listing = (rows: string[]) =>
  [
    'Version: 27',
    'Hashed: NO',
    'Total: 8000000000',
    'Free: 5000000000',
    'Used: 100',
    '-----',
    'Mode\tUID\tGID\tA\tmtime\tB\tFile-Size\tC\tCompression\tSize-On-Disk\tD\tFS-Purgeable-Flags\tPath',
    '-----',
    '<BEGIN>',
    ...rows,
    '<END>',
  ].join('\r\n');
const row = (size: number, flags: number, path: string) =>
  [33188, 501, 501, 0, 1798320000, 0, 999, 0, '-', size, 0, flags, path].join('\t');
const gzip = (file: Blob) =>
  new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();
const encode = (text: string) => new TextEncoder().encode(text);

test('A single listing keeps unknown folders, excess bytes and separate purgeable bytes', async () => {
  const blob = new Blob([
    listing([
      row(3500000000, 0, '/private/var/mobile/Library/未知/file'),
      row(1024, 0, '/private/var/mobile/Library/Logs/saved'),
      row(2048, 517, '/private/var/mobile/Library/Logs/reclaimable'),
    ]),
  ]);
  const phone = await read(blob);
  assert.equal(phone.free, 5000000000);
  assert.equal(phone.unexplained, 0);
  assert.equal(phone.listedExcess, 500003072);
  assert.equal(phone.takenAt, 0);
  assert.deepEqual(
    phone.deposits.map((d) => [d.title, d.bytes, d.fate]),
    [
      ['未知', 3500000000, 'keep'],
      ['System logs (purgeable)', 2048, 'melt'],
      ['System logs', 1024, 'keep'],
    ],
  );
  assert.equal(finding(phone), null);
});

test('ZIP without metadata uses one volume reading and late app clues, even after a container changes UUID', async () => {
  const snapshot = async (uuid: string, bytes: number) => {
    const zip = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
    const app = `/private/var/mobile/Containers/Data/Application/${uuid}/`;
    await zip.add(
      'folder/one.fslisting',
      new TextReader(
        listing([
          row(bytes, 0, `${app}Documents/doc`),
          row(
            0,
            0,
            `${app}Library/SplashBoard/Snapshots/sceneID:org.example.quill-AAAA1234-0000-4000-9000-000000000000/`,
          ),
          row(
            300,
            0,
            '/private/var/mobile/Containers/Shared/AppGroup/X/Library/Preferences/group.org.example.quill.plist',
          ),
          row(100, 0, '/private/var/mobile/Containers/Data/Application/Y/Documents/unnamed'),
        ]),
      ),
    );
    await zip.add(
      'folder/two.fslisting',
      new TextReader(
        listing([row(900, 0, '/private/var/containers/Bundle/Application/Z/Quill.app/Quill')]),
      ),
    );
    return read(await zip.close());
  };
  const a = await snapshot('app-a', 1100);
  const b = await snapshot('app-b', 2000);
  assert.equal(b.capacity, 8000000000);
  assert.ok(b.deposits.some((d) => d.title === 'Unnamed app Y data'));
  assert.equal(b.deposits.filter((d) => d.owner.kind === 'app' && d.owner.name === 'Quill').length, 3);
  const changes = compare(a, b);
  assert.deepEqual(
    changes.map((c) => [c.kind, c.delta]),
    [['grew', 900]],
  );
});

test('Double gzip with binary metadata ignores an unreadable space attribution report', async () => {
  const snapshot = tar({
    'one.fslisting': encode(
      listing([row(3200000000, 0, '/private/var/mobile/Library/PosterBoard/picture')]),
    ),
    'metadata.plist': new Uint8Array(
      buildBinaryPlist({
        TimestampBegin: '2026-12-27T00:00:00Z',
        Volumes: {
          '/': { CapacityBytes: 6000000000, FreeBytes: 1500000000 },
          '/private/var': { CapacityBytes: 6000000000, FreeBytes: 1500000900 },
        },
      }),
    ),
    'SpaceAttributionSnapshot.plist': encode('unreadable'),
  });
  const phone = await read(await gzip(await gzip(snapshot)));
  assert.equal(phone.unexplained, 1300000000);
  assert.equal(finding(phone)?.reason.kind, 'recent');
});

test('The demo reports the repeated firmware and compares with 23 December through the file reader', async () => {
  const older = await read(sampleSnapshot('older'));
  const rows: number[] = [];
  const newer = await readSnapshot(sampleSnapshot('newer'), (p) => rows.push(p.rows));
  assert.equal(newer.takenAt - older.takenAt, 4 * 86400);
  assert.equal(newer.capacity, 128000000000);
  assert.equal(newer.free, 2300000000);
  assert.equal(newer.fileCount, 611204);
  assert.equal(
    newer.deposits.reduce((n, d) => n + d.files, 0),
    556775,
  );
  assert.equal(newer.unexplained, 0);
  assert.equal(rows.at(-1), newer.fileCount);
  assert.equal(
    newer.deposits.reduce((s, d) => s + d.bytes, 0),
    125700000000,
  );
  const first = finding(newer);
  assert.deepEqual(first?.reason, { kind: 'copies', count: 683 });
  assert.match(headline(newer).facts, /of the same 18 MB update/);
  assert.equal(first?.deposit.id, 'airpods-firmware');
  assert.equal(first?.deposit.files, 18891);
  assert.equal(first?.deposit.firstWrite, Date.UTC(2026, 11, 24) / 1000);
  assert.equal(summarize(older).free, older.free);
  assert.equal(first?.deposit.bytes, 12800000000);
  assert.equal(first?.deposit.remedy, 'airpods-forget');
  assert.equal(first?.deposit.largest.length, 8);
  assert.deepEqual(first?.deposit.months, [{ month: 2026 * 12 + 11, bytes: 12800000000 }]);
  assert.equal(newer.deposits.find((d) => d.title.includes('Google Photos'))?.copies, 11);
  assert.deepEqual(
    new Set(compare(older, newer).map((c) => c.kind)),
    new Set(['arrived', 'left', 'grew', 'shrank']),
  );
});

test('Firmware listed through a second mount counts once, as the volume reports it', async () => {
  const volume = (used: number, rows: string[]) =>
    encode(listing(rows).replace('Used: 100', `Used: ${used}`));
  const phone = await read(
    tar({
      'root.fslisting': volume(2000000000, [
        row(2000000000, 0, '/System/Library/a').replace('1798320000', '1735689600'),
      ]),
      'preboot.fslisting': volume(400000000, [
        row(400000000, 0, '/private/preboot/A/cache'),
        row(400000000, 0, '/private/preboot/B/cache'),
      ]),
      'data.fslisting': volume(600000000, [row(700000000, 0, '/private/var/mobile/Media/DCIM/a')]),
      'metadata.plist': new Uint8Array(
        buildBinaryPlist({
          TimestampBegin: '2026-12-27T00:00:00Z',
          Volumes: {
            '/': {
              CapacityBytes: 8000000000,
              FreeBytes: 5000000000,
              FSListingFilename: 'root.fslisting',
            },
            '/private/preboot': { FSListingFilename: 'preboot.fslisting' },
            '/private/var': { FSListingFilename: 'data.fslisting' },
          },
        }),
      ),
    }),
  );
  assert.equal(phone.deposits.find((d) => d.id === 'ios')?.bytes, 2400000000);
  assert.equal(phone.deposits.find((d) => d.id === 'photos')?.bytes, 700000000);
  assert.equal(phone.listedExcess, 100000000);
  for (const d of phone.deposits)
    assert.equal(
      d.months.reduce((sum, m) => sum + m.bytes, 0),
      d.bytes,
    );
  assert.deepEqual(phone.deposits.find((d) => d.id === 'ios')?.months, [
    { month: 2025 * 12, bytes: 1714285714 },
    { month: 2026 * 12 + 11, bytes: 685714286 },
  ]);
});

test('Wrong files and truncated listings never produce a partial account', async () => {
  await assert.rejects(read(new Blob(['not a snapshot'])), { code: 'wrong' });
  const incomplete = new Blob([listing([row(4096, 0, '/complete')]).slice(0, -5)]);
  let rows = 0;
  await assert.rejects(
    readSnapshot(incomplete, (p) => {
      rows = p.rows;
    }),
    { code: 'broken' },
  );
  assert.equal(rows, 1);
  await assert.rejects(read(new Blob([listing([]).replace('Size-On-Disk', 'Unknown')])), {
    code: 'version',
  });
  await assert.rejects(
    read(tar({ 'partial.fslisting': encode(listing([row(4096, 0, '/file')])) }).slice(0, 600)),
    { code: 'broken' },
  );
});

test('Accessory folders must repeat the payload before the AirPods remedy applies', async () => {
  const root = '/private/var/db/accessoryupdater/uarpd/assets/';
  const phone = await read(
    new Blob([
      listing([
        row(18000000, 0, `${root}a/repeated.uarp`),
        row(24000, 0, `${root}a/metadata`),
        row(18000000, 0, `${root}b/repeated.uarp`),
        row(11000, 0, `${root}b/additional`),
        row(18000000, 0, `${root}c/unrelated.uarp`),
        row(1000, 0, `${root}d/repeated.uarp`),
      ]),
    ]),
  );
  const firmware = phone.deposits.find((d) => d.remedy === 'airpods-forget');
  assert.equal(firmware?.copies, 2);
  assert.equal(firmware?.bytes, 36035000);
  assert.equal(phone.deposits.find((d) => d.id === 'accessory-updates')?.bytes, 18001000);
});

test('A saved comparison cannot include filenames, folder names or the name of the listing', async () => {
  const bytes: number[] = [];
  const file = new File(
    [
      listing([
        row(1000, 0, '/private/var/mobile/Library/SecretFolder/Personal.txt'),
        row(1234, 0, '/PrivateFile.txt'),
      ]),
    ],
    'PrivateReport.fslisting',
  );
  const phone = await readSnapshot(file, (p) => bytes.push(p.bytes));
  const text = JSON.stringify(summarize(phone));
  assert.doesNotMatch(text, /SecretFolder|Personal|PrivateFile|PrivateReport|\//);
  assert.equal(bytes.at(-1), file.size);
  assert.deepEqual(
    bytes,
    [...bytes].sort((a, b) => a - b),
  );
});

test('Undated files retain their bytes without showing January 1970', async () => {
  const phone = await read(
    tar({
      'a.fslisting': encode(
        listing(
          ['0', '1e300', '-1'].map((time, i) =>
            row(17e6, 0, `/System/Library/${i}`).replace('1798320000', time),
          ),
        ),
      ),
      'metadata.plist': new Uint8Array(
        buildBinaryPlist({
          TimestampBegin: 'not a date',
          Volumes: { '/': { CapacityBytes: 8e9, FreeBytes: 5e9 } },
        }),
      ),
    }),
  );
  const [d] = phone.deposits;
  assert.equal(phone.takenAt, 0);
  assert.deepEqual(d.months, [{ month: 0, bytes: 51e6 }]);
  assert.equal(day(d.firstWrite), 'Unknown date');
  assert.doesNotMatch(facts(d), /since/);
  assert.equal(size(d.bytes), '51 MB');
  assert.equal(size(100e6), '0.1 GB');
});

test('Apple caches can melt, while data and places with specific steps keep their own rules', async () => {
  const app = '/private/var/mobile/Containers/Data/Application/A/';
  const phone = await read(
    new Blob([
      listing([
        row(400, 0, `${app}Library/Caches/blob`),
        row(200, 0, `${app}tmp/file`),
        row(30, 0, `${app}Documents/file`),
        row(0, 0, `${app}Library/SplashBoard/Snapshots/sceneID:com.apple.MobileSMS-default/`),
        row(20, 0, `${app}Library/SMS/Attachments/photo`),
        row(
          10,
          0,
          '/private/var/mobile/Containers/Data/Application/B/Library/Caches/com.apple.mobilesafari/WebKit/file',
        ),
        row(
          1,
          0,
          '/private/var/mobile/Containers/Data/Application/C/Library/Caches/com.example.quill/file',
        ),
      ]),
    ]),
  );
  assert.deepEqual(
    phone.deposits.map((d) => [d.title, d.bytes, d.fate, d.remedy]),
    [
      ['Messages cache', 600, 'melt', null],
      ['Messages data', 30, 'keep', null],
      ['Message attachments', 20, 'pour', 'keep-messages'],
      ['Safari website data', 10, 'pour', 'clear-safari'],
      ['com.example.quill cache', 1, 'pour', 'reinstall-app'],
    ],
  );
});

test('Music warns about library deletion and songs synced from a computer', async () => {
  const phone = await read(
    new Blob([listing([row(100, 0, '/private/var/mobile/Media/iTunes_Control/Music/F00/A.mp3')])]),
  );
  const id = phone.deposits[0].remedy;
  assert.equal(id, 'music-downloads');
  const card = remedies[id];
  assert.match(card.cost, /Delete from Library.*Sync Library.*every device/);
  assert.match(card.steps.join(' '), /synced.*computer.*that computer/);
});

test('Discarded caches have no confirmed update fix, unlike the reports for icons', async () => {
  const phone = await read(
    new Blob([
      listing([
        row(
          200,
          0,
          '/private/var/mobile/Library/Caches/com.apple.cache_delete/com.apple.CacheDeleteAppContainerCaches.discardedCaches/U/com.google.photos/file',
        ),
        row(
          100,
          0,
          '/private/var/containers/Shared/SystemGroup/systemgroup.com.apple.lsd.iconscache/icon',
        ),
      ]),
    ]),
  );
  const [discarded, icons] = phone.deposits;
  assert.ok(discarded.remedy);
  const card = remedies[discarded.remedy];
  assert.equal(card.proof, 'unproven');
  assert.match(card.expect, /26\.1 or later.*nobody has confirmed that/);
  assert.equal(icons.remedy, 'update-ios');
  assert.equal(remedies[icons.remedy].proof, 'several');
  assert.equal(pieces(phone).filter((p) => p.fate === 'stuck').length, 2);
});

test('Truncated and corrupt gzip streams fail as broken, even after the listing ends', async () => {
  const data = await gzip(tar({ 'a.fslisting': encode(listing([row(10, 0, '/System/file')])) }));
  const damaged = new Uint8Array(await data.arrayBuffer());
  damaged[damaged.length - 8] ^= 1;
  for (const file of [data.slice(0, data.size / 2), data.slice(0, -2), new Blob([damaged])])
    await assert.rejects(read(file), { code: 'broken' });
  await assert.rejects(read(await gzip(new Blob(['ordinary text']))), { code: 'wrong' });
  await assert.rejects(read(tar({ 'notes.txt': encode('hello') })), { code: 'wrong' });
});

test('Files compressed into a ZIP on the phone open as one snapshot', async () => {
  const inner = await gzip(tar({ 'one.fslisting': encode(listing([row(50, 0, '/System/file')])) }));
  const zip = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await zip.add('folder/FilesystemMeta-A.fsmeta.tgz', new BlobReader(inner));
  const phone = await read(await zip.close());
  assert.equal(phone.deposits[0].bytes, 50);
  const pair = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await pair.add('FilesystemMeta-A.fsmeta.tgz', new BlobReader(inner));
  await pair.add('FilesystemMeta-B.fsmeta.tgz', new BlobReader(inner));
  await assert.rejects(read(await pair.close()), { code: 'several' });
});

test('Only more than 100 unreadable rows above one percent reject a snapshot', async () => {
  const withBadRows = (bad: number, good: number) =>
    read(
      new Blob([
        listing([
          ...Array(bad).fill('second line of a filename'),
          ...Array(good).fill(row(20, 0, '/System/file')),
        ]),
      ]),
    );
  const sparse = await withBadRows(100, 1);
  assert.equal(sparse.fileCount, 1);
  assert.equal(sparse.skippedRows, 100);
  assert.equal(sparse.deposits[0].bytes, 20);
  assert.equal((await withBadRows(101, 9999)).skippedRows, 101);
  await assert.rejects(withBadRows(101, 9998), { code: 'version' });
});

test('Bundle UUIDs stay distinct when names are generic or shared, even after late clues', async () => {
  const bundles = '/private/var/containers/Bundle/Application/';
  const data = '/private/var/mobile/Containers/Data/Application/';
  const phone = await read(
    new Blob([
      listing([
        ...['Runner', 'Runner', 'App', 'Atlas', 'ATLAS', 'Quill', 'Musically'].map((folder, i) =>
          row(100 + i, 0, `${bundles}B${i}/${folder}.app/program`),
        ),
        ...[
          'com.bank.app',
          'io.dating.app',
          'org.example.atlas',
          'org.example.quill',
          'com.zhiliaoapp.musically',
        ].map((id, i) => row(10 + i, 0, `${data}D${i}/Library/Caches/${id}/file`)),
        row(5, 0, `${bundles}B5/Quill.app/second`),
      ]),
    ]),
  );
  const apps = phone.deposits.filter((d) => d.id.startsWith('bundle:'));
  assert.equal(apps.length, 7);
  assert.equal(apps.find((d) => d.id === 'bundle:B5')?.bytes, 110);
  assert.ok(apps.every((d) => !/^(App|Runner|Atlas)$/i.test(d.title)));
  assert.deepEqual(
    phone.deposits.filter((d) => d.fate === 'pour').map((d) => d.title),
    [
      'TikTok cache',
      'Quill cache',
      'org.example.atlas cache',
      'io.dating.app cache',
      'com.bank.app cache',
    ],
  );
});

test('Display names are bounded and paths and device names contain no control or bidi characters', async () => {
  const name = `A\u202e\u0000${'z'.repeat(900)}`;
  const phone = await read(
    tar({
      'device.fslisting': encode(
        listing([
          row(10, 0, `/private/var/containers/Bundle/Application/B/${name}.app/file\u0007`),
          row(
            4,
            0,
            `/private/var/mobile/Library/Caches/com.apple.cache_delete/com.apple.CacheDeleteAppContainerCaches.discardedCaches/U/${name}/file`,
          ),
          row(2, 0, '/private/var/mobile/Library/\u2066folder\u2069/photo'),
        ]),
      ),
      'metadata.plist': new Uint8Array(
        buildBinaryPlist({
          MarketingName: 'i\u202ePhone',
          OSVersion: 'iOS\u0007 27',
          Volumes: { '/': { CapacityBytes: 8e9, FreeBytes: 5e9 } },
        }),
      ),
    }),
  );
  assert.equal(phone.model, 'iPhone');
  assert.equal(phone.system, 'iOS 27');
  for (const d of phone.deposits) {
    if (d.owner.kind === 'app') assert.equal(d.owner.name.length, 60);
    assert.doesNotMatch(d.title, /[\p{Cc}\p{Bidi_Control}]/u);
    assert.doesNotMatch(d.largest[0].path, /[\p{Cc}\p{Bidi_Control}]/u);
  }
});

test('Excess folders share leftovers without dropping bytes, dates or purgeable flags', async () => {
  const rows = Array.from({ length: 12000 }, (_, i) =>
    row(10, i % 2, `/private/var/mobile/Library/f${i}/file`),
  );
  rows.push(row(20, 0, '/private/var/mobile/Library/f0/second'), row(50, 0, '/System/file'));
  const phone = await read(await gzip(tar({ 'a.fslisting': encode(listing(rows)) })));
  assert.ok(phone.deposits.length < 5000);
  assert.equal(phone.deposits.find((d) => d.title === 'f0')?.bytes, 30);
  assert.equal(phone.deposits.find((d) => d.id === 'ios')?.bytes, 50);
  assert.equal(
    phone.deposits.reduce((sum, d) => sum + d.bytes, 0),
    120070,
  );
  assert.equal(
    phone.deposits.filter((d) => d.fate === 'melt').reduce((sum, d) => sum + d.bytes, 0),
    60000,
  );
  assert.equal(
    phone.deposits.reduce((sum, d) => sum + d.files, 0),
    rows.length,
  );
  for (const d of phone.deposits)
    assert.deepEqual(d.months, [{ month: 2026 * 12 + 11, bytes: d.bytes }]);
});

test('A renamed listing still reads, but an unrelated metadata file is not a snapshot', async () => {
  const file = new File([listing([row(10, 0, '/System/file')])], 'renamed.txt');
  assert.equal((await read(file)).fileCount, 1);
  await assert.rejects(read(tar({ 'metadata.plist': encode('some other app') })), { code: 'wrong' });
  await assert.rejects(
    read(tar({ 'metadata.plist': new Uint8Array(buildBinaryPlist({ Title: 'Other' })) })),
    { code: 'wrong' },
  );
});
