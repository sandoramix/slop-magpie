import { describe, expect, it } from "vitest";
import { dateParts, durationParts, parseDate, parseDuration, parseNumber, todayParts } from "./field-input.ts";

describe("field input", () => {
  it("parses numbers, with a decimal comma, and reports nonsense instead of dropping it", () => {
    expect(parseNumber("12")).toEqual({ ok: true, value: 12 });
    expect(parseNumber(" 3,5 ")).toEqual({ ok: true, value: 3.5 });
    expect(parseNumber("")).toEqual({ ok: true, value: null });
    expect(parseNumber("abc")).toMatchObject({ ok: false });
  });

  it("turns hours and minutes into seconds and back", () => {
    expect(parseDuration("1", "30")).toEqual({ ok: true, value: 5400 });
    expect(parseDuration("", "45")).toEqual({ ok: true, value: 2700 });
    expect(parseDuration("", "")).toEqual({ ok: true, value: null });
    expect(parseDuration("1", "75")).toMatchObject({ ok: false });
    expect(parseDuration("1.5", "0")).toMatchObject({ ok: false });
    expect(durationParts(5400)).toEqual({ hours: "1", minutes: "30" });
    expect(durationParts(2700)).toEqual({ hours: "", minutes: "45" });
    expect(durationParts(null)).toEqual({ hours: "", minutes: "" });
  });

  it("builds an ISO date and rejects partial or impossible ones", () => {
    expect(parseDate("2026", "3", "9")).toEqual({ ok: true, value: "2026-03-09" });
    expect(parseDate("2024", "2", "29")).toEqual({ ok: true, value: "2024-02-29" });
    expect(parseDate("2026", "2", "29")).toMatchObject({ ok: false, error: "That date does not exist" });
    expect(parseDate("2026", "13", "1")).toMatchObject({ ok: false });
    expect(parseDate("2026", "", "")).toMatchObject({ ok: false, error: "Fill in year, month and day" });
    expect(parseDate("26", "1", "1")).toMatchObject({ ok: false });
    expect(parseDate("", "", "")).toEqual({ ok: true, value: null });
    expect(dateParts("2026-03-09")).toEqual({ year: "2026", month: "3", day: "9" });
    expect(dateParts(null)).toEqual({ year: "", month: "", day: "" });
    expect(todayParts(new Date(2026, 11, 15))).toEqual({ year: "2026", month: "12", day: "15" });
  });
});
