# Yearbook review and corrections

The December 2026 sample covers 7–18 December in Europe/Tallinn. Both language routes read the same entry in `src/data/yearbooks.ts`. Treat the branch, preview URL and its source as public. Keep personal notes and any private catalogue fields out of Git.

## Check the evidence

| Material | Dates in Tallinn | How to check it |
| --- | --- | --- |
| Gallery | 7 December | [First gallery commit](https://github.com/raitnigol/nigol.ee/commit/ce52105a5ea25d72a407d10fc49a250959804a95). The date is when the work appeared on the site. |
| Shelf | 16–18 December | The [public history](https://www.nigol.ee/api/collection-history) had one point at 19:22 on 16 December, observed through 18:12 on 18 December. 129 CDs + 26 vinyl records + 0 mixed sets = 155 copies. |
| Writing | 16 and 18 December | Match each approved path to its original publication time in `src/data/writing.ts`. Edits do not move a post into a different year. |
| Website | 14, 16 and 18 December | Follow the four commit links next to the events. Verify the feature and date against the merged change. |

Keep the exact history points and observation cutoff together. Compare them with the source at review time. Future readings can advance the endpoint's `asOf`. One point gives a total. Multiple points give the net difference between first and last. Neither identifies who bought what. Never recalculate a past edition from today's catalogue.

Draft shelf links open the public collection on www.nigol.ee in the selected language. A preview without Record Room access uses the migration snapshot and has no history feed. Do not copy production credentials to a preview. Published editions use normal relative links.

The two physical releases in `src/data/pohhu.ts` predate this sample. Benakanister and mehkel made *12 LIITRIT* (2024). SKIZØ and Benakanister made *PÄRNU–TARTU* (2025). Credit $.pohhu¥ × 963 Records for funding the physical editions. Only include a release with a verified date, matching year and an approved slug. A release year alone cannot establish a day.

No dated additions, personal discoveries or saved listening summary are available for this edition. Leave missing sections empty in the data. A rolling chart cannot establish an annual ranking. If a dated snapshot is approved later, check the date, artist, title, track ID and period before adding it. The page never polls Spotify or creates a new history.

## Review a draft

1. Build with `npm run build`. Run `YEARBOOK_PREVIEW=1 npm start` locally or use a Vercel Preview deployment. Open `/2026` and `/et/2026`, then each page's `/share.png`. A Vercel production deployment ignores the preview flag.
2. Check both languages on a phone and desktop. Try the art link, collection history, article dates and milestone links. Choose highlights and type a closing note in the preview. **Save choices** downloads a plain text file. Nothing is submitted. Save before switching languages or refreshing.
3. Review the file with Rait. Only transfer approved highlight identifiers and final bilingual copy. Resolve any suggested record against the public catalogue first. The text file is never an automatic import.
4. Run `npm run typecheck`, `npm run lint` and `npm test`. The built-site checks in `quality/run.sh` compare the default server with a preview server, test the editor and verify the share cards.

## Publish and maintain editions

Keep the sample in draft. The first proposed full edition is 2027, subject to actual coverage and approval. For another year, add a dated entry, thin page and card routes for both languages, the English nonce matcher and card tracing paths. Use a new preview to check the actual coverage.

After Rait approves the complete edition, change its status to `published` in a reviewed change. Check that the editor is absent, both canonical URLs, language alternates and cards are correct, and both URLs appear in the sitemap. Test production visibility for the approved year and retain a separate draft case. Earlier published editions link automatically. Drafts never enter the archive or sitemap.

- **Remove a record.** Unpublish the specific copy in Record Room. The yearbook only matches an approved key against a fresh public response. A different copy of the same pressing cannot replace it. The entire identity section disappears if the source cannot be checked. Never fall back to the build snapshot. Saved totals stay intact.
- **Review a record selection.** Only use a dated public event or an explicit personal pick. Store the day, kind and `copyKey` of the public copy ID. A digest is linkable to a known public ID. Keep private identifiers out. Remove the key as well for permanent withdrawal so a relisted copy cannot reappear.
- **Correct a mistake.** Record the source, reason and date in the change. Correct the frozen evidence only when it was wrong at capture. Review both languages and the card. Remove references in prose, highlights and milestones too. Remove any withdrawn artwork from the gallery, edition and tracing list. Recheck the pages and images after deployment. Third parties may still hold older shared images.
