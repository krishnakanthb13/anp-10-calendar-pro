# Design Philosophy — Calendar Pro

## Why this plugin exists

Two good calendar ideas grew separately: a Flatpickr embed for _browsing_ notes by date, and generated markdown calendars for _seeing_ a month/quarter/year at a glance inside a note. Users shouldn't have to install, configure, or mentally sync two plugins for one job — "show me my days". Calendar Pro merges them behind **one settings truth** and three entry points, so the peek calendar, the full-year wall, and the generated notes always agree on week start, tags, and theme.

## Core principles

### 1. One user-settings truth; internals kept separate

All user configuration (start day, tags, toggles, theme) lives in one JSON setting, `Calendar Pro Settings`. First rollout means no migration baggage: absent or invalid JSON simply means defaults. Partial saves merge instead of clobbering, so cycling a theme can never silently reset your tags. Report-note UUIDs are the one exception: they live in a separate internal `Calendar Pro Report Notes` setting, because `app.settings` is not guaranteed to reflect a `setSetting` within the same invocation — writing them into the user object could silently roll back settings the user just saved. Simplicity beats archaeology, but correctness beats a tidy schema.

### 2. Click opens; asking creates

The legacy gesture — hold Shift/Ctrl and click to create — was undiscoverable and easy to trigger accidentally. Now every click is the same click: existing notes open instantly; a missing note shows a confirmation naming the exact title and tags before anything is created. Drag of a finger, one decision, no surprises — and if the confirmation itself fails, nothing is created (fail-closed).

### 3. Position is meaning (dots)

Comparative word-count dots sit top-left; task dots sit bottom-left directly beneath them — same left column, same small footprint, same offsets, so the pair reads as one glanceable instrument cluster. Color is reserved for the value it encodes (word-dot hue = relative length vs. the longest fetched note; task-dot hue = open vs. done). Indicators are settings, not decoration: turning one off also stops its data fetching entirely, because invisible work is still cost.

### 4. Comparative, not raw

A word-count dot means nothing alone; it means something against the longest note in view. Buckets are relative to the fetched maximum, with the exact count on hover — the calendar becomes a heatmap of effort without a single number printed on the day cells.

### 5. Bento calm, executive summary

The full-year view is a wall of soft cards under a summary header (year + counts), not a dense spreadsheet. The peek view is a single app card: brand topbar, month navigation (with the Monthly action reduced to a compact icon beside the selector — one glyph, the tooltip carries the words), calendar, tags/jot-count pill, a two-line hint, and a segmented cache footer pill. Chrome earns its pixels or it shrinks. Micro-interactions are fast and transform-only (150 ms hovers, press states) — tactile, never layout-shifting. Sticky glass bars and a floating legend keep orientation without stealing space.

### 6. Custom navigation over borrowed chrome

Flatpickr's built-in month dropdown/year input was replaced with purpose-built selection in both views: a month grid picker (peek) and a year-chip strip (full year). Stepping one month at a time to reach a month three years away is friction the design refuses to accept; every jump is one click, with today/current always visible as anchors.

### 7. Readable by default, in every theme

Eight themes (4 light, 4 dark) share one token system, and muted text is held to a ≥ 4.5:1 contrast floor, de-emphasized days to ≥ 3:1 — "barely visible" is treated as a bug class, locked in by a contrast regression test. Focus rings, keyboard activation on every clickable cell, a roving tabindex in the year grid (one tab stop, arrow keys move), pickers that move focus into their panel, ARIA labels, and `prefers-reduced-motion` support are part of the design, not polish afterthoughts.

### 8. Fast by default

One batched `draw-year` call instead of ~365 per-cell round-trips; Map-indexed jot lookups instead of linear scans; one tagged-notes fetch that is parsed into daily/weekly/monthly jots; bounded-concurrency enrichment (8 in flight) instead of an unbounded burst; one fetch for a whole markdown report instead of one per month; settings read once per host call. The calendar should feel instant even with thousands of daily notes behind the tags.

### 9. Safe by default

Pinned third-party code, escaped interpolation, text-only DOM construction, and host fallbacks that keep the views alive when a call fails. Beauty that depends on fragile assumptions is just deferred breakage.

### 10. Cached in the browser, refreshed on purpose

Reopening a calendar should never wait on the network: fetched jot metadata is cached in the browser (localStorage) and the host is re-seeded from it, so open/close and month/year navigation are instant. The v2 cache holds all years at once, is namespaced by the installed plugin so one account cannot seed another, and is accepted by the host only when its settings signature matches; otherwise the embed fetches fresh data. Freshness is explicit, not assumed — the footer pill's dot is green only for a same-day cache and red once it's older — and a real re-fetch happens only when the user presses Refresh (behind a pop-up that sets expectations about the wait) or when settings invalidate the cache. Stale-by-default is avoided; stale-by-choice is a feature.

## Trade-offs (deliberate)

- **Peek shell scrolls internally if the panel is short** rather than shrinking the calendar into illegibility — fits the Peek box by default, scrolls gracefully below it.
- **Word dots default off** (opt-in): they require fetching every note's content. **Task dots default on**: the legacy calendar always showed task state, and the fetch is the cheaper of the two.
- **Current month/quarter/year only** for generated markdown notes (plus `insertText` month/year choice): the generated note is a "where am I" snapshot, not an archive browser — browsing history is what the interactive views are for.

## Non-goals

Editing note contents from the calendar, drag-and-drop rescheduling, external calendar sync, and per-user/shared configuration. Calendar Pro shows and opens; Amplenote edits.
