/**
 * @file calendar-pro.js
 * @description Calendar Pro — merged calendar-pro.js + calendar-pro-old.js.
 *
 * appOption (in order):
 *   Single Month (Peek Viewer)        (old.js, Flatpickr embed)
 *   Full Year (Full-Screen Viewer)    (old.js, 12-month embed)
 *   Month / Quarter / Year Notes
 *      (calendar-pro.js markdown notes; one prompt also offers Settings)
 * All three share one general-settings object (start day, up to 10 tags,
 * weekend highlight, word-count dots, cycling theme) — see lib/.
 */
import {
    openFullYearViewer,
    openPeekViewer,
    handleEmbedCall,
    renderCalendarEmbed,
} from "./lib/features/embedHandlers.js";
import {
    insertMonthlyCalendar,
    openMarkdownCalendar,
} from "./lib/features/markdownNotes.js";
import { SETTING_KEYS } from "./lib/constants/settings.js";
import { validateStoredSettingsValue } from "./lib/utils/settingsUtils.js";

/**
 * Amplenote plugin definition for Calendar Pro.
 * @type {object}
 */
export default {
    appOption: {
        "Single Month (Peek Viewer)": openPeekViewer,
        "Full Year (Full-Screen Viewer)": openFullYearViewer,
        "Month / Quarter / Year Notes": openMarkdownCalendar,
    },
    insertText: {
        Monthly: insertMonthlyCalendar,
    },
    /**
     * Builds the peek or full-year embed HTML document.
     * @param {object} app - Amplenote app handle.
     * @param {...*} args - Host render args (view target / seed data).
     * @returns {string} Complete HTML document for the embed iframe.
     */
    renderEmbed: (app, ...args) => renderCalendarEmbed(app, ...args),
    /**
     * Handles embed -> host calls (fetch, draw, navigate, seed-cache, ...).
     * @param {object} app - Amplenote app handle.
     * @param {...*} args - Call type plus embed-supplied arguments.
     * @returns {Promise<*>} JSON-serializable result for the embed.
     */
    onEmbedCall: (app, ...args) => handleEmbedCall(app, ...args),
    /**
     * Validates the single stored settings value before the host saves it.
     * @param {object} app - Amplenote app handle.
     * @param {object} settings - Candidate settings map (host-supplied).
     * @returns {string[]|null} Error verdicts, or null when valid (host falsy contract).
     */
    validateSettings: (app, settings) =>
        validateStoredSettingsValue(settings?.[SETTING_KEYS.ALL]),
};
