// Typed input for custom fields: what the user typed in, and what to say when it is not a value yet.

export type Parsed<T> = { ok: true; value: T | null } | { ok: false; error: string };

const blank = (s: string) => s.trim() === "";

/** `null` for an empty field (clears the value); accepts a decimal comma. */
export function parseNumber(text: string): Parsed<number> {
  if (blank(text)) return { ok: true, value: null };
  const n = Number(text.trim().replace(",", "."));
  return Number.isFinite(n) ? { ok: true, value: n } : { ok: false, error: "Enter a number, like 12 or 3.5" };
}

/** Seconds from hour and minute fields. */
export function parseDuration(hours: string, minutes: string): Parsed<number> {
  if (blank(hours) && blank(minutes)) return { ok: true, value: null };
  const h = blank(hours) ? 0 : Number(hours);
  const m = blank(minutes) ? 0 : Number(minutes);
  if (!Number.isInteger(h) || h < 0 || !Number.isInteger(m) || m < 0) return { ok: false, error: "Use whole numbers for hours and minutes" };
  if (m > 59) return { ok: false, error: "Minutes go up to 59" };
  return { ok: true, value: h * 3600 + m * 60 };
}

export function durationParts(seconds: unknown): { hours: string; minutes: string } {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return { hours: "", minutes: "" };
  const total = Math.round(seconds / 60);
  return { hours: total >= 60 ? String(Math.floor(total / 60)) : "", minutes: String(total % 60) };
}

/** `YYYY-MM-DD` from three fields; partial or impossible dates say what is wrong. */
export function parseDate(year: string, month: string, day: string): Parsed<string> {
  if (blank(year) && blank(month) && blank(day)) return { ok: true, value: null };
  if (blank(year) || blank(month) || blank(day)) return { ok: false, error: "Fill in year, month and day" };
  if (!/^\d{4}$/.test(year.trim())) return { ok: false, error: "The year has four digits" };
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  const date = new Date(Date.UTC(y, m - 1, d));
  const real = Number.isInteger(m) && Number.isInteger(d) && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  if (!real) return { ok: false, error: "That date does not exist" };
  return { ok: true, value: `${String(y)}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
}

export function dateParts(value: unknown): { year: string; month: string; day: string } {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  return match ? { year: match[1] ?? "", month: String(Number(match[2])), day: String(Number(match[3])) } : { year: "", month: "", day: "" };
}

export function todayParts(now = new Date()): { year: string; month: string; day: string } {
  return { year: String(now.getFullYear()), month: String(now.getMonth() + 1), day: String(now.getDate()) };
}
