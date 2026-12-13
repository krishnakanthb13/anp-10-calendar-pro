/**
 * Pure markdown table builder for the Month/Quarter/Year notes
 * (calendar-pro.js `_createMonthlyCalendar` / `_getMonthYearHeader`).
 */
import { getWeekNumberForFdow, parseMonthYear } from "./dateUtils.js";

const MONTH_HEADER_CELLS = [
    "J|A|N",
    "F|E|B",
    "M|A|R",
    "A|P|R",
    "M|A|Y",
    "J|U|N",
    "J|U|L",
    "A|U|G",
    "S|E|P",
    "O|C|T",
    "N|O|V",
    "D|E|C",
];

/**
 * Truncated three-letter month/year header row (e.g. "|-|F|E|B|-|2|6|-|").
 *
 * @param {string} monthYear - "M-YYYY"
 * @returns {string}
 */
export function getMonthYearHeader(monthYear) {
    const [month, year] = String(monthYear).split("-");
    const lastTwoDigits = year.toString().slice(-2);
    const [firstDigit, secondDigit] = lastTwoDigits;
    return `|-|${MONTH_HEADER_CELLS[Number.parseInt(month, 10) - 1]}|-|${firstDigit}|${secondDigit}|-|`;
}

/**
 * Builds the markdown calendar table for one month, linking days that have
 * a daily jot. Week numbers prefix every row ("CW12" by default).
 *
 * @param {Map<string, {uuid:string}>} dailyJots - Map of day-number string → note handle.
 * @param {string} monthYear - "M-YYYY"
 * @param {{ fdow?: number, weekStartsOnMonday?: boolean, prefixWeek?: string }} [options]
 *   `fdow` (1 = Monday … 7 = Sunday from the shared settings) wins when
 *   given; otherwise the legacy Monday/Sunday boolean is used.
 * @returns {string} Markdown table.
 */
export function createMonthlyCalendarMarkdown(
    dailyJots,
    monthYear,
    options = {},
) {
    const { prefixWeek = "CW" } = options;
    const fdow = options.fdow ?? (options.weekStartsOnMonday ? 1 : 7);
    const fdowJs = fdow % 7;
    const [month, year] = parseMonthYear(monthYear);
    const today = new Date(`${month} 1, ${year}`);
    const dayOfWeek = (today.getDay() - fdowJs + 7) % 7;

    const totalDays = new Date(year, today.getMonth() + 1, 0).getDate();
    const daysToPrint = Array.from(" ".repeat(dayOfWeek)).concat(
        Array.from({ length: totalDays }, (_unused, i) => `${i + 1}`),
    );

    let currentWeek;
    if (dayOfWeek > 0) {
        const lastDayPrevWeek = new Date(year, today.getMonth(), 1 - dayOfWeek);
        currentWeek = getWeekNumberForFdow(lastDayPrevWeek, fdow);
    } else {
        currentWeek = getWeekNumberForFdow(today, fdow);
    }

    const reducer = (content, day, index) => {
        let newContent = content;
        if (index % 7 === 0) {
            newContent += `|${prefixWeek}${currentWeek}`;
            if (day !== " ") {
                const nextWeekDate = new Date(
                    year,
                    today.getMonth(),
                    Number.parseInt(day, 10) + 7,
                );
                currentWeek = getWeekNumberForFdow(nextWeekDate, fdow);
            }
        }
        const dayCell =
            dailyJots && dailyJots.has(day)
                ? `[${day}](https://www.amplenote.com/notes/${dailyJots.get(day).uuid})`
                : day;
        newContent += "|" + dayCell;
        if ((index + 1) % 7 === 0) {
            newContent += "|\n";
        }
        return newContent;
    };

    const monFirst = ["M", "T", "W", "T", "F", "S", "S"];
    const shift = (fdow + 6) % 7;
    const weekDays = monFirst.slice(shift).concat(monFirst.slice(0, shift));
    const initialValue = `${getMonthYearHeader(monthYear)}\n|-|-|-|-|-|-|-|-|-|\n|${prefixWeek}#|${weekDays.join("|")}|\n`;
    return daysToPrint.reduce(reducer, initialValue);
}
