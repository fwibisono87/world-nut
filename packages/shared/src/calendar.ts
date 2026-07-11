export type Precision = "year" | "month" | "day" | "exact";

export type GregorianNativeDate = {
  year: number;
  month?: number;
  day?: number;
};

export type CustomNativeDate = {
  year: number;
  [part: string]: number | undefined;
};

export type NativeDate = GregorianNativeDate | CustomNativeDate;

export type CalendarSubdivision = {
  name: string;
  count: number;
  names?: string[];
};

export type CalendarEra = {
  name: string;
  startYear: number;
  endYear: number | null;
};

export type CalendarSystem = {
  id?: string;
  name: string;
  kind: "gregorian" | "custom";
  config?: {
    epochLabel?: string;
    subdivisions?: CalendarSubdivision[];
    eras?: CalendarEra[];
    yearZeroAllowed?: boolean;
  };
};

export type SortRange = {
  start: bigint;
  end: bigint;
};

export function validateNative(native: NativeDate, precision: Precision, system: CalendarSystem): string | null {
  if (system.kind === "gregorian") {
    const g = native as GregorianNativeDate;
    if (precision !== "year" && g.month != null && (g.month < 1 || g.month > 12)) return "month must be 1-12";
    if (precision === "day" || precision === "exact") {
      if (g.day != null) {
        if (g.month == null) return "day requires month";
        const max = daysInMonth(g.year, g.month);
        if (g.day < 1 || g.day > max) return `day must be 1-${max}`;
      }
    }
    return null;
  }

  const subs = system.config?.subdivisions ?? [];
  const subByPrecision: Record<string, number> = { year: 0, month: 1, day: subs.length, exact: subs.length };
  const maxDepth = subByPrecision[precision] ?? subs.length;
  for (let i = 0; i < maxDepth; i++) {
    const sub = subs[i];
    const raw = (native as CustomNativeDate)[sub.name];
    if (raw != null && (raw < 1 || raw > sub.count)) return `${sub.name} must be 1-${sub.count}`;
  }
  return null;
}

const dayMs = 86_400_000;

export function toSortKey(native: NativeDate, system: CalendarSystem, precision: Precision): SortRange {
  if (system.kind === "gregorian") {
    return gregorianSort(native as GregorianNativeDate, precision);
  }

  return customSort(native as CustomNativeDate, system, precision);
}

export function formatDate(native: NativeDate, system: CalendarSystem, precision: Precision): string {
  if (system.kind === "gregorian") {
    return formatGregorian(native as GregorianNativeDate, precision);
  }

  return formatCustom(native as CustomNativeDate, system, precision);
}

function gregorianSort(native: GregorianNativeDate, precision: Precision): SortRange {
  const month = native.month ?? 1;
  const day = native.day ?? 1;
  const start = dateOrdinal(native.year, month, day);

  if (precision === "year") {
    return { start: dateOrdinal(native.year, 1, 1), end: dateOrdinal(native.year, 12, 31) };
  }

  if (precision === "month") {
    return {
      start: dateOrdinal(native.year, month, 1),
      end: dateOrdinal(native.year, month, daysInMonth(native.year, month)),
    };
  }

  return { start, end: start };
}

function dateOrdinal(year: number, month: number, day: number): bigint {
  return BigInt(Math.floor(Date.UTC(year, month - 1, day) / dayMs));
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatGregorian(native: GregorianNativeDate, precision: Precision): string {
  if (precision === "year") return String(native.year);

  const month = native.month ?? 1;
  const monthName = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, month - 1, 1)),
  );

  if (precision === "month") return `${monthName} ${native.year}`;

  return `${native.day ?? 1} ${monthName} ${native.year}`;
}

function customSort(native: CustomNativeDate, system: CalendarSystem, precision: Precision): SortRange {
  const subdivisions = system.config?.subdivisions ?? [];
  const ticksPerYear = subdivisions.reduce((total, part) => total * BigInt(part.count), 1n);
  const start = customOrdinal(native, subdivisions, false);

  if (precision === "year") {
    return { start: BigInt(native.year) * ticksPerYear, end: BigInt(native.year + 1) * ticksPerYear - 1n };
  }

  if (precision === "month" && subdivisions.length > 0) {
    const first = subdivisions[0];
    const value = Number(native[first.name] ?? 1);
    const startOfPart = customOrdinal({ ...native, [first.name]: value }, subdivisions.slice(0, 1), false);
    const ticksPerPart = subdivisions.slice(1).reduce((total, part) => total * BigInt(part.count), 1n);
    return { start: startOfPart * ticksPerPart, end: startOfPart * ticksPerPart + ticksPerPart - 1n };
  }

  const end = customOrdinal(native, subdivisions, precision === "day" || precision === "exact");
  return { start, end };
}

function customOrdinal(native: CustomNativeDate, subdivisions: CalendarSubdivision[], exact: boolean): bigint {
  let result = BigInt(native.year);
  for (const part of subdivisions) {
    const fallback = exact ? 1 : 1;
    const value = Number(native[part.name] ?? fallback);
    result = result * BigInt(part.count) + BigInt(value - 1);
  }
  return result;
}

function formatCustom(native: CustomNativeDate, system: CalendarSystem, precision: Precision): string {
  const config = system.config ?? {};
  const subdivisions = config.subdivisions ?? [];
  const parts: string[] = [];

  if (precision !== "year") {
    for (const subdivision of subdivisions) {
      const raw = native[subdivision.name];
      if (!raw) continue;
      const named = subdivision.names?.[raw - 1];
      parts.push(named ?? `${raw} ${subdivision.name}`);
    }
  }

  parts.push(`${native.year}${config.epochLabel ? ` ${config.epochLabel}` : ""}`);

  const era = config.eras?.find((candidate) => {
    const afterStart = native.year >= candidate.startYear;
    const beforeEnd = candidate.endYear === null || native.year <= candidate.endYear;
    return afterStart && beforeEnd;
  });

  return era ? `${parts.join(", ")} · ${era.name}` : parts.join(", ");
}
