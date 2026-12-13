# Calendar Pro — Code Audit & Resolution (`ds.md`)

**Plugin:** `anp-10-calendar-pro`
**Audit date:** 2026-12-13
**Status:** ✅ **All 28 findings addressed** — 26 fixed, 2 mitigated with documented residuals (M5 lazy enrichment, L11 embed-string duplication). Breakdown: 1 Critical · 7 High · 9 Medium · 11 Low.
**Baseline before fixes:** 34/34 tests passing.
**After fixes:** **53/53 tests passing**, ESLint clean (`--max-warnings=0`), bundle rebuilt (`node esbuild.js 10`).

**Scope:** `calendar-pro.js`, `lib/**/*.js`, `test/calendar-pro.test.js`, `build/calendar-pro.compiled.js`.
**Method:** full source read, cross-check against `amplenote_references/` API docs, empirical repros (Node + flatpickr 4.6.13 source), then fix + regression tests + docs.

---

## Resolution summary

| ID  | Severity | Status | Resolution |
| --- | -------- | ------ | ---------- |
| C1  | Critical | ✅ Fixed | Replaced the recursive week algorithm with a generic, non-recursive `getWeekInfo(date, fdow) → { week, weekYear }` for all 7 start days; no more `RangeError`. |
| H1  | High     | ✅ Fixed | Markdown calendar now computes each row's week from the row start date; second-row duplication eliminated. |
| H2  | High     | ✅ Fixed | Weekly notes use `weekYear` everywhere (state key, note name, navigation); embeds pass the row date; all-year weekly/monthly data + adjacent week-years in `draw-year`. |
| H3  | High     | ✅ Fixed | `applySettings` now updates `CFG.tagsString`, so tag-only changes invalidate the cache and fetch. |
| H4  | High     | ✅ Fixed | `openCalendarReport` is awaited (errors reach the alert handler); stale/deleted report UUIDs self-heal by name + report tag. |
| H5  | High     | ✅ Fixed | Temporary `local-` UUIDs are never persisted (report cache, browser cache, seed path); report notes resolve by name/tag. |
| H6  | High     | ✅ Fixed | Report UUIDs moved to a separate `Calendar Pro Report Notes` setting; newly saved settings are threaded into report generation. |
| H7  | High     | ✅ Fixed | Daily names must be complete dates; month-prefixed words (`Marketing`, `Marathon`, `Janitor`) and multi-date titles no longer create phantom jots. |
| M1  | Medium   | ✅ Fixed | ISO dates are range- and round-trip-validated; `2026-02-30`/`2026-13-01` return `null`; locale-dependent fallback removed. |
| M2  | Medium   | ✅ Fixed | Browser cache is v2, all-years, single-shape (`daily`/`weekly`/`monthly`); stale per-year data is structurally impossible. |
| M3  | Medium   | ✅ Fixed | Cache key is namespaced by installed plugin UUID; host validates seed signatures; payloads are shape-checked. |
| M4  | Medium   | ✅ Fixed | `validateSettings` returns `null` when valid (host contract = falsy); only non-empty verdicts are returned. |
| M5  | Medium   | ✅ Mitigated | One tagged-notes fetch (was 3× per tag) + bounded enrichment (8 in flight); lazy per-period enrichment remains a future optimization. |
| M6  | Medium   | ✅ Fixed | Dismissed tasks are excluded from open/total counts; dismissed-only notes read as “no tasks”. |
| M7  | Medium   | ✅ Fixed | `seed-cache` rejects payloads whose signature differs from current settings; entries are sanitized. |
| M8  | Medium   | ✅ Fixed | Creation requires an explicit `true` (`confirmed === true`); `[]`, `0`, `"true"`, `[false]` do not create. |
| M9  | Medium   | ✅ Fixed | `draw-year` fallback receives the parsed date and returns the requested year. |
| L1  | Low      | ✅ Fixed | Generic week calculation is correct for Tuesday–Saturday starts too (previously only Mon/Sun). |
| L2  | Low      | ✅ Fixed | `normalizeMonthName("Sept")` → `September` (plus trailing-period handling). |
| L3  | Low      | ✅ Fixed | `getMonthYearHeader` guards malformed month/year input; `createMonthlyCalendarMarkdown` returns a safe header instead of throwing. |
| L4  | Low      | ✅ Fixed | Settings prompt validates tag syntax and alerts without saving invalid tags; empty tags intentionally still mean the default `daily-jots` filter (documented). |
| L5  | Low      | ✅ Fixed | `saveSettings` spreads the existing object, preserving unknown/forward-compatible fields. |
| L6  | Low      | ✅ Fixed | `countWords` strips front matter, fenced/inline code, HTML tags, images, and link targets. |
| L7  | Low      | ✅ Fixed* | CDN JS/CSS loading now has an 8s timeout + graceful fallback. SRI remains impractical with the dynamic loader (documented). |
| L8  | Low      | ✅ Fixed | Month/year pickers move focus into the panel and restore it on close; year-grid day cells use a roving tabindex with Arrow-key navigation. |
| L9  | Low      | ✅ Fixed | Report generation uses one tagged-notes fetch (`fetchDailyJotMapsForMonths`) instead of 12 × tags calls. |
| L10 | Low      | ✅ Fixed | `promptSettings` reports `updated` for toggle changes (in addition to `changed`/`configured`/`unchanged`/`canceled`). |
| L11 | Low      | ✅ Mitigated | Client/server duplicates are cross-checked in Jest (week info for all 7 start days, word buckets, cache signature); month alternation centralized in `MONTH_TOKEN`. |

\* L7: timeout/fallback implemented; SRI is not feasible with the runtime script loader and remains a documented trade-off.

---

## Verification performed

```powershell
# 1. Full suite
node --experimental-vm-modules node_modules/jest/bin/jest.js anp-10-calendar-pro/test/calendar-pro.test.js --runInBand
#    -> Test Suites: 1 passed · Tests: 53 passed, 53 total

# 2. Lint (zero warnings)
npx eslint anp-10-calendar-pro --ext .js --max-warnings=0
#    -> LINT_OK

# 3. Rebuild shipped bundle
node esbuild.js 10
#    -> [Bundler] Success! Output: anp-10-calendar-pro/build/calendar-pro.compiled.js
```

Additional checks run during the fix:

- **C1 / L1:** scan every date 2014–2036 for all `fdow` 1–7 — no recursion, every week is 1–53; weeks are exactly 7 days (edge partials only at scan boundaries). Monday-start still matches a reference ISO-8601 implementation.
- **H1:** Feb 2026 now renders `CW5, CW6, CW7, CW8, CW9`; Sep 2026 renders `CW36, CW37, CW38, CW39, CW40`.
- **H2:** `getWeekInfo(Dec 29 2025, 1)` → `{ week: 1, weekYear: 2026 }`; `navigate-week` creates `Week 1 of 2026`.
- **H7:** `Marketing plan 3 2026`, `Marathon 4 2026`, `Janitor training 5 2026`, and date-range titles now parse to `[]`.
- **M1:** `2026-02-30`, `2026-13-01`, `2026-00-10` → `null`.
- **M3/M7:** `seed-cache` with a non-matching signature returns `applied: false` and does not mutate host state; `local-` entries are dropped.
- **M5:** 30-note enrichment never exceeds 8 in-flight calls.
- **L11:** client `getWeekInfo`, `getWeekCount`, `wordBucket`, and `calCacheSignature` match the server helpers in JSDOM for all tested start days.

---

## Detailed resolutions

### C1 — Sunday-start stack overflow
- `lib/utils/dateUtils.js`: replaced the recursive `getWeekNumber` with `getWeekInfo(date, fdow)` using a non-recursive “week containing Jan 4 / pivot day + 3” rule; `getWeekNumber`, `getWeekNumberForFdow`, and new `getWeekYearForFdow` delegate to it.
- `lib/embedHtml.js` (`COMMON_EMBED_JS`): mirrored `getWeekInfo`/`getWeekCount` (no recursion).
- Tests: all-start-days boundary scan; client/server cross-check.

### H1 — Markdown week labels
- `lib/utils/markdownCalendar.js`: replaced the incremental reducer with an explicit per-row loop; each row's label is `getWeekInfo(rowStart, fdow).week`, and every row is padded to 7 day cells.
- Tests: Feb/Sep 2026 exact row labels.

### H2 — Week-year boundaries
- `lib/features/embedHandlers.js`: `navigateWeekly`, `draw-week`, and `navigate-week` derive `{week, weekYear}` from the supplied row date; weekly state keys and note names use `weekYear`.
- `lib/embedHtml.js`: peek `drawWeeklyNotes` derives each flatpickr week row's date and passes it (not the first of the month); year view keys week cells by `weekYear` and passes the row date for navigation.
- `lib/calendarApi.js`: `fetchEmbedJots` now fetches all tagged notes once and parses daily + weekly + monthly from the same set (all years).
- `buildYearPatch`: includes adjacent week-years (`year-1`, `year`, `year+1`) so December/January boundary rows resolve; the year summary counts only the displayed year's weekly/monthly notes.
- Tests: Dec 29 2025 `navigate-week` + `draw-week`.

### H3 — Tag-only settings change
- `lib/embedHtml.js`: `applySettings` now assigns `CFG.tagsString = settings.tagsString || ""`.
- Test: JSDOM year view seeded with the old signature; clicking Settings with new tags triggers a `fetch` (not a stale `seed-cache`).

### H4 — Report generation errors + stale UUIDs
- `lib/features/markdownNotes.js`: `return await openCalendarReport(...)` so the existing `try/catch` + `alertSafely` handle failures. `openCalendarReport` retries once after clearing a failed cached UUID.
- `lib/calendarApi.js`: `getOrCreateReportNote` resolves an existing note by exact name + `-reports/-calendar-pro` tag before creating; added `clearReportNoteUUID`.
- Tests: stale-UUID healing and error-surfacing (alert) paths.

### H5 — Temporary `local-` UUIDs
- `lib/calendarApi.js`: `isLocalUuid`; `openOrCreateNote` returns `localUuid` and refuses a falsy UUID; report-note UUIDs are only persisted when non-local.
- `lib/features/embedHandlers.js`: `seedCacheFromPayload` sanitizes arrays (`sanitizeJotArray` drops `local-`/invalid entries).
- `lib/embedHtml.js`: `calSanitizeJotList` drops `local-` entries before caching/seeding.
- Tests: report-note local UUID is not persisted; seed payload local UUID is dropped.

### H6 — Stale `app.settings` read-after-write
- `lib/constants/settings.js`: added `SETTING_KEYS.REPORT_NOTES` (`Calendar Pro Report Notes`).
- `lib/calendarApi.js`: report UUIDs read/write only the separate key; legacy UUID fields in `Calendar Pro Settings` are migrated once. `saveSettings` preserves unknown fields.
- `lib/features/markdownNotes.js`: threads the settings returned by `promptSettings` into report generation instead of re-reading `app.settings`.
- Tests: unknown-field preservation; new tags reach the report fetch; UUIDs stay out of the user-settings object.

### H7 — Phantom daily jots
- `lib/utils/dateUtils.js`: daily names must match complete anchored dates (`Month D, YYYY` or `D Month YYYY`, ordinals/abbreviations accepted); a shared `MONTH_TOKEN` accepts `Sept`. Multi-date titles are rejected.
- Tests: `Marketing`/`Marathon`/`Janitor`/multi-date rejection; `Sept` normalization.

### M1 — Invalid dates
- `lib/features/embedHandlers.js`: strict `YYYY-MM-DD` range + round-trip validation; the locale-dependent `new Date(value)` fallback was removed.
- Tests: invalid roll-over values return `null`.

### M2 / M3 / M7 — Cache integrity
- `lib/embedHtml.js`: cache v2 shape `{version: 2, signature, refreshedAt, maxWordCount, daily, weekly, monthly}`; key `calendarPro.cache.v2[:<pluginUUID>]`; payload sanitization; if the host rejects a seed (signature mismatch) the embed fetches instead.
- `lib/features/embedHandlers.js`: `seedCacheFromPayload(app, payload)` validates the signature and sanitizes entries.
- Tests: tag-change invalidation, v1 cache rejection/migration, stale-signature rejection, namespacing assertion.

### M4 — `validateSettings`
- `lib/utils/settingsUtils.js`: returns `null` when valid; non-empty verdicts otherwise. Tests updated.

### M5 / M6 / L9 — Enrichment and reports
- `lib/calendarApi.js`: `mapWithConcurrency` with `ENRICH_CONCURRENCY = 8`; one tagged-notes fetch per refresh; `fetchDailyJotMapsForMonths` for reports; dismissed tasks excluded from task counts.
- `lib/features/markdownNotes.js`: one fetch for the whole report.
- Tests: concurrency ceiling; dismissed-task totals; single report fetch.

### M8 / M9
- `lib/calendarApi.js`: `confirmCreateNote` returns `confirmed === true`.
- `lib/features/embedHandlers.js`: `embedCallFallback` receives the parsed date; `draw-year` fallback uses the requested year.

### L2 / L3 / L4 / L5 / L6 / L10
- `dateUtils`: `Sept` alias; `countWords` strips front matter/code/HTML/images/link targets.
- `markdownCalendar`: defensive `getMonthYearHeader` + invalid-input guard.
- `settingsUtils` / `calendarApi`: `isValidTag`; prompt rejects invalid tags with an alert; `saveSettings` preserves unknown fields; `SETTINGS_REPORT.UPDATED` added.

### L7 / L8 / L11
- `embedHtml`: `_loadAsset` timeout (8s) for Flatpickr JS/CSS; pickers move focus in/out; year-grid roving tabindex + Arrow-key navigation; exposed client helpers for cross-checks.
- Tests: roving tabindex/arrow movement; picker focus; client/server week/word/signature parity.

---

## Deliberate residuals / notes

1. **M5 lazy enrichment (future work).** Refreshes still enrich every daily note across all years, now with one tagged-notes fetch and at most 8 concurrent per-note calls. A future optimization is to enrich only the visible year/month and cache enrichment per note revision.
2. **L7 SRI.** The runtime script loader has no practical SRI path; the CDN URLs remain pinned and the load has a timeout. Documented in `SECURITY.md`.
3. **L4 empty tag semantics.** Clearing all tags still falls back to `daily-jots` (a deliberate “always filter by at least one tag” choice). Invalid tag text is rejected instead of saved.
4. **L11 embed-string duplication.** The embed is shipped as a string, so `getWeekInfo`, `wordBucket`, and the cache signature remain duplicated. They are now guarded by Jest cross-checks; the month-name alternation is centralized in `MONTH_TOKEN`.
5. **Report-note healing can create a new note** if the old note cannot be resolved by exact name + report tag (e.g. it was renamed or lost its tag). This is intentional: it restores generation rather than failing forever.
6. **Cache namespace uses the installed plugin note UUID**, so reinstalling the plugin starts with a cold cache (one fetch). That is preferred over cross-account contamination.
7. **Legacy cache key** `calendarPro.cache.v1` is ignored; the first open after upgrading performs one fetch and writes a v2 cache.

---

## Files changed

**Source**
- `lib/utils/dateUtils.js` — generic week info, canonical date parsing, `Sept`, `countWords`.
- `lib/utils/markdownCalendar.js` — per-row week labels, malformed-input guard.
- `lib/utils/settingsUtils.js` — `isValidTag`, falsy-on-valid validation.
- `lib/utils/index.js` — new exports.
- `lib/constants/settings.js` — separate report-note key.
- `lib/calendarApi.js` — bounded enrichment, single fetch, dismissed tasks, strict confirmation, report-note UUID separation/healing, `local-` UUID handling, settings preservation, report maps.
- `lib/calendarState.js` — metadata comment (all-years data).
- `lib/features/embedHandlers.js` — strict dates, week-year navigation, seed validation, year fallback, cache-key namespace.
- `lib/features/markdownNotes.js` — awaited reports, settings threading, single report fetch, healing.
- `lib/embedHtml.js` — week info/word bucket mirrors + cross-check hooks, cache v2/namespacing/sanitization, tagsString update, row-date week calls, loader timeout, picker focus, roving tabindex.
- `build/calendar-pro.compiled.js` — rebuilt.

**Tests**
- `test/calendar-pro.test.js` — 34 → **53 tests** (19 new regression tests).
- `test/calendar-pro.test.md`, `.txt`, `.log` — regenerated.

**Docs**
- `README.md` — cache v2/namespacing, week-year behavior, two-settings model, tag validation, 53 tests.
- `CODE_DOCUMENTATION.md` — settings storage, embed protocol, fetch pipeline, cache, views, markdown generation, testing map.
- `DESIGN_PHILOSOPHY.md` — settings separation, bounded enrichment, cache integrity, accessibility.
- `SECURITY.md` — post-audit integrity hardening notes.

---

## Re-verify

```powershell
node --experimental-vm-modules node_modules/jest/bin/jest.js anp-10-calendar-pro/test/calendar-pro.test.js --runInBand
npx eslint anp-10-calendar-pro --ext .js --max-warnings=0
node esbuild.js 10
```
