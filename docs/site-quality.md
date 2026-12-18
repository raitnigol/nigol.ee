# nigol.ee release checklist

For each change, record the commit, URLs, browser and viewport, what passed, and anything still untested in the pull request. Include before and after screenshots for layout changes. A reproducible failure is more useful than a score alone.

## Automated checks

The Next.js preset supplies compatibility helpers for the React and import plugins. Three pinned plugin versions still declare ESLint peers through v9, so `package.json` points only those versions at the project's ESLint 10. Run `npm ci --strict-peer-deps`, `npm run lint` and `npm test` when updating them. The lint test checks that the real preset catches deliberately invalid JSX, imports and hooks. Remove each override when its plugin declares support.

The Site quality workflow tests the proposed merge into `main` without production credentials. It runs types, lint, unit tests, the production build and the deployment checks below. It runs Chromium at 390 and 1366 pixels wide, checking keyboard and touch search, shelf pagination, history controls, the 404 page, axe findings, horizontal overflow, page exceptions and blocked resources. A failed check is visible on the PR. Review the results before merging.

The job summary shows three mobile Lighthouse runs and one desktop run for the homepage. The colophon displays the complete mobile run with the median performance score. The thresholds apply to every run. Accessibility, best practices or SEO below 95 fail the job. Performance below 90 triggers a warning because runner speed varies. These local runs exclude Vercel telemetry and requests for remote covers. The browser checks use the bundled catalogue, synthetic count history and Spotify responses and placeholder images for external artwork.

For pull requests the runner builds both revisions and compares the initial viewport of each main page, a filtered shelf, an Estonian record dialog, collection history and the Estonian poem at both widths. Open the `site-quality-*` artifact within seven days to review Lighthouse reports and any before, after and highlighted difference images. Changed pixels trigger a warning so intentional changes can be reviewed. A manual run checks the selected revision without a comparison.

To reproduce from a clean checkout, use Node 22.19 or newer in the 22.x line, Chrome and OpenSSL. Leave integration credentials unset. Set `CHROME_PATH` if Chrome is outside the usual Linux path. For a comparison, set `BASE_DIR` to the absolute path of a second checkout built with the same flags.

```sh
export PLINTH_SHELVES_ENABLED=1
npm ci
npm ci --prefix quality --ignore-scripts
node quality/node_modules/playwright-core/cli.js install --with-deps firefox webkit
npm run typecheck && npm run lint && npm test && npm run build
bash quality/run.sh
```

### Browser coverage

A second pass runs keyboard navigation, search, sticky headers, reduced motion, both shelf pagers and record dialogs in Chromium, Firefox and WebKit. Each engine runs at 1366 × 890, 390 × 844 and the equivalent of 200% page zoom on the desktop display (683 × 445 CSS pixels, pixel ratio 2). Chromium also runs with forced colors. Both cover sources for a long title fail deliberately to test the fallback. WebKit uses an ephemeral loopback certificate so HTTPS upgrades and the production script policy can stay enabled. This exercises the engine on Linux. Check actual Safari, physical touch devices and native browser zoom separately when relevant.

### Page budgets

Each pull request measures a cold phone viewport in Chromium three times per URL. For each metric the report uses the median. Decoded HTML plus Next static resources includes JS, CSS and fonts. It excludes optimized images, external artwork and API data. These are size limits for the application on initial load. Use the waterfall for wire transfer or total image cost. Exceeding either size limit fails the check. LCP over 2500 ms or CLS over 0.1 in the initial load window produces a warning. CPU variation and a short observation window limit what this lab check can establish.

The baseline comes from a local production build of `bb8b51c` with the bundled inventory and external requests mocked, three loads per language. Values below use the larger of the two language medians in KiB. Each ceiling reserves 10% and rounds up to the next 10 KiB. Keep paired pages on the same budget. Review the bundle change and repeat the measurements before editing `quality/budgets.json`.

| Page | JS | JS limit | HTML + static | Total limit |
| --- | ---: | ---: | ---: | ---: |
| Home | 565 | 630 | 755 | 840 |
| Music | 502 | 560 | 709 | 780 |
| Collection | 602 | 670 | 911 | 1010 |
| Records | 501 | 560 | 961 | 1060 |
| Digital art | 558 | 620 | 866 | 960 |
| Network | 505 | 560 | 654 | 720 |
| Network article | 496 | 550 | 650 | 720 |
| Example pressing | 525 | 580 | 714 | 790 |

### Real visits

Use production Speed Insights aggregates only when the sample count and 75th percentile refer to the same date window, URL and metric. Keep English and Estonian separate. Leave absent data unavailable. Our review policy requires 100 observations per metric and path, and flags LCP above 2500 ms, INP above 200 ms or CLS above 0.1. The count threshold is a local reporting choice. There is no real-visit verdict in CI.

Run `node quality/field.mjs ../visits.json` locally. Keep credentials, raw events and the JSON file outside the repository. Use only the exact paths in the budgets or their Estonian counterparts. This example is synthetic.

```json
{
    "from": "2026-12-01",
    "to": "2026-12-07",
    "measurements": [
        { "path": "/", "metric": "lcpMs", "count": 124, "p75": 1620 },
        { "path": "/et", "metric": "inpMs", "count": 37 }
    ]
}
```

### Link and catalogue checks

The required job checks the local fixture, sitemaps, search totals, headings, artwork references and share cards. External requests are excluded. The separate **Public site health** workflow runs on Tuesdays at 05:43 UTC, on changes to the monitor and on manual dispatch. For the same public scan run `node quality/health.mjs --live`. It only reads published data. Check `health.md` and `health.json` in the workflow artifact within seven days. The report omits query strings and uses row numbers for catalogue findings.

Each run reads every unique URL in the main, English catalogue and Estonian catalogue sitemaps. The report shows loaded and expected page counts and a language breakdown. Duplicate URLs, missing pairs, unreadable pages, incorrect canonical or language links and mismatches with either search index fail the check. New releases, artist pages and curated shelves enter the scan as soon as the sitemaps list them.

The scanner checks the sharing metadata on every page and the cover on each pressing page in both languages. It verifies the actual images for core pages, shelves and artist summaries, deduplicating repeated URLs. Artist summaries may use approved remote covers. The separate download of a generated pressing card rotates through one release per week in both languages.

The scanner checks published IDs where the public shelf feed is available. The ID feed omits some edition details and may reject invalid rows before the scanner sees them. A missing feed leaves those checks incomplete. Check the source when that happens. Do not silently substitute sample inventory.

An HTTPS allowlist applies to external requests and each redirect. The scanner contacts each provider serially and skips further URLs on a rate limit or block. Investigate skipped requests and review items separately. This example shows how to read the report.

| Example | Result | Follow-up |
| --- | --- | --- |
| HTTP 404 twice | Error | Verify the destination and update or remove the link. |
| HTTP 503 twice or timeout | Review | Retry later before changing the link. |
| HTTP 429 or 403 | Review | Check restrictions and revisit any skipped URLs. |
| Identical copy ID on two rows | Error | Compare the affected rows in the source. |
| Matching title, artist, format and catalogue number with distinct IDs | Information | Keep both copies. |
| Pressing dated before the album | Review | Check edition metadata against the physical release. |

### Production monitoring

-   Site availability requests the four public pages at minutes 17 and 47 each hour. It verifies successful HTML, a heading, the script policy and page content, including a rendered shelf record. It retries twice before reporting a failure. A deliberately empty shelf will trigger a review. The check cannot establish freshness of cached records or detect every brief outage.
-   GitHub schedules can be delayed and public repository schedules can pause after 60 days without activity. Check [Actions notification preferences](https://github.com/settings/notifications) for failure notifications. See [GitHub schedule limits](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
-   In Vercel Runtime Logs, search for `client-error` to find sampled uncaught exceptions and rejected promises from first-party bundles. Look at the route group and error category, reproduce on that deployment and inspect the console locally. Reports contain a fixed code only. The client sends each code once per document. Each warm instance logs a code at most once per minute. Reports can be spoofed, blocked or dropped. Vercel may also retain standard request metadata.
-   Dependabot checks npm packages and pinned GitHub Actions weekly. Review release notes and CI results before merging updates. Keep the two lockfiles in their respective directories.

## Before merging

-   [ ] Compare the branch with the latest `main`. Review overlapping edits, especially the shared navigation, collection and Plinth links. Retest the combined version if the base changed.
-   [ ] On Node 22, run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Review the production build with `npm start` and the Vercel preview. Check the console and network panel for errors.
-   [ ] Check the actual copy, permissions and credits. Verify names, punctuation, prices, dates, press runs and destinations against the original sources. Confirm each card names the performers and identifies who paid for the physical edition.

## Language checks

-   Open an artist, an individual pressing and a release directly in both languages. Check the document language, translated metadata and links back to the catalogue.
-   Switch languages from a filtered shelf on page two and an article. Check the selected records, URL filters, anchors and print output.
-   After deployment, check the [Estonian record sitemap](https://www.nigol.ee/et/records/sitemap.xml) alongside the two existing sitemaps. In Search Console, compare pages matching `^https://www\.nigol\.ee/et(/|$)` with pages excluding that expression. Use URL inspection for both sides of a sample pair to verify the selected canonical. A preview should never be submitted for indexing.

## Deployment checks

Run `npm run check:site` after deployment. To check a local production build or a public preview, append `-- http://127.0.0.1:3000` or the preview origin after `--`. The command exits with an error if any check fails. It checks English and Estonian pages, both posts, localized records and shelves, headings, titles, descriptions, reciprocal language links, canonical URLs, Open Graph and X metadata, PNG dimensions, script permissions, collection nonce rotation, robots.txt and all three sitemaps. Preview metadata should point to production.

Use `npm run build` on every host. It calculates SHA-256 hashes from the final static HTML and updates the rules in `.next/routes-manifest.json` and the Vercel adapter’s `.next/output/config.json` when present. Check the generated manifests and deployed headers after Next.js upgrades. Add the English path of each new static page to `src/data/staticPages.json`. Both versions receive independent hashes. For new request-rendered pages, review the matcher in `src/proxy.ts`. Never share a cached HTML response containing a nonce across visitors.

Test a hard reload and a client-side navigation. The latter keeps the first page’s policy. Look for console violations while using search, opening Spotify, paging through the shelf and entering the room. Check the standalone AR viewer separately. Verify Speed Insights and Analytics each load once and check real visits in Vercel.

## Exercise real journeys

| Page              | What to try                                                                                                  | What should happen                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home              | Search with Ctrl/Cmd+K, dismiss with Escape, follow each linked shelf count.                                 | Focus returns to Search. Each link opens the right format. Totals count physical copies.                                                               |
| Music             | Follow both covers, then the separate Spotify links. Try the full-size artwork and the Kevilnius profile.    | The right edition, credits and quantities appear. Spotify links are independent of the cover. Disabled playlists stay hidden.                          |
| Physical media    | Change pages at two to five columns. Switch views, copy a filtered link, open a record, use Back and reload. | Each page has three rows except the last. Back keeps the page. Reload starts on page one with the same filters. Reset shelf restores the default grid. |
| Listening history | Swipe, drag with a mouse, click a track, use the arrows and Home/End. Test slow, empty and failed responses. | A drag never opens Spotify. The range, disabled arrows and time period match the visible cards. Retry recovers without moving the page.                |
| Digital art       | Follow a detail link, zoom, sample a colour, download the original and close the viewer.                     | The link selects the right detail. Escape restores focus. The poem stays readable when text wraps.                                                     |
| Integrations      | Try the catalogue with the room on and off, missing artwork and an unavailable feed.                         | Record links still work without Plinth. Empty results, missing records and service failures each have a clear next step.                               |

## Accessibility and compatibility

Use [Accessibility Insights](https://accessibilityinsights.io/docs/web/overview/) to trace keyboard focus through the menu, search and shelf dialogs. Use [WAVE](https://wave.webaim.org/) to review heading structure and labels in context.

-   [ ] Check [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) with an automated scan and [manual testing](https://www.w3.org/WAI/test-evaluate/). Include open menus, search results, modals, empty states and errors. Review any checks the scanner could not decide.
-   [ ] Use only the keyboard, then try VoiceOver with Safari or NVDA with Firefox. Check skip navigation, headings, link names, meaningful alt text, visible focus, tab order, status announcements and focus restoration. Ensure the sticky header never hides focused controls.
-   [ ] Check contrast against the actual background. Aim for at least 4.5:1 for normal text and 3:1 for large text and essential control graphics. Check muted copy, hover states, reduced motion, colour-independent cues and sufficiently spaced touch targets.
-   [ ] Try narrow screens down to 320 CSS pixels, 200% text resizing, 400% browser zoom, portrait and landscape. Check Safari, Firefox and Chromium plus a real touch device. Long names and large record counts should wrap without clipping or page-wide scrolling.

## Performance and search

-   [ ] Run [PageSpeed Insights](https://pagespeed.web.dev/) on each public page and a representative record. Compare mobile and desktop separately. Use the lab trace to investigate images, fonts, JavaScript and layout shifts. Confirm the room and embeds do not slow unrelated pages.
-   [ ] Track [Core Web Vitals](https://web.dev/articles/vitals) at the 75th percentile of real visits where data exists. Target LCP at most 2.5 seconds, INP at most 200 ms and CLS at most 0.1. Record missing field data as unknown.
-   [ ] Check HTTPS redirects, final status codes, canonical URLs, titles, descriptions, headings and internal links. Verify a missing release returns 404. Look for broken images, redirect loops, duplicate filtered URLs and accidental indexing of previews.
-   [ ] Check [robots.txt](https://www.nigol.ee/robots.txt), the [main sitemap](https://www.nigol.ee/sitemap.xml) and [record sitemap](https://www.nigol.ee/records/sitemap.xml). Use [Search Console](https://search.google.com/search-console/) to check indexing and selected canonicals. Validate [HTML](https://validator.w3.org/nu/) and any eligible [structured data](https://search.google.com/test/rich-results).

## Link previews

Check the initial HTML without JavaScript. Verify the [Open Graph](https://ogp.me/) and X card title, description, public absolute image URL and image alt text. Fetch each image anonymously and check its content type, size, legibility and crop.

| Public page                                           | Expected 1200 × 630 image                                   |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| [Home](https://www.nigol.ee/)                         | [Profile and servers](https://www.nigol.ee/profile.png)     |
| [Music](https://www.nigol.ee/music)                   | [$.pohhu¥ at Kivi Baar](https://www.nigol.ee/music.png)     |
| [Physical media](https://www.nigol.ee/physical-media) | [Record and CD](https://www.nigol.ee/collection.png)        |
| [Digital art](https://www.nigol.ee/digital-art)       | [Artwork and palette](https://www.nigol.ee/digital-art.png) |

Release pages should use their own covers. Check a public URL in [Meta Tags](https://metatags.io/) and the intended platform, such as [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/). If the deployed image is correct but an old preview persists, refresh the platform cache where supported. Keep protected previews and private URLs out of public checkers.

## Privacy, reliability and release

-   [ ] Review HTTPS, security headers with [MDN HTTP Observatory](https://developer.mozilla.org/en-US/observatory), dependency advisories, permissions and third-party requests. Check what analytics, embeds, cookies and storage collect, how long data is retained, and whether consent and disclosures match actual behaviour.
-   [ ] Inspect public responses, browser bundles and logs for accidental disclosure of secrets, drafts, acquisition details or private collection notes. Check that removing an item also withdraws access to private artwork. Verify cache behaviour for both mutable data and versioned assets.
-   [ ] Confirm the production commit in the footer. Check key links, live data and share images on the canonical domain after deployment. Review errors, latency and availability. Keep the previous working deployment available for rollback and verify data backups and restore procedures separately.
