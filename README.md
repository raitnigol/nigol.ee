# nigol.ee

Rait Nigol’s website, music and physical media collection. Built with Next.js App Router and hosted on Vercel.

## Local development

Use Node.js 22 and npm. Run `npm ci` and `npm run dev`. Copy `.env.example` to `.env.local` to configure integrations. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` before opening a pull request.

## English and Estonian

English pages keep their existing paths. The Estonian equivalent of `/music` is `/et/music`. Both route files render the same view. Pass `locale` to server components and use `useLocale()` in interactive controls. Use `translator(locale)` for a pair of labels or a typed dictionary for related content. Keep page structure, IDs, filter parameters, public record data, names and creative works shared.

For a new page, add the two route files, pass the unprefixed path and locale to `pageMetadata`, and include the path in the sitemap. Register static paths once in `src/data/staticPages.json` for both languages. `IntentLink` and `CopyLink` select the current language automatically. Use `localPath` for raw links, redirects and structured data. When adding a record with an English pressing note or a new format description, add the translation in `src/lib/recordLabels.ts`. Unrecognised values display as published.

## Managing records

Open the [private Record Room](https://pohhuy-record-room.nixol.chatgpt.site/manage) and sign in with the owner's ChatGPT account. Search for an artist, album, barcode or catalogue number, choose the edition, enter the details of your copy and publish it.

The public site reads the published collection at `/physical-media`. The management interface, drafts, acquisition details, private notes and write operations stay in the Record Room. The public reader uses fixed upstream paths for the published feed and its uploaded cover art. It never forwards browser credentials. The public feed is refreshed after at most 60 seconds on the next server request. New requests for uploaded artwork check current publication before serving the image.

Record URLs identify an edition. Keep the ID-to-name entries in `src/data/recordSlugs.json` permanent, including after a title correction. To give a new UUID a shorter URL, append a unique lowercase, hyphenated name keyed by its public ID. Until then its readable URL ends in a lossless ID suffix. Both the original ID and previously shared suffixed links continue to resolve. All links require the edition to be public.

The shelf counts each physical copy by `copyId`. For confirmed physical pressings with one exact Discogs release reference, matching artist, album and format, nigol.ee keeps every public ID but assigns one canonical record page. An existing assigned slug takes priority over an automatically generated name. Old permalinks redirect to the shared page. Master references, barcodes, digital metadata and unconfirmed candidates cannot establish a shared pressing. Search for `unverified` or `kontrollimata` to see the copies still awaiting identification.

`data/generated/releaseBarcodes.json` contains retail barcodes from the December 2026 Discogs exports, keyed by Discogs release ID. Keep leading zeros. Include only unambiguous, checksum-valid codes from the release itself. Skip sticker-only codes. The site uses exact confirmed release references for these details. Published packaging and track counts take priority over supplementary data.

Visitors can browse exact artist credits at `/records/artists`. Each artist page lists every public copy. The comparison table groups releases by artist and title and collapses duplicate copies of a release. The shelf's **Copy shelf link** includes search text (`q`), format, sort and view. The grid shows three rows per page. Opening a record or Plinth leaves the page and filters intact. Reloading returns to page one with the URL filters. **Reset shelf** restores the unfiltered grid in shelf order.

### Tracks, pressing details and collector notes

Try `Sean Paul Dynamite format:vinyl` in the shelf or site search. The shelf keeps each physical copy, while Ctrl+K links to the edition with the matching song highlighted. A link ending in `?track=A8#tracklist` opens that position. Search covers the track titles available for published editions. Open **Pressing details** for manufacturing credits and reference markings where available. A Discogs variant does not establish which matrix is on an individual copy.

Rebuild the supplementary archive offline with the public collection array and the complete set of reviewed Discogs exports. Choose one full or compact export per release. The command replaces `data/generated/pressingArchive.json`. Inspect the diff for unexpected removals or changed counts. Keep source files outside the repository.

```sh
node --import tsx scripts/import-pressing-archive.ts /path/to/public-shelf.json /path/to/exports/*.json
npm test
```

Add bilingual public notes to `src/data/collectorNotes.ts` with both the copy ID and record ID. Optional photos go in `public/images/physical-media/photos/` with English and Estonian descriptions. Use only material intended for public display. Separately, `src/data/pressingPhotos.json` maps exact release IDs to reviewed Discogs reference photos. These are labelled separately from the owner's photographs.

### Export Discogs releases for review

Use Python 3.9 or newer from the repository root. The exporter uses the standard library. Run the first command once to save a [Discogs personal token](https://www.discogs.com/settings/developers) at a hidden prompt. Run the second whenever you want to export. Paste release links or IDs, one occurrence per owned copy, then enter a blank line.

```sh
python3 scripts/discogs_cds.py --save-token
python3 scripts/discogs_cds.py
```

Saving is optional. The exporter checks `DISCOGS_TOKEN` first, then `~/.config/nigol.ee/discogs.token`, then prompts for a one-time token. The saved token is plaintext outside the checkout, shared across clones for this user, with mode `0600` on macOS and Linux. Git also ignores `discogs.token` if copied into the checkout. Run `--save-token` again to replace it or `python3 scripts/discogs_cds.py --forget-token` to remove the local file. Keep credentials out of command arguments and input lists.

Each distinct release ID gets one lookup in first-seen order. Only temporary failures can trigger retries. For example, `42 13 42` requests two releases and records three owned copies. A double LP entered once counts as one copy. CD and vinyl releases pass the format check. Other checks, including unofficial editions and missing barcodes, still apply.

Each batch creates two timestamped files in `~/Downloads`. Share the **`*-compact.json`** file for review. Keep **`*-raw.json.gz`** locally to preserve every field in the release responses. Use `--plain-raw` for uncompressed JSON or `--output-dir PATH` to choose another folder. The script only reads Discogs and writes local files. Publishing remains a separate step in Record Room.

```sh
git pull --ff-only
python3 scripts/discogs_cds.py --file ~/Downloads/links.txt
python3 scripts/discogs_cds.py --from-raw ~/Downloads/previous-export.json
python3 scripts/discogs_cds.py --from-raw ~/Downloads/previous-raw.json.gz --copies 42=2 13=3
python3 scripts/test_discogs_cds.py
```

Both files record `total_copies`, `unique_releases` and `copy_counts` keyed by release ID. These totals include pending and failed lookups. Each compact release also has a `copies` field. The raw archive keeps the original Discogs release objects intact. For an incomplete batch (`complete: false`), the retry line repeats missing IDs according to their quantities.

`--from-raw` creates a fresh pair offline and recalculates review flags without changing the source. It uses saved counts when present. Earlier exporters discarded repetitions, so older files default to one copy per ID. With one input archive, use `--copies` to set the exact total for each listed ID. Other IDs keep their existing counts. The example above requires releases 42 and 13 in that archive.

The compact JSON uses one line per release. It retains release and artist IDs, formats, labels, catalogue numbers, manufacturing details, notes, identifiers, a cover URL and ordered tracklists. Check the image when `cover_is_fallback` is true. Track entries default to `type_: "track"`. Headings and index containers retain their type and do not count towards `track_count`. This count can include video entries on enhanced CDs. The archive retains the full credits, additional images, videos, company list and community data.

### Browsing by cover

Open [the cover wall](https://www.nigol.ee/physical-media?view=wall#collection) and select a colour, or combine a colour with the existing search and format filters. The arrow keys move between covers. Home and End reach the first and last match. The shelf link includes the colour and view. Grid and list keep their three-row pages.

The site samples new public Discogs, Spotify, Cover Art Archive and uploaded artwork on demand, with an hourly cache and bounded parallel reads. Unavailable images stay under **Unsorted** until a successful retry. Existing indexed images need no remote lookup.

To add or refresh permanent colour ranks, prepare a JSON object mapping exact public cover URLs to approved local image filenames. Use the same path for a site asset that the public shelf uses. Keep this input outside the repository. Run `node --import tsx scripts/cover-palette.ts /path/to/inputs.json` with the new or changed images, then run `npm test`. The offline tool samples 48 × 48 pixels per cover. Only a URL digest and colour rank go into `data/generated/coverRanks.json`. Existing keys are preserved. Refresh the index if artwork changes at the same URL.

**Recently viewed** starts off. Enabling it stores up to six copy IDs under `nigol:recent-copies:v1` in the visitor’s browser. Each title and image comes from the current public catalogue. Clearing the list keeps the preference. Switching it off removes the key. If storage is unavailable, the list lasts only for the current page session.

## Site search and music

Open **Search** with `/`, Ctrl+K or Cmd+K. Combine plain text with `format:vinyl`, `format:cd`, `format:mixed`, `year:2016` and `signed` in either search. The year matches the displayed album year. Plain text also searches pressing dates. On the shelf, the year and signature controls edit those same filters. Use the arrow keys to browse a filtered selection and Escape to return to the last record viewed.

The dialog loads pages, social links, artwork details and releases on demand. It requests artists and records from `/api/search` when opened. Queries run in the browser.

Edit `fundedReleases` in `src/data/pohhu.ts` to update `/music/releases/[slug]`. Keep published slugs stable. Credit the musicians on each card and list funding for the physical edition separately. The optional `recordId` connects a CD to its published record and its current Plinth copy. The Kivi Baar archive uses the exhibition photos and poster from the same file. Keep their file stems stable for shared photo links.

The Kevilnius playlist is hidden while `playlist.enabled` is false. His Spotify profile link stays visible. The separate Listening room on `/physical-media` is opt-in via `NEXT_PUBLIC_SPOTIFY_LISTENING_ROOM=1` at build time.

The homepage sleeve previews `public/images/plinth/room-dusk.jpg`, a still from the room. Refresh it after major layout changes.

## Digital art

The viewer at `/digital-art` uses the fingerprinted original for the main image, close-ups, pixel sampling and downloads. It loads the zoom and fullscreen lightbox on demand. When there are multiple works, React Photo Album adds a thumbnail index.

Add files to `src/assets/art/` and list them in display order in `src/data/digitalArt.ts`. Supply the static image import, original file name and descriptive alt text. The build reads the file size and image dimensions. Titles, years, detail views and hex palettes are optional. For close-ups, specify a top-left position and size as fractions of the original dimensions. Keep file stems and detail IDs stable for shared links like `/digital-art#pink-blossoms-butterflies/recovery`.

## Vercel environments

Set `RECORD_ROOM_READ_TOKEN` as a server-side sensitive environment variable. Its value is the private Record Room's Sites service-access bearer, obtained by the owner through the Sites connection. Supply the raw value without a Bearer prefix. The Record Room consumes this credential at the hosting boundary. Record management requires separate owner authorization. Keep all management credentials on the private Site.

Start with the trusted feature branch’s **Preview** environment, then redeploy that preview. Configure **Production** when the integration is approved for rollout. Leave the value out of Git, PRs, browser code and untrusted preview builds. A deployment without the variable displays the public migration snapshot. Once configured, a feed failure displays a retry message. A valid empty feed displays an empty shelf.

The homepage player and listening charts use the existing `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` and `SPOTIFY_REFRESH_TOKEN` server variables. Album links and click-to-load players work independently of the personal listening API.

The homepage loads format totals and up to four covers from `/api/collection-preview` as the shelf approaches the viewport. The last entries in public shelf order appear first. Reordering the shelf changes this selection. The preview counts physical copies and shows one cover per release.

Set `PLINTH_SHELVES_ENABLED=1` at build time and runtime to enable the room entrance and direct links from matched Spotify albums. The catalogue and record links also work with the room disabled. The module declaration in `public/plinth` lets the Node test suite load the pinned browser modules as ES modules.

## Review and deployment

Feature branches receive a Vercel preview through the repository's Git integration. Use the [site quality checklist](docs/site-quality.md) to review the preview before merging and verify the public deployment afterwards.

Run `npm run build` to generate the production HTML and its script hashes. With `npm start` running, check the build using `npm run check:site -- http://127.0.0.1:3000`. After deploying, `npm run check:site` checks the same pages on www.nigol.ee.

[Site quality](https://github.com/raitnigol/nigol.ee/actions/workflows/quality.yml) checks pull requests and compares desktop and mobile screenshots against the target branch. [Site availability](https://github.com/raitnigol/nigol.ee/actions/workflows/availability.yml) checks the public pages twice an hour. See [running the checks](docs/site-quality.md#automated-checks) for local commands, reports and monitoring limits.
