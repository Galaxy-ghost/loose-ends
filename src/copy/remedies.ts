import type { Remedy as RemedyId } from '../core/phone.ts';
/** Every step here was checked against Apple's pages or named reports on 29 December 2026. */

/** Who says it works. `apple` means Apple documents the step, which is not a promise about gigabytes. */
export type Proof = 'apple' | 'several' | 'one' | 'disputed' | 'unproven';

export interface Remedy {
  readonly title: string;
  readonly steps: readonly string[];
  /** What the person gives up. */
  readonly cost: string;
  /** Which number in iPhone Storage should move, and how fast. */
  readonly expect: string;
  readonly proof: Proof;
  readonly evidence: string;
  readonly sources: readonly { readonly label: string; readonly url: string }[];
}

const guide = 'https://support.apple.com/guide/iphone';
const macrumors =
  'https://forums.macrumors.com/threads/system-data-overflow-bug-storage-full-with-170gb-of-undeletable-data.2473648/';

const update = {
  title: 'Update iOS',
  steps: [
    'Back up the iPhone first. A nearly full phone can fail in the middle of an update.',
    'Connect it to power and Wi-Fi.',
    'Open Settings, General, Software Update.',
    'Tap Download and Install.',
  ],
  cost: 'Nothing, if the update goes well.',
};

export const remedies: Readonly<Record<RemedyId, Remedy>> = {
  'airpods-forget': {
    title: 'Forget the AirPods',
    steps: [
      'If you use AirPods Pro 3, open Settings, then Bluetooth. If you do not, leave this alone.',
      'Tap the info button beside your AirPods.',
      'Scroll down and tap Forget This Device.',
      'Leave them unpaired for a day, then check your storage again.',
    ],
    cost: 'The AirPods leave every device on your Apple Account, not only this iPhone. Turning Bluetooth off in Settings also works while it stays off. The Control Center button does not.',
    expect: 'System Data shrinks over hours or days. iOS deletes the copies slowly.',
    proof: 'several',
    evidence:
      'The file does not name the accessory. The size and the repeats match the AirPods Pro 3 update. Several owners saw new copies stop and old ones shrink. If you pair the AirPods again before Apple fixes its update file, the copies can come back.',
    sources: [
      {
        label: 'MacRumors, 28 December 2026',
        url: 'https://www.macrumors.com/2026/12/28/airpods-pro-3-storage-bug/',
      },
      {
        label: 'Apple, unpair AirPods',
        url: 'https://support.apple.com/en-gb/guide/airpods/iph561965261/27/web/27',
      },
    ],
  },
  'update-ios': {
    ...update,
    expect: 'System Data may drop a lot. For some people it did not move.',
    proof: 'several',
    evidence:
      'One person went from 84 GB of System Data to 19 GB. Another tried every version up to 27.3 and saw no change.',
    sources: [
      { label: 'Apple, update your iPhone', url: 'https://support.apple.com/en-us/118575' },
      { label: 'MacRumors forum, page 4', url: `${macrumors}page-4` },
    ],
  },
  'discarded-caches': {
    ...update,
    title: 'Update iOS to stop new discarded caches',
    expect:
      'iOS tried to delete these and could not. Updating to iOS 26.1 or later should stop new ones. It may also clear these, but nobody has confirmed that. Erasing and restoring does.',
    proof: 'unproven',
    evidence:
      'Kimberk traced the problem to files that apps had marked as unchangeable. He cleared them by erasing and restoring his iPhone.',
    sources: [
      { label: 'Apple, update your iPhone', url: 'https://support.apple.com/en-us/118575' },
      {
        label: 'Kimberk, 15 December 2026',
        url: 'https://sebastian.io/blog/tracking-ios-storage-system-data',
      },
      { label: 'Kimberk on the iOS fix', url: 'https://news.ycombinator.com/item?id=50929124' },
    ],
  },
  'erase-restore': {
    title: 'Erase the iPhone and restore it',
    steps: [
      'Back up to iCloud or a computer. On a computer, turn on encryption.',
      'Check that the backup finished today.',
      'Open Settings, General, Transfer or Reset iPhone.',
      'Tap Erase All Content and Settings. Keep the eSIM when it asks.',
      'Set up the phone and choose the backup.',
    ],
    cost: 'Backups leave out Apple Pay cards, Face ID, Mail and offline maps. You will sign in to some apps again.',
    expect: 'System Data drops. If the cause is still there, it fills up again within weeks or months.',
    proof: 'several',
    evidence:
      'Without a jailbreak, this is the only step known to remove caches that iOS could not delete. Try everything else first.',
    sources: [
      { label: 'Apple, erase your iPhone', url: 'https://support.apple.com/en-us/108931' },
      { label: 'Apple, what backups leave out', url: 'https://support.apple.com/en-us/108771' },
      {
        label: 'Kimberk, 15 December 2026',
        url: 'https://sebastian.io/blog/tracking-ios-storage-system-data',
      },
    ],
  },
  'keep-messages': {
    title: 'Clear old messages',
    steps: [
      'Save the photos and chats you want to keep.',
      'To remove only big files, open a chat, tap the name, tap Photos and delete them there.',
      'To remove everything old, open Settings, Apps, Messages, Keep Messages.',
      'Choose 1 Year or 30 Days.',
    ],
    cost: 'Keep Messages deletes every older conversation with its attachments, now and from then on. With Messages in iCloud, they go from your other devices too.',
    expect: 'Messages shrinks. System Data does not.',
    proof: 'apple',
    evidence: 'Apple documents what gets deleted.',
    sources: [{ label: 'Apple, Messages settings', url: `${guide}/iph2c9c4bfcb/27/ios/27` }],
  },
  'clear-safari': {
    title: 'Clear Safari',
    steps: [
      'Open Settings, Apps, Safari.',
      'Tap Clear History and Website Data.',
      'Choose how far back to go.',
      'Tap Clear History.',
    ],
    cost: 'You lose your history and get signed out of websites. Saved AutoFill details stay.',
    expect: 'Safari shrinks. System Data mostly does not.',
    proof: 'disputed',
    evidence:
      'Apple documents the step. Reports of how much comes back run from nothing to tens of gigabytes.',
    sources: [{ label: 'Apple, clear Safari data', url: 'https://support.apple.com/en-us/105082' }],
  },
  'reinstall-app': {
    title: 'Delete the app and install it again',
    steps: [
      'Save anything that lives only in the app.',
      'Open Settings, General, iPhone Storage and tap the app.',
      'Tap Delete App. Offload App keeps the data.',
      'Restart the phone.',
      'Install the app again from the App Store.',
    ],
    cost: 'You sign in again. Drafts, downloads and chats without a backup are gone.',
    expect: 'The app shrinks. Some people saw the space move to System Data first.',
    proof: 'disputed',
    evidence:
      'Apple documents that deleting an app removes its data. Not everyone got all the space back.',
    sources: [{ label: 'Apple, check iPhone storage', url: 'https://support.apple.com/en-us/108429' }],
  },
  'apple-intelligence': {
    title: 'Turn off Apple Intelligence',
    steps: [
      'On iOS 27, open Settings, Siri and tap Turn Off Siri.',
      'On iOS 26 or 18, open Settings, Apple Intelligence & Siri and turn off Apple Intelligence.',
      'Check the size again in a few hours under iPhone Storage, iOS.',
    ],
    cost: 'You lose Siri on iOS 27, and Writing Tools and summaries on iOS 26. The models download again if you turn it back on.',
    expect: 'The iOS bar shrinks. System Data does not.',
    proof: 'several',
    evidence: 'One phone went from 17.5 GB to under 1 GB. Another kept 20 GB after every step.',
    sources: [
      { label: 'Apple, turn off features', url: `${guide}/iph3fed3f2c3/27/ios/27` },
      { label: 'Apple, model sizes', url: 'https://support.apple.com/en-us/121115' },
    ],
  },
  'wallpaper-shuffle': {
    title: 'Remove the Photo Shuffle wallpaper',
    steps: [
      'Restart the phone and check your storage. That may be enough.',
      'Hold the Lock Screen, then swipe up on the shuffling wallpaper.',
      'Tap the trash, then Delete This Wallpaper.',
    ],
    cost: 'That Lock Screen and its widgets. Your photos stay.',
    expect: 'System Data may drop.',
    proof: 'one',
    evidence: 'One person found 25 GB of generated wallpapers, and a restart cleared them.',
    sources: [
      { label: 'Apple, change the wallpaper', url: 'https://support.apple.com/en-us/120733' },
      { label: 'Hacker News, 18 December 2026', url: 'https://news.ycombinator.com/item?id=50951709' },
    ],
  },
  'music-downloads': {
    title: 'Remove downloaded music',
    steps: [
      'If you synced songs from a computer, manage them on that computer.',
      'For other downloads, open Settings, Apps, Music, Downloaded Music.',
      'Tap Edit.',
      'Tap the remove button beside All Songs or an artist.',
    ],
    cost: 'You cannot play those songs offline. Apple Music songs stay in your library. Do not tap Delete from Library. With Sync Library on, that removes the music from every device.',
    expect: 'Music shrinks.',
    proof: 'apple',
    evidence: 'Apple documents this for downloads. Pieces left over from streaming have no button.',
    sources: [
      { label: 'Apple, manage music storage', url: `${guide}/iph0cff2d191/27/ios/27` },
      { label: 'Apple, delete music', url: 'https://support.apple.com/en-us/102344' },
    ],
  },
  'ios-update-file': {
    title: 'Install or delete the waiting iOS update',
    steps: [
      'If you want the update, install it. That uses up the file.',
      'If not, open Settings, General, iPhone Storage.',
      'Tap the iOS update in the list, then Delete Update.',
    ],
    cost: 'Only the download.',
    expect: 'You get back the size of the file.',
    proof: 'apple',
    evidence:
      'Apple documents this. If the update is not in the list, the phone has no other way to remove it.',
    sources: [{ label: 'Apple, delete an iOS update', url: 'https://support.apple.com/en-us/108905' }],
  },
  voices: {
    title: 'Delete downloaded voices',
    steps: [
      'Open Settings, Accessibility, Read & Speak, Voices. On iOS 18 it is called Spoken Content.',
      'Tap the language, then the voice.',
      'Tap Edit, then Delete.',
    ],
    cost: 'That voice, until you download it again. If you use VoiceOver, keep the voice you rely on.',
    expect: 'System Data may drop a little. iOS keeps the Siri voices for your region.',
    proof: 'apple',
    evidence: 'Apple documents the step. Nobody has published a measurement.',
    sources: [{ label: 'Apple, spoken voices', url: `${guide}/iph96b214f0/27/ios/27` }],
  },
  'offline-maps': {
    title: 'Delete offline maps',
    steps: [
      'Open Maps and tap your picture beside the search field.',
      'Tap Offline Maps.',
      'Swipe left on a map and tap Delete.',
    ],
    cost: 'Directions in that area when you have no signal.',
    expect: 'You get back the size shown beside the map.',
    proof: 'apple',
    evidence: 'Apple documents this.',
    sources: [{ label: 'Apple, offline maps', url: `${guide}/iphcfb5f5bc6/27/ios/27` }],
  },
  podcasts: {
    title: 'Remove downloaded podcasts',
    steps: [
      'Open Podcasts, Library, Downloaded.',
      'Tap the More button, then Remove All Downloads.',
      'In Settings, Apps, Podcasts, turn on Remove Played Downloads.',
    ],
    cost: 'You cannot play those episodes offline. You still follow the shows.',
    expect: 'Podcasts shrinks.',
    proof: 'apple',
    evidence: 'Apple documents this.',
    sources: [{ label: 'Apple, remove podcasts', url: 'https://support.apple.com/en-us/102243' }],
  },
  'recently-deleted-photos': {
    title: 'Empty Recently Deleted',
    steps: [
      'Open Photos and find Recently Deleted below Utilities.',
      'Look through it for anything you want back.',
      'Tap Select, the More button, then Delete All.',
    ],
    cost: 'Those photos are gone for good, on every device if you use iCloud Photos.',
    expect: 'Photos shrinks. iOS would do this itself after 30 days.',
    proof: 'apple',
    evidence: 'Apple documents this.',
    sources: [{ label: 'Apple, delete photos', url: 'https://support.apple.com/en-us/104967' }],
  },
  'mail-reinstall': {
    title: 'Delete Mail and install it again',
    steps: [
      'Check on the web that your mail is on the server.',
      'Hold the Mail icon, tap Remove App, then Delete App.',
      'Restart the phone.',
      'Install Mail from the App Store and check your accounts.',
    ],
    cost: 'Mail kept only on this phone is lost, including drafts. The rest downloads again.',
    expect: 'Mail may shrink.',
    proof: 'unproven',
    evidence: 'Apple documents the removal. Nobody has published how much space came back.',
    sources: [{ label: 'Apple, delete built-in apps', url: 'https://support.apple.com/en-us/118582' }],
  },
};

/** Shown once, near the steps for stuck deposits. People will read about it elsewhere. */
export const dateTrick =
  'You may read about setting the date a year ahead. Do not do it. The space often comes back, and people have reported lost messages and phones that would not start.';
