# Test Report — Calendar Pro (anp-10-calendar-pro)

| Metric              | Result |
| :------------------ | :----- |
| Total test suites   | 1 ✅   |
| Total tests         | 53     |
| Passed              | 53 ✅  |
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
| `lib/utils/dateUtils.js`, `markdownCalendar.js` | Pure                                                      | Direct imports — canonical date names, ordinals/abbreviations/`Sept`, word-count edges, **generic week info for all 7 start days**, per-row markdown week labels                      |
| `lib/utils/settingsUtils.js`                    | Pure                                                      | Direct imports — tag caps/null edges, tag-syntax validation, normalization defaults, falsy-on-valid JSON validation verdicts                                                          |
| `lib/constants/themes.js` + `settings.js`       | Data                                                      | Cycle/wrap checks + **contrast-ratio regression** for all 8 themes                                                                                                                   |
| `lib/calendarApi.js`                            | `app.*` side effects                                      | Factory mock (`createMockApp`, only methods actually called) — settings JSON round-trip + unknown-field preservation, fetch enrichment incl. task/dots gating + dismissed tasks, bounded concurrency, report-note UUID separation/healing, fail-closed confirmation |
| `lib/features/embedHandlers.js`                 | `app.*` side effects                                      | `onEmbedCall` protocol tests (fetch/draw/navigate/draw-year, seed-cache signature/local-UUID rejection, strict invalid-date handling, week-year boundaries, failure fallbacks)         |
| `lib/features/markdownNotes.js`                 | `app.*` side effects                                      | Choice-prompt flows (month report note, settings loop → yearly, single-fetch report generation, stale-settings threading, error surfacing)                                             |
| `lib/embedHtml.js`                              | HTML/string builders                                      | String assertions (pinned Flatpickr, scroll-fit CSS, picker/dot hooks, cache key namespace) + **jsdom runtime** execution of the year view incl. browser-cache v2, tag-change invalidation, v1-cache migration, roving tabindex, `seed-cache` + Refresh pop-up |

Test types covered: **happy path** (all flows), **edge cases** (null/empty/non-string inputs, invalid JSON, invalid ISO dates, year-boundary weeks, all first-day-of-week values, tag caps), **error handling** (fetch rejection fallback, throwing prompt cancels creation, invalid dates never default to today, report generation failures surface), **regression** (below).

## Suite breakdown

- **entry structure — synced appOption order** (3): option order; peek opener; full-screen opener asserts `openEmbed("year")` **plus** navigate to `notes/plugins/<uuid>`; renderEmbed peek/year + `section`/`peekViewer` target fallback.
- **general settings** (8): tag parse caps/null/number edges; normalization defaults; single-JSON load/save (only key written); settings prompt incl. task-dot toggle; JSON validation (valid returns falsy, broken/non-object rejected); theme cycle wrap; **theme contrast minimums**.
- **pure date/note-name utilities** (4): daily/weekly/monthly parsing; creation-name formats; word counting incl. null/empty/non-string; last-three-months across year boundary; week numbers; markdown table links for both week starts.
- **embed fetch/draw** (6): comparative word counts in `draw`; theme-cycle persistence; `showTaskIndicators: false` skips `getNoteTasks`; open/total task counts (dismissed excluded); `fetch` cache metadata echoed by `cache-snapshot`; `seed-cache` populates host state with zero fetching and an identical re-seed is a no-op.
- **single-click navigate/create** (4): existing note navigates without prompting; confirmed creation uses date name + selected tags; declined/cancelled creates nothing; weekly/monthly names (week derived from the row date).
- **markdown notes prompt** (3): month choice opens the cached report note with daily links; Settings choice loops back to a 12-section yearly note; insertText inserts the chosen month.
- **refactor hardening** (4): invalid dates never fall back to today; failing fetch returns cached counts; throwing confirmation cancels; `draw-year` returns one year-filtered batch.
- **year view runtime (jsdom)** (2): renders 12 months from a single `draw-year` call — weekends, word dots, task dots, NOW badge, ghost month indexes, summary line, hover word/task-count tooltips; zero per-cell `draw` calls; click **and** keyboard-Enter navigate; **roving tabindex + Arrow-key focus movement**; year-chip picker jumps years and moves focus into the panel. Plus: a pre-seeded v2 `localStorage` cache opens the view with **zero `fetch` calls** (one `seed-cache`), shows the green same-day freshness dot, and gates Refresh behind the warning pop-up (cancel = no fetch; confirm = exactly one fetch).
- **audit fixes — regressions** (19): week info for all seven start days incl. Dec 28–Jan 3 boundaries; Feb/Sep 2026 per-row markdown labels; weekly **week-year** navigation/drawing (`Week 1 of 2026` from Dec 29 2025); strict ISO date validation (`2026-02-30`/`2026-13-01` rejected); phantom-jot rejection (`Marketing plan 3 2026`, `Marathon 4 2026`, multi-date titles); invalid-tag rejection + `updated` toggle status + unknown-field preservation; explicit-`true` creation confirmation; `seed-cache` stale-signature rejection + local-UUID dropping; report-note local UUID never persisted; stale report UUID healing; report errors surfaced through the alert path; newly saved settings threaded into the report with one tagged-notes fetch; bounded enrichment concurrency (≤ 8 in flight); cache key namespacing by plugin UUID; `countWords` front-matter/code/HTML handling; malformed month/year guard; client/server week-info + cache-signature cross-checks; tag-only settings change invalidates the cache and fetches; v1 cache rejected/migrated via fetch.

## Regression verification

- ✅ Sunday-start stack overflow — locked by the all-start-days boundary test and the client/server week-info cross-check.
- ✅ Markdown second-row week labels — locked by the Feb/Sep 2026 row assertions.
- ✅ Weekly notes crossing the year boundary — locked by the Dec 29 2025 `navigate-week`/`draw-week` tests.
- ✅ Tag-only settings not refreshing jots — locked by the jsdom tag-change fetch test.
- ✅ Report errors swallowed / stale report UUIDs — locked by the healing and error-surfacing tests.
- ✅ Temporary `local-` UUID persistence — locked by the report-note and seed-cache tests.
- ✅ Stale-settings clobbering — locked by the `Calendar Pro Report Notes` separation and settings-threading tests.
- ✅ Phantom daily jots — locked by the canonical-name parser tests.
- ✅ Invalid ISO dates rolling over — locked by the strict-date tests.
- ✅ Cache signature/v1 staleness — locked by the seed-rejection, tag-change, and v1-migration tests.
- ✅ Full-screen “does nothing on click” — locked by the openEmbed+navigate assertion.
- ✅ Invalid embed date creating today’s note — locked by the no-today-fallback test.
- ✅ 365 per-cell draw calls — locked by the batched `draw-year` runtime test.
- ✅ Barely-visible muted/no-jot text — locked by per-theme contrast assertions.
- ✅ Peek overflow/clipped CTA — locked by scroll-fit CSS assertions.
- ✅ Cache-bypassed reopenings / ungated Refresh — locked by seed-cache no-fetch assertions and the jsdom pop-up test.

## Known gap (−1 confidence)

The peek view’s Flatpickr runtime is not executed under jsdom (it loads from CDN); its host protocol is covered by `onEmbedCall` unit tests, the shared week/parse helpers are cross-checked against the jsdom year view, and the year view’s runtime is fully exercised in jsdom.

## Artifacts

- `test/calendar-pro.test.js` — suite (53 tests)
- `test/calendar-pro.test.log` — raw verbose Jest output
- `test/calendar-pro.test.txt` — plaintext summary
- `test/calendar-pro.test.md` — this report

> Remember to commit the `test/` files — they are the source of truth for verification before bundling.
