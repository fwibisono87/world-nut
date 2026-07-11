import { describe, expect, test } from "bun:test";
import { formatDate, toSortKey, validateNative, type CalendarSystem } from "./calendar";

describe("calendar functions", () => {
  test("formats Gregorian dates by precision", () => {
    const calendar: CalendarSystem = { name: "Gregorian", kind: "gregorian" };

    expect(formatDate({ year: 3019 }, calendar, "year")).toBe("3019");
    expect(formatDate({ year: 3019, month: 3 }, calendar, "month")).toBe("March 3019");
    expect(formatDate({ year: 3019, month: 3, day: 25 }, calendar, "day")).toBe("25 March 3019");
  });

  test("spans Gregorian years", () => {
    const calendar: CalendarSystem = { name: "Gregorian", kind: "gregorian" };
    const range = toSortKey({ year: 2026 }, calendar, "year");

    expect(range.end > range.start).toBe(true);
  });

  test("sorts and formats fixed-length custom calendars", () => {
    const calendar: CalendarSystem = {
      name: "Ages",
      kind: "custom",
      config: {
        epochLabel: "AF",
        subdivisions: [
          { name: "month", count: 12, names: ["Frostwane", "Rainmoot", "Highmoon"] },
          { name: "day", count: 30 },
        ],
        eras: [{ name: "Third Age", startYear: 2000, endYear: null }],
      },
    };

    const first = toSortKey({ year: 3019, month: 1, day: 1 }, calendar, "day");
    const second = toSortKey({ year: 3019, month: 3, day: 25 }, calendar, "day");

    expect(second.start > first.start).toBe(true);
    expect(formatDate({ year: 3019, month: 3, day: 25 }, calendar, "day")).toBe(
      "Highmoon, 25 day, 3019 AF · Third Age",
    );
  });
});

describe("validateNative", () => {
  const gregorian: CalendarSystem = { name: "Gregorian", kind: "gregorian" };
  const custom: CalendarSystem = {
    name: "Ages",
    kind: "custom",
    config: {
      subdivisions: [
        { name: "month", count: 12 },
        { name: "day", count: 30 },
      ],
    },
  };

  test("accepts valid Gregorian dates", () => {
    expect(validateNative({ year: 2026 }, "year", gregorian)).toBeNull();
    expect(validateNative({ year: 2026, month: 6 }, "month", gregorian)).toBeNull();
    expect(validateNative({ year: 2026, month: 6, day: 24 }, "day", gregorian)).toBeNull();
  });

  test("rejects invalid Gregorian month", () => {
    expect(validateNative({ year: 2026, month: 13 }, "month", gregorian)).toBe("month must be 1-12");
    expect(validateNative({ year: 2026, month: 0 }, "month", gregorian)).toBe("month must be 1-12");
  });

  test("rejects invalid Gregorian day", () => {
    expect(validateNative({ year: 2026, month: 2, day: 30 }, "day", gregorian)).toBe("day must be 1-28");
    expect(validateNative({ year: 2026, month: 6, day: 0 }, "day", gregorian)).toBe("day must be 1-30");
  });

  test("rejects day without month", () => {
    expect(validateNative({ year: 2026, day: 15 }, "day", gregorian)).toBe("day requires month");
  });

  test("accepts valid custom calendar values", () => {
    expect(validateNative({ year: 3019, month: 1, day: 1 }, "day", custom)).toBeNull();
    expect(validateNative({ year: 3019, month: 12, day: 30 }, "day", custom)).toBeNull();
  });

  test("rejects out-of-range custom calendar values", () => {
    expect(validateNative({ year: 3019, month: 13 }, "month", custom)).toBe("month must be 1-12");
    expect(validateNative({ year: 3019, month: 1, day: 31 }, "day", custom)).toBe("day must be 1-30");
  });
});
