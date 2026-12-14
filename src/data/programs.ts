import type { FacultyId } from './faculties';

export type ProgramCode = 'it' | 'wt' | 'ms' | 'mt';

export interface ProgramInfo {
  code: ProgramCode;
  shortName: string;
  chipLabel: string;
  profileLabel: string;
  facultyId: FacultyId;
}

/**
 * Mapping of HS Esslingen 2-letter study-program / faculty abbreviations
 * extracted from positions 5-6 of student user IDs (`[4 letters][2 code][2 digits]`).
 *
 * Add further abbreviations (e.g. `an`, `eg`, `sp`, `sw`, `wi`) here later —
 * the parser, catalog pre-filter, and profile chip will pick them up automatically.
 */
export const PROGRAM_DEFINITIONS: Record<ProgramCode, ProgramInfo> = {
  it: {
    code: 'it',
    shortName: 'Informatik',
    chipLabel: 'IT — Informatik',
    profileLabel: 'Informatik & IT',
    facultyId: 'it',
  },
  wt: {
    code: 'wt',
    shortName: 'Wirtschaft',
    chipLabel: 'WT — Wirtschaft',
    profileLabel: 'Wirtschaft & Technik',
    facultyId: 'wt',
  },
  ms: {
    code: 'ms',
    shortName: 'Maschinen & Systeme',
    chipLabel: 'MS — Maschinen & Systeme',
    profileLabel: 'Maschinen & Systeme',
    facultyId: 'ms',
  },
  mt: {
    code: 'mt',
    shortName: 'Mobilität & Technik',
    chipLabel: 'MT — Mobilität & Technik',
    profileLabel: 'Mobilität & Technik',
    facultyId: 'mt',
  },
};

const STUDENT_PROGRAM_REGEX = /^[a-zA-Z]{4}([a-zA-Z]{2})\d{2}$/;

/**
 * Extracts and resolves the study program from an HS Esslingen user ID
 * (e.g. `jaehit00` -> `it`, `abcdwt01` -> `wt`, `abcdms02` -> `ms`, `abcdmt03` -> `mt`).
 * Returns `null` for 6-letter lecturer IDs or not-yet-configured abbreviations.
 */
export function parseProgramFromUserId(userId?: string): ProgramInfo | null {
  const clean = (userId ?? '').trim();
  const match = clean.match(STUDENT_PROGRAM_REGEX);
  if (!match || !match[1]) return null;
  const code = match[1].toLowerCase();
  if (code in PROGRAM_DEFINITIONS) {
    return PROGRAM_DEFINITIONS[code as ProgramCode];
  }
  return null;
}

/**
 * Checks whether a module belongs to the given detected study program.
 * Prefers explicit `module.programs` tags and falls back to `module.facultyId`
 * for dynamically created or legacy cached modules.
 */
export function moduleMatchesProgram(
  mod: { programs?: string[]; facultyId?: FacultyId },
  program: ProgramInfo,
): boolean {
  if (Array.isArray(mod.programs) && mod.programs.length > 0) {
    return mod.programs.some((p) => p.toLowerCase() === program.code);
  }
  return mod.facultyId === program.facultyId;
}
