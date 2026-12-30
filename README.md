<p align="center">
  <a href="https://galaxy-ghost.github.io/loose-ends/">
    <img src="docs/loose-ends.webp" alt="A pointer pulls a loose white thread from a knitted iPhone. 683 white stitches come undone, a ball of wool grows beside the phone, and the free space goes from 2.3 to 15.1 GB. Then every other loose end comes out." width="100%">
  </a>
</p>

<h1 align="center">Your iPhone storage, as knitting</h1>

<p align="center">
  <a href="https://galaxy-ghost.github.io/loose-ends/"><b>Open Loose Ends</b></a> | <a href="README.zh-CN.md">中文</a>
</p>

Your iPhone says it is full, and the biggest bar is called System Data. Apple has a free diagnostic that lists the files behind that bar. Loose Ends reads the list and knits it. On a 128 GB phone, one row is one gigabyte.

The page opens with an example phone, so you can pull things out before you read your own.

## How to read the knitting

| What you see | What it means |
|---|---|
| A piece of wool | One thing on the phone. Its area is its size. |
| The hole | The space you have left |
| A loose end | You can clear this today. Pull it to rehearse, then follow the steps. |
| Knots | There is no switch in Settings to clear this. For some caches an iOS update may help. Erasing and restoring is a last resort only where the steps say so. |
| Thin mohair | iOS lets go of this by itself when space runs low |
| Tight wool | Yours, or the phone needs it |

Pulling is a rehearsal. A web page cannot delete anything on your iPhone. Every piece that comes out shows the real steps, what they cost you, and how sure we are that they work.

You can also sort the same stitches by the month they were written, or compare two snapshots to see what arrived in between.

## The AirPods bug

In December 2026, some iPhones paired with AirPods Pro 3 started to save the same 18 MB firmware update hundreds of times. [MacRumors](https://www.macrumors.com/2026/12/28/airpods-pro-3-storage-bug/) reported it on 28 December. The example phone has 683 copies, each marked by a white bump in the knitting. If your phone has the bug, Loose Ends counts the copies and shows you what other people have tried. The file does not name the accessory, so Loose Ends goes by the size of the update and the number of copies.

## How to get the file

The file is called `FilesystemMeta-<date>.fsmeta.tgz`. The page shows the steps for the iPhone. In short:

1. Type `applefeedback://` in Safari and start a report about iOS.
2. Choose Settings, then iPhone Storage. Tap Gather iOS Storage Logs.
3. Share the file that starts with `FilesystemMeta` to Files. You do not have to send the report.

Apple also has a [Disk Space Diagnostics profile](https://developer.apple.com/feedback-assistant/profiles-and-logs/?name=FSMetadata) that makes the same file. With a computer, `pymobiledevice3 crash pull` copies it.

## Privacy

The file lists the names of your apps and files, and sometimes phone numbers. It does not hold your photos or messages. Do not post it.

The browser reads your file locally. The published page sets `connect-src 'none'`. You can turn on Airplane Mode after the page loads and still read a file.

The browser saves the last two summaries, without paths, to compare your snapshots. Choose **Forget saved summary** in **List** to remove both. Your check marks are saved separately.

The picture shows the headline and the knitting. The tall version also shows totals. Neither version includes paths. App names appear only if you turn on **With names**.

## What we have not tested

- We read one real snapshot, from an iPhone 11 Pro on iOS 16. It is a public file from the FCSC 2025 forensics contest. For iOS 27 we followed published descriptions of the format.
- We have only run the page in Chromium 159 on Linux. We have not run it on an iPhone.
- Nobody we found has described getting the file with only the phone, from the first step to the last. If a step differs on yours, [open an issue](https://github.com/Galaxy-ghost/loose-ends/issues).
- Sizes are "up to". Files on an iPhone can share the same data, so deleting them can give back less than the list says.

## Run it yourself

You need Node 24 or newer and pnpm.

```sh
pnpm install
pnpm dev
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how it works.

## License

The code is under the [GNU AGPL 3.0](LICENSE). The wordmark is charted from Jacquard 24. The text uses a Latin subset of Instrument Sans. Both fonts are under the [Open Font License](public/fonts).

Loose Ends is not made by Apple. iPhone, iOS and AirPods are trademarks of Apple Inc.
