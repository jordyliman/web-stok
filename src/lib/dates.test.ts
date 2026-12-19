import { describe, expect, it } from "vitest";
import { formatDateId, formatDateTimeId, isIsoDate, todayInJakarta } from "./dates";

describe("todayInJakarta", () => {
  it("uses Jakarta's date, not UTC's", () => {
    // 18:30 UTC on 4 Dec is already 01:30 on 5 Dec in Jakarta (UTC+7).
    expect(todayInJakarta(new Date("2026-12-04T18:30:00Z"))).toBe("2026-12-05");
    expect(todayInJakarta(new Date("2026-12-04T16:59:00Z"))).toBe("2026-12-04");
  });
});

describe("formatDateId", () => {
  it("matches the database format", () => {
    expect(formatDateId("2026-12-05")).toBe("5 Des 2026");
    expect(formatDateId("2027-01-31")).toBe("31 Jan 2027");
  });
});

describe("formatDateTimeId", () => {
  it("shows Jakarta time", () => {
    expect(formatDateTimeId("2026-12-04T18:30:00Z")).toBe("5 Des 2026 01.30");
  });
});

describe("isIsoDate", () => {
  it.each([
    ["2026-12-05", true],
    ["2028-02-29", true],
    ["2026-02-29", false],
    ["2026-13-01", false],
    ["5-12-2026", false],
    ["", false],
  ])("%s -> %s", (value, expected) => {
    expect(isIsoDate(value)).toBe(expected);
  });
});
