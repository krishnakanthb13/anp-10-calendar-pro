# Calendar Pro — Release Notes

## v0.0.11 (2026-12-13)

**Install:** https://www.amplenote.com/plugins/36dwpzEP5QoAcJ6GDeHor1SS · **Watch:** https://youtu.be/9dJ44AANfWM

🚀 First release-notes entry. Versions v0.0.1–v0.0.10 were staged build increments (modular merge, audit fixes, scroll theming, docs) now rolled into this release; this entry describes the release as a whole.

### 🚀 New Features

- **Single Month (Peek Viewer)** — browse your notes by day in a one-month calendar: step months with the chevrons or open the month picker, jump back to Today, and click any day or week number to open it. Missing notes ask before creating, with the exact name and tags shown.
- **Full Year (Full-Screen Viewer)** — all twelve months on one screen: clickable year title with a 12-year picker, Prev/Next/Today, a NOW badge on the current month, summary counts, a floating legend, and keyboard navigation (one Tab stop, arrow keys, Enter/Space).
- **Month / Quarter / Year Notes** — one prompt generates a markdown calendar note for the current month, the last three months (quarter), or the year, linking days that already have notes; reports are kept in dedicated notes tagged `-reports/-calendar-pro` and refreshed in place.
- **Monthly insert** — the `Monthly` insert asks for a month/year and drops that month's linked calendar at the cursor.
- **Indicators** — comparative word-count dots (top-left), task dots (bottom-left; blue = open tasks, green = all done), hover tooltips with exact word/task counts, and optional weekend highlighting; word dots and task indicators toggle independently, and turned-off data is never fetched.

### ⚡ Improvements

- **Instant reopening** — calendars remember fetched note metadata in the browser, so reopening and month/year navigation need no refetch; the footer pill's dot is green when the cache was refreshed today and red when it is older, with the refresh time shown beside it.
- **Refresh on purpose** — Refresh (topbar or footer pill) first explains that re-fetching may take a few moments depending on matching-note count and device/connection speed, then reloads everything once.
- **Eight themes** — four light and four dark palettes cycled from one button, shared by both viewers, with readable contrast floors in every theme and a scrollbar that follows the theme in both viewers.
- **Week-year correctness** — December 29, 2025 correctly opens "Week 1 of 2026", and January rows can resolve the previous year's week 52/53; weekly data covers all years so boundary rows resolve without refetching.

### 🐛 Bug Fixes

- Week numbers now use a generic calculation that is correct for all seven first-day-of-week settings (the Sunday-start case previously overflowed the stack).
- Markdown calendar rows label each week from the row's own dates (no duplicated second-row weeks).
- Notes merely containing month-like words ("Marketing plan…", "Marathon…") or multiple dates no longer masquerade as daily notes.
- Changing only tags now correctly invalidates the cached data instead of showing stale notes.
- Deleted or stale report notes self-heal by name and tag instead of failing forever; temporary pre-sync note IDs are never persisted.
- Report generation errors surface as alerts instead of failing silently, and a settings change made in the same session is used immediately.
- Invalid calendar dates typed or passed in (e.g. February 30) are rejected instead of rolling into a neighbouring month.
- The full-screen view's scrollbar is themed like the peek viewer's (thin, theme-coloured, dark-aware) instead of showing the default system scrollbar.

### 📚 Documentation

- README rewritten as a complete manual: installation with the plugin-note metadata table, all three views, indicators, browser cache & Refresh behaviour, week-year notes, themes, and the full configuration reference with defaults.
- Architecture (`CODE_DOCUMENTATION.md`), design rationale (`DESIGN_PHILOSOPHY.md`), security audits (`SECURITY.md`), and the full 28-finding audit record (`ds.md`) kept in sync with the code.
- JSDoc completed across the entry point and every `lib/` module function.

### 🏗️ Infrastructure & Maintenance

- Modular `lib/` layout (constants, pure date/markdown/settings utilities, host API/state, embed builders, features) bundled to a single distribution file with `node esbuild.js 10`.
- 53-test Jest suite covering the host protocol, browser-cache seeding, week math for every start day, settings validation, and both embed UIs; ESLint clean with zero warnings.
- GPLv3 license file added; plugin packaged for release under `krishnakanthb13/anp-10-calendar-pro`.
