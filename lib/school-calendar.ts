/**
 * Calendar supplied by the school (academic-calendar-1448-term-2.pdf).
 * Dates are Saudi local dates (YYYY-MM-DD), bounds inclusive.
 * The existing first-term attendance behavior and data are deliberately untouched.
 * No database reads, subscriptions, writes or scheduled jobs are required.
 */
export const CALENDAR_EFFECTIVE_FROM = "2027-01-08";
export const TERM_TWO_START = "2027-01-17";
export const TERM_TWO_END = "2027-06-24";
export const TERM_TWO_HOLIDAYS = [
  { from: "2027-01-08", to: "2027-01-16", label: "إجازة منتصف العام الدراسي" },
  { from: "2027-02-19", to: "2027-02-22", label: "إجازة يوم التأسيس" },
  { from: "2027-02-26", to: "2027-03-13", label: "إجازة عيد الفطر" },
  { from: "2027-05-07", to: "2027-05-22", label: "إجازة عيد الأضحى" },
] as const;

export function riyadhCalendarDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh", calendar: "gregory", numberingSystem: "latn",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function calendarApplies(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= CALENDAR_EFFECTIVE_FROM;
}

/** Empty string = allowed by the new calendar (or legacy first-term date). */
export function schoolClosureReason(date: string): string {
  if (!calendarApplies(date)) return "";
  const parsed = new Date(date + "T12:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return "تاريخ غير صالح";
  if (date > TERM_TWO_END) return "انتهى العام الدراسي؛ لم يُعتمد تقويم العام التالي بعد";
  const holiday = TERM_TWO_HOLIDAYS.find(period => date >= period.from && date <= period.to);
  if (holiday) return holiday.label;
  const day = parsed.getUTCDay();
  return day === 5 || day === 6 ? "إجازة نهاية الأسبوع" : "";
}

/** Only new-calendar dates are additionally checked against the Saudi current date. */
export function schoolAttendanceLockReason(date: string, today = riyadhCalendarDate()): string {
  return schoolClosureReason(date) || (calendarApplies(date) && date > today ? "لم يبدأ اليوم الدراسي بعد" : "");
}
