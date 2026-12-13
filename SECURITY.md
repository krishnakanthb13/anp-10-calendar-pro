# Security Audit — Calendar Pro (re-audit after refactor/prettify pass 2)
**Date**: 2026-12-13
**Auditor**: Agent

## Summary
| Severity  | Count |
|-----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning  | 0 |
| 🟢 Passed   | 10 |

Scope: `calendar-pro.js`, `lib/**`, `build/calendar-pro.compiled.js` —
re-scanned after the UI revamp, month/year pickers, single-settings
consolidation, and task-tick setting. No Critical or Warning findings;
no code changes required.

**Post-audit integrity hardening (same day, after the full code audit):**
- The embed browser cache is now namespaced by the installed plugin UUID
  (`calendarPro.cache.v2:<pluginUUID>`) and the host rejects `seed-cache`
  payloads whose settings signature does not match its current settings, so
  one Amplenote account cannot seed another account's calendar in the same
  browser profile.
- Cached jot arrays are shape-checked on seed; entries without a UUID or with
  a temporary `local-` UUID (which changes after sync) are dropped. Report-note
  UUIDs now live in a separate `Calendar Pro Report Notes` setting, are never
  persisted while `local-` prefixed, and stale/deleted UUIDs self-heal by
  exact name + report tag.
- Invalid ISO-like dates (`2026-02-30`, `2026-13-01`) are rejected instead of
  rolling into another day; locale-dependent date strings are no longer
  parsed. Note creation still requires an explicit `true` confirmation.

## Findings

### 🔴 Critical
- None.

### 🟡 Warning
- None outstanding. (Google Fonts CSS for Material Symbols remains a remote
  stylesheet by design — icon font only, no script execution; accepted.
  Flatpickr remains pinned at 4.6.13 for JS and CSS.)

### 🟢 Passed
- No hardcoded secrets found (credential-pattern scan: 0 hits across 14
  source files; the only "token" matches are the month-token parameter in
  `lib/utils/dateUtils.js`).
- No `eval(`, `new Function`, `document.write`, `innerHTML`, `outerHTML`, or
  `insertAdjacentHTML` in source or bundle (only mentions are prose in this
  file).
- All embed HTML interpolations remain hardened: `escapeHtml` for theme
  names in text/`title` attributes, `scriptSafeJson` for config JSON inlined
  into `<script>`, hex-whitelist `sanitizeCssColor` for theme CSS variables
  (`lib/embedHtml.js`).
- New picker/tag UI flows user data only through safe sinks: tag chips,
  jot counts, month/year labels, and summaries are built with
  `textContent`/`createTextNode`; user-selected tags reach only Amplenote
  APIs (filter/create), never HTML.
- Single JSON setting (`Calendar Pro Settings`) parses fail-safe to defaults
  and every field is whitelist-normalized (incl. the newer
  `showTaskIndicators` boolean); merges use object spread (no prototype
  pollution path).
- Note creation remains fail-closed behind the confirmation prompt.
- Navigation targets are only `amplenote.com` note/plugin URLs built from
  app-returned UUIDs (`app.context.pluginUUID`, note handles) — no
  user-supplied URLs are opened.
- Browser-cache payloads are untrusted input: they are namespaced per plugin,
  signature-validated by the host, shape-checked, and rendered only via
  `textContent`/`title` (no HTML parsing). Temporary `local-` UUIDs are never
  persisted.
- Dependencies: `npm audit` at repo root reports 0 critical / 0 high
  (19 moderate, dev tooling only); the plugin bundle ships zero npm runtime
  dependencies. Remote runtime loads are limited to the pinned Flatpickr
  4.6.13 JS/CSS and the Material Symbols font CSS.

---

# Security Audit — Calendar Pro (follow-up: warnings fixed)
**Date**: 2026-12-13
**Auditor**: Agent

## Summary
| Severity  | Count |
|-----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning  | 0 |
| 🟢 Passed   | 10 |

## Resolved warnings (from the audit below)
- **Unpinned Flatpickr CDN — FIXED.** `lib/embedHtml.js` now loads
  `https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.js` and
  the matching pinned CSS (both endpoints verified HTTP 200 at fix time).
  No unpinned `npm/flatpickr` URL remains in source or bundle.
- **Unescaped interpolation — FIXED.** Theme names are interpolated via
  `escapeHtml(...)` (HTML text + `title` attribute), inlined JSON via
  `scriptSafeJson(...)` (`<`, `>`, `&` unicode-escaped so `</script>`
  breakout is impossible), and theme CSS values via `sanitizeCssColor(...)`
  (hex-color whitelist, non-matching values dropped to a safe default;
  variable names restricted to `--cal-*`). All sinks are hardened even
  though values were already internal constants.

## Findings

### 🔴 Critical
- None.

### 🟡 Warning
- None outstanding. (Google Fonts CSS for Material Symbols remains a remote
  stylesheet by design — icon font only, no script execution; accepted.)

### 🟢 Passed
- All 8 checks from the original audit below still pass (no secrets, no
  `eval`/`innerHTML`-family sinks in source or bundle, DOM built via
  `textContent`/`createTextNode`, fail-safe settings parsing, fail-closed
  note creation, Amplenote-only navigation URLs, 0 critical/high npm audit).
- Both previously open warnings are now fixed and verified in the rebuilt
  bundle (pinned URLs + escaping helpers present; no unpinned CDN URL).

---

# Security Audit — Calendar Pro (original)
**Date**: 2026-12-13
**Auditor**: Agent

## Summary
| Severity  | Count |
|-----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning  | 2 |
| 🟢 Passed   | 8 |

Scope: `calendar-pro.js`, `lib/**`, `build/calendar-pro.compiled.js`.
No Critical findings — no code changes were required. Warnings are flagged
for user decision only (not auto-fixed, per audit policy).

## Findings

### 🔴 Critical
- None.

### 🟡 Warning
- **Unpinned remote script loading** — `lib/embedHtml.js` lines 421–422 load
  `https://cdn.jsdelivr.net/npm/flatpickr` (unpinned = latest) and its CSS at
  runtime in the peek embed; line 23 loads Material Symbols CSS from Google
  Fonts. The Flatpickr JS executes inside the embed iframe, which has access
  to the `window.callAmplenotePlugin` host bridge — a compromised/moved CDN
  build would gain that access. Recommendation (user decision): pin a
  Flatpickr version (e.g. `flatpickr@4.6.13`) for reproducibility. SRI is not
  practical with the dynamic script loader used.
- **Unescaped interpolation of internal constants into HTML/`<style>`/`<script>`**
  — `lib/embedHtml.js` lines 43–46 (`themeRootCss`), 245 and 477
  (`${theme.name}` in HTML text / `title` attribute), 250–251 and 484–485
  (`buildConfigJson(...)` / `JSON.stringify(MONTH_NAMES)` inlined into a
  `<script>` block). Currently safe: every interpolated value comes from the
  internal `CALENDAR_THEMES` constants or normalized numeric/boolean settings
  — no user-controlled data reaches these sinks. Fragile only if theme names
  ever become user-customizable; at that point, escape for HTML/attribute
  contexts and make the inlined JSON `</script>`-safe.

### 🟢 Passed
- No hardcoded secrets found (credential-pattern scan: 0 hits; the only
  "token" matches are the month-token parameter name in
  `lib/utils/dateUtils.js`).
- No `eval(`, `new Function`, `document.write`, `innerHTML`, `outerHTML`, or
  `insertAdjacentHTML` anywhere in source or bundle.
- Embed DOM is built exclusively with `createElement` + `textContent` /
  `createTextNode` (17 sites in `lib/embedHtml.js`) — dynamic data is never
  parsed as HTML.
- Markdown generation (`lib/features/markdownNotes.js`,
  `lib/utils/markdownCalendar.js`) embeds only internal month names, parsed
  day digits, and Amplenote-generated note UUIDs; note titles/contents are
  never inserted as HTML (word counts are numeric only).
- Single JSON setting (`Calendar Pro Settings`) parses fail-safe to defaults
  and every field is whitelist-normalized (fdow clamped 1–7, tags trimmed and
  capped at 10, booleans parsed by whitelist, theme index modulo); merges use
  object spread, so a tampered stored object cannot pollute prototypes.
- Note creation is fail-closed: creation only follows user confirmation in
  `confirmCreateNote`, and prompt failures cancel instead of creating.
- Navigation targets are only `https://www.amplenote.com/notes/<uuid>` with
  app-returned UUIDs — no user-supplied URLs are opened.
- Dependencies: `npm audit` at repo root reports 0 critical / 0 high
  (19 moderate, all in dev tooling); this plugin ships zero npm runtime
  dependencies (standalone bundle).
