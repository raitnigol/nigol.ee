# nigol.ee release checklist

For each change, record the commit, URLs, browser and viewport, what passed, and anything still untested in the pull request. Include before and after screenshots for layout changes. A reproducible failure is more useful than a score alone.

## Automated checks

The Site quality workflow tests the proposed merge into `main` without production credentials. It runs types, lint, unit tests, the production build and the deployment checks below. It runs Chromium at 390 and 1366 pixels wide, checking keyboard and touch search, shelf pagination, history controls, the 404 page, axe findings, horizontal overflow, page exceptions and blocked resources. A failed check is visible on the PR. Review the results before merging.

The job summary shows three mobile Lighthouse runs and one desktop run for the homepage. The colophon displays the complete mobile run with the median performance score. The thresholds apply to every run. Accessibility, best practices or SEO below 95 fail the job. Performance below 90 triggers a warning because runner speed varies. These local runs exclude Vercel telemetry and requests for remote covers. The browser checks use the bundled catalogue, synthetic count history and Spotify responses and placeholder images for external artwork.

For pull requests the runner builds both revisions and compares the initial viewport of each main page. Open the `site-quality-*` artifact within seven days to review Lighthouse reports and any before, after and highlighted difference images. Changed pixels trigger a warning so intentional changes can be reviewed. A manual run checks the selected revision without a comparison.

To reproduce from a clean checkout, use Node 22.19 or newer in the 22.x line and Chrome. Leave integration credentials unset. Set `CHROME_PATH` if Chrome is outside the usual Linux path. For a comparison, set `BASE_DIR` to the absolute path of a second checkout built with the same flags.

```sh
export PLINTH_SHELVES_ENABLED=1
npm ci
npm ci --prefix quality --ignore-scripts
npm run typecheck && npm run lint && npm test && npm run build
bash quality/run.sh
```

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
