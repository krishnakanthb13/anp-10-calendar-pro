/**
 * @file calendar-pro.js
 * @description Calendar Pro — merged calendar-pro.js + calendar-pro-old.js.
 *
 * appOption (in order):
 *   1. Single Month (Peek Viewer)        (old.js, Flatpickr embed)
 *   2. Full Year (Full-Screen Viewer)    (old.js, 12-month embed)
 *   3. Month / Quarter / Year Notes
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
        "1. Single Month (Peek Viewer)": openPeekViewer,
        "2. Full Year (Full-Screen Viewer)": openFullYearViewer,
        "3. Month / Quarter / Year Notes": openMarkdownCalendar,
    },
    insertText: {
        Monthly: insertMonthlyCalendar,
    },
    renderEmbed: (app, ...args) => renderCalendarEmbed(app, ...args),
    onEmbedCall: (app, ...args) => handleEmbedCall(app, ...args),
    validateSettings: (app, settings) =>
        validateStoredSettingsValue(settings?.[SETTING_KEYS.ALL]),
};
