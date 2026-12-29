# Loose Ends

Loose Ends is a static page. The reader runs in a Web Worker. The page draws the
phone and handles input. All module paths below start in `src/`.

## From a file to a stitch

1. A drop or a file choice reaches `main.ts`. It clears the file input and asks
   `analyze.ts` to start a worker. Stop terminates that worker. Vite ships the
   worker code with the initial page so the next file also works offline.
2. `worker.ts` calls `core/read.ts`. `archive.ts` opens a listing, tar, gzip or
   zip. `input.ts` cleans names, checks dates and names each kind of failure. `metadata.ts` reads the volume and device records. `listing.ts` decodes
   rows across chunk boundaries. The worker reports input bytes and entry counts.
3. `deposits.ts` groups bytes on disk by owner and by what can happen to them.
   `places.ts` recognises paths. `containers.ts` resolves apps, sometimes from
   clues later in the file. Purgeable bytes stay separate. Each deposit retains
   monthly totals and up to eight file samples in memory.
4. `read.ts` accounts for shared firmware mounts. It records any gap between
   listed bytes and used space as unexplained space or excess. `finding.ts`
   picks the headline, looking for repetition, recent writes, then size.
5. `cloth/pieces.ts` groups smaller deposits by bar and fate. The finding stays
   visible. Knots without a remedy stay apart from knots with instructions.
   `place.ts` assigns cells. `weave.ts` gives each stitch a colour, an order
   for pulling it out and another seat for the view by month.
6. The worker returns the phone and its cloth together. `ui/reading.ts` keeps
   the needles behind the actual share read. Colour waits for a complete report.
   `vite.config.ts` builds the example from two invented snapshots through the
   same reader. The worker weaves the example just as it weaves a real phone.

## What must stay true

- The 50 columns and 128 rows always account for 6,400 cells in at most 24
  pieces. Free cells are the rounded fraction of capacity reported free.
  The rest represent bytes in proportion to size. The largest fractional
  remainders take the spare cells. Very small groups still appear in List.
- iOS forms the hem. Above the `WORN` threshold the knitting stops partway up
  the phone. Otherwise free space makes a hole. Sorting by date, pulling yarn
  and replaying a change leave the original byte counts alone.
- Pulling is a rehearsal. Shared data can make the space recovered smaller
  than the sum of the file sizes.
- No path is stored. `core/summary.ts` replaces deposit IDs with opaque keys
  and gives path-derived entries generic titles. `ui/history.ts` saves the
  last two summaries locally. A later snapshot with matching model and capacity
  can use `core/compare.ts` to compare sizes. List lets the reader forget both.
  Step ticks are saved separately.
- Nothing is sent. The built page uses local assets and `connect-src 'none'`.
  `ui/picture.ts` draws a PNG locally and `ui/share.ts` offers it. Names are opt-in and paths never appear.
  Only the person using the page can choose where the picture goes.

## Drawing and interaction

`ui/phone.ts` connects the needle, label, guide, steps, list and comparison to
one scene. `hands.ts` and `camera.ts` translate touches into stitches.
`stage.ts` advances the scene, including the yarn in `strands.ts` and the light
in `glow.ts`. Reduced motion skips the simulation. Sound starts off.

`cloth/render.ts` and `shaders.ts` draw the wool in WebGL 2. `flat.ts` draws
the same data as a chart without WebGL, and while a lost picture comes back. `fabric.ts` supplies the bare knitting,
the temporary stitches over the hole, the swatches and the picture lettering.

## Extending the vocabulary

- For a place, add a rule in `core/places.ts` above broader matches. The first
  match wins. Give it a stable ID, title, bar, fate, remedy and owner. Check a
  matching path and a neighbouring path through the reader.
- For a remedy, extend `Remedy` in `core/phone.ts` and add its entry in
  `copy/remedies.ts`. Include steps, cost, expected result, evidence, confidence
  and sources. Connect the ID to the place. `ui/pattern.ts` sews the card.
- For a wool, add a base dye and optional stitch function to `YARN` in
  `cloth/patterns.ts`. Use `patternId` for aliases. Unrecognised pieces get a
  repeatable pattern from their ID and fate. Check the phone, chart and swatch.
