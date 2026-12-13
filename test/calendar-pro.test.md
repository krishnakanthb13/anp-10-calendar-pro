# Test Report — Calendar Pro (anp-10-calendar-pro)

| Metric              | Result |
| :------------------ | :----- |
| Total test suites   | 1 ✅   |
| Total tests         | 34     |
| Passed              | 34 ✅  |
| Failed              | 0 ❌   |
| Skipped             | 0 ⚠️   |
| Confidence Score    | 9/10   |
| Regression Coverage | Yes    |

Raw execution output: [`calendar-pro.test.log`](./calendar-pro.test.log) ·
Plaintext summary: [`calendar-pro.test.txt`](./calendar-pro.test.txt)

## Strategy (context analysis)

| Source file                                     | Kind                                                      | Coverage approach                                                                                                                                                                    |
| ----------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `calendar-pro.js` (entry)                       | appOption/renderEmbed/onEmbedCall/validateSettings wiring | Mock-app integration asserts (option order, openers incl. `openEmbed` + plugin-page navigate, section-target fallback)                                                               |
| `lib/utils/dateUtils.js`, `markdownCalendar.js` | Pure                                                      | Direct imports — happy path, ordinals/abbreviations, word-count edges, week numbers, markdown links                                                                                  |
| `lib/utils/settingsUtils.js`                    | Pure                                                      | Direct imports — tag caps/null edges, normalization defaults, JSON validation verdicts                                                                                               |
| `lib/constants/themes.js` + `settings.js`       | Data                                                      | Cycle/wrap checks + **contrast-ratio regression** for all 8 themes                                                                                                                   |
| `lib/calendarApi.js`                            | `app.*` side effects                                      | Factory mock (`createMockApp`, only methods actually called) — settings JSON round-trip, fetch enrichment incl. task/dots gating, confirmation fail-closed                           |
| `lib/features/embedHandlers.js`                 | `app.*` side effects                                      | `onEmbedCall` protocol tests (fetch/draw/navigate/draw-year, seed-cache/cache-snapshot, invalid-date and failure fallbacks)                                                          |
| `lib/features/markdownNotes.js`                 | `app.*` side effects                                      | Choice-prompt flows (month cached note, settings loop → yearly, insertText)                                                                                                          |
| `lib/embedHtml.js`                              | HTML/string builders                                      | String assertions (pinned Flatpickr, scroll-fit CSS, picker/dot hooks, cache/modal hooks) + **jsdom runtime** execution of the year view incl. browser-cache open and Refresh pop-up |

Test types covered: **happy path** (all flows), **edge cases** (null/empty/non-string inputs, invalid JSON, year-boundary months, tag caps), **error handling** (fetch rejection fallback, throwing prompt cancels creation, invalid embed dates), **regression** (below).

## Suite breakdown

- **entry structure — synced appOption order** (3): option order; peek opener; full-screen opener asserts `openEmbed("year")` **plus** navigate to `notes/plugins/<uuid>`; renderEmbed peek/year + `section`/`peekViewer` target fallback.
- **general settings** (8): tag parse caps/null/number edges; normalization defaults; single-JSON load/save (only key written); settings prompt incl. task-dot toggle; JSON validation (valid/broken/non-object); theme cycle wrap; **theme contrast minimums**.
- **pure date/note-name utilities** (4): daily/weekly/monthly parsing; creation-name formats; word counting incl. null/empty/non-string; last-three-months across year boundary; week numbers; markdown table links for both week starts.
- **embed fetch/draw** (6): comparative word counts in `draw`; theme-cycle persistence in the single JSON; `showTaskIndicators: false` skips `getNoteTasks` entirely; open/total task counts reported for hover tooltips; `fetch` stamps cache metadata (`refreshedAt`/`signature`/`year`) echoed by `cache-snapshot`; `seed-cache` populates host state with zero fetching and an identical re-seed is a no-op.
- **single-click navigate/create** (4): existing note navigates without prompting; confirmed creation uses date name + selected tags; declined/cancelled creates nothing; weekly/monthly names.
- **markdown notes prompt** (3): month choice opens cached report note with daily links; Settings choice loops back to a 12-section yearly note; insertText inserts chosen month.
- **refactor hardening** (4): invalid dates never fall back to today; failing fetch returns cached counts; throwing confirmation cancels; `draw-year` returns one year-filtered batch.
- **year view runtime (jsdom)** (2): renders 12 months from a single `draw-year` call — weekends, word dots, task dots, NOW badge, ghost month indexes, summary line, hover word/task-count tooltips; zero per-cell `draw` calls; click **and** keyboard-Enter navigate; year-chip picker jumps years in one click. Plus: a pre-seeded `localStorage` cache opens the view with **zero `fetch` calls** (one `seed-cache`), shows the segmented footer pill with a green same-day freshness dot, and gates Refresh behind the warning pop-up (cancel = no fetch; confirm via the pill's own Refresh button = exactly one fetch, pop-up closes).

## Regression verification

- ✅ Full-screen “does nothing on click” — locked by the openEmbed+navigate assertion.
- ✅ Invalid embed date creating today’s note — locked by the no-today-fallback test.
- ✅ 365 per-cell draw calls — locked by the batched `draw-year` runtime test (asserts 0 `draw` calls).
- ✅ Barely-visible muted/no-jot text — locked by per-theme contrast assertions (muted ≥ 4.5:1, no-jot ≥ 3.0:1, weekend ≥ 4.5:1 vs surface/backgrounds).
- ✅ Peek overflow/clipped CTA — locked by scroll-fit CSS assertions (`100dvh` cap + `overflow-y: auto`).
- ✅ Cache-bypassed reopenings / ungated Refresh — locked by seed-cache no-fetch assertions and the jsdom pop-up test (cancel no-ops, confirm fetches once).

## Known gap (−1 confidence)

The peek view’s Flatpickr runtime is not executed under jsdom (it loads from CDN); its host protocol is covered by `onEmbedCall` unit tests, and the year view’s runtime is fully exercised in jsdom.

## Artifacts

- `test/calendar-pro.test.js` — suite (34 tests)
- `test/calendar-pro.test.log` — raw verbose Jest output
- `test/calendar-pro.test.txt` — plaintext summary
- `test/calendar-pro.test.md` — this report

> Remember to commit the `test/` files — they are the source of truth for verification before bundling.
