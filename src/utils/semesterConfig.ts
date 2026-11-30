import { emitAppEvent, getItemSync, setItemSync } from './platformStorage';

const SEMESTER_CONFIG_KEY = 'hey_semester_config_v1';

export interface SemesterConfig {
  /** Default: 2 (Februar) */
  ssStartMonth: number;
  /** Default: 28 (Ende Februar = Beginn SSXX) */
  ssStartDay: number;
  /** Default: 8 (August) */
  wsStartMonth: number;
  /** Default: 31 (Ende August = Beginn WSXX) */
  wsStartDay: number;
  /** 'auto' computes from date + configured cutoffs; 'manual' allows testing any semester transition */
  mode: 'auto' | 'manual';
  /** Active semester override when mode === 'manual' (e.g. 'WS26', 'SS27', 'SS25') */
  manualSemester: string;
}

export const DEFAULT_SEMESTER_CONFIG: SemesterConfig = {
  ssStartMonth: 2,
  ssStartDay: 28,
  wsStartMonth: 8,
  wsStartDay: 31,
  mode: 'auto',
  manualSemester: 'WS26',
};

export const MONTH_NAMES_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

export function loadSemesterConfig(): SemesterConfig {
  try {
    const raw = getItemSync(SEMESTER_CONFIG_KEY);
    if (!raw) return DEFAULT_SEMESTER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SemesterConfig>;
    return {
      ssStartMonth:
        typeof parsed.ssStartMonth === 'number' && parsed.ssStartMonth >= 1 && parsed.ssStartMonth <= 12
          ? parsed.ssStartMonth
          : DEFAULT_SEMESTER_CONFIG.ssStartMonth,
      ssStartDay:
        typeof parsed.ssStartDay === 'number' && parsed.ssStartDay >= 1 && parsed.ssStartDay <= 31
          ? parsed.ssStartDay
          : DEFAULT_SEMESTER_CONFIG.ssStartDay,
      wsStartMonth:
        typeof parsed.wsStartMonth === 'number' && parsed.wsStartMonth >= 1 && parsed.wsStartMonth <= 12
          ? parsed.wsStartMonth
          : DEFAULT_SEMESTER_CONFIG.wsStartMonth,
      wsStartDay:
        typeof parsed.wsStartDay === 'number' && parsed.wsStartDay >= 1 && parsed.wsStartDay <= 31
          ? parsed.wsStartDay
          : DEFAULT_SEMESTER_CONFIG.wsStartDay,
      mode: parsed.mode === 'manual' ? 'manual' : 'auto',
      manualSemester:
        typeof parsed.manualSemester === 'string' && /^(SS|WS)\d{2}$/i.test(parsed.manualSemester.trim())
          ? parsed.manualSemester.trim().toUpperCase()
          : DEFAULT_SEMESTER_CONFIG.manualSemester,
    };
  } catch {
    return DEFAULT_SEMESTER_CONFIG;
  }
}

export function saveSemesterConfig(config: SemesterConfig): void {
  try {
    setItemSync(SEMESTER_CONFIG_KEY, JSON.stringify(config));
    emitAppEvent('hse-semester-config-change');
  } catch {
    // ignore storage errors
  }
}

/**
 * AC 1: Computes the active semester code (`SSXX` or `WSXX`) for a given date
 * based on the user-configurable start dates (Default: End of Feb = SSXX, End of Aug = WSXX).
 */
export function computeSemesterCodeForDate(
  date: Date = new Date(),
  config: SemesterConfig = loadSemesterConfig(),
): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31

  const currentVal = month * 100 + day;
  const ssStartVal = config.ssStartMonth * 100 + config.ssStartDay;
  const wsStartVal = config.wsStartMonth * 100 + config.wsStartDay;

  if (ssStartVal <= wsStartVal) {
    // Standard academic year order: SS starts in spring (e.g. Feb 28), WS starts in late summer (e.g. Aug 31)
    if (currentVal >= ssStartVal && currentVal < wsStartVal) {
      const yy = String(year % 100).padStart(2, '0');
      return `SS${yy}`;
    }
    // Before SS start (Jan / Feb before cutoff) belongs to previous year's Wintersemester
    const wsYear = currentVal < ssStartVal ? year - 1 : year;
    const yy = String(wsYear % 100).padStart(2, '0');
    return `WS${yy}`;
  } else {
    // Inverted custom range fallback
    if (currentVal >= wsStartVal && currentVal < ssStartVal) {
      const yy = String(year % 100).padStart(2, '0');
      return `WS${yy}`;
    }
    const ssYear = currentVal < wsStartVal ? year - 1 : year;
    const yy = String(ssYear % 100).padStart(2, '0');
    return `SS${yy}`;
  }
}

export function getActiveSemesterCode(config: SemesterConfig = loadSemesterConfig()): string {
  if (config.mode === 'manual' && /^(SS|WS)\d{2}$/i.test(config.manualSemester)) {
    return config.manualSemester.toUpperCase();
  }
  return computeSemesterCodeForDate(new Date(), config);
}

/** Formats e.g. 'WS26' -> 'WS 26/27' and 'SS27' -> 'SS 2027' (or short 'SS 27'). */
export function formatSemesterLabel(semCode: string, short = false): string {
  const clean = semCode.trim().toUpperCase();
  const match = clean.match(/^(?<kind>SS|WS)(?<yy>\d{2})$/);
  if (!match || !match.groups) return clean;
  const kind = match.groups.kind;
  const yy = Number(match.groups.yy);
  const yyStr = String(yy).padStart(2, '0');
  if (kind === 'WS') {
    const nextYy = String((yy + 1) % 100).padStart(2, '0');
    return `WS ${yyStr}/${nextYy}`;
  }
  return short ? `SS ${yyStr}` : `SS 20${yyStr}`;
}

/**
 * Formats a full section heading for the Archive tab bundling all archived chats of a semester/year,
 * e.g. 'WS26' -> 'WS 26/27 — Wintersemester 2026/27' and 'SS25' -> 'SS 2025 — Sommersemester 2025'.
 */
export function formatSemesterHeading(semCode: string): string {
  const clean = semCode.trim().toUpperCase();
  const match = clean.match(/^(?<kind>SS|WS)(?<yy>\d{2})$/);
  if (!match || !match.groups) return `Archiv ${clean}`;
  const kind = match.groups.kind;
  const yy = Number(match.groups.yy);
  const yyStr = String(yy).padStart(2, '0');
  if (kind === 'WS') {
    const nextYy = String((yy + 1) % 100).padStart(2, '0');
    return `WS ${yyStr}/${nextYy} — Wintersemester 20${yyStr}/${nextYy}`;
  }
  return `SS 20${yyStr} — Sommersemester 20${yyStr}`;
}

/** Numeric sort key so newer semesters appear above older ones (e.g. WS26 > SS26 > WS25 > SS25). */
export function getSemesterSortKey(semCode: string): number {
  const clean = semCode.trim().toUpperCase();
  const match = clean.match(/^(?<kind>SS|WS)(?<yy>\d{2})$/);
  if (!match || !match.groups) return 0;
  const yy = Number(match.groups.yy);
  const termOrder = match.groups.kind === 'WS' ? 2 : 1;
  return yy * 10 + termOrder;
}
