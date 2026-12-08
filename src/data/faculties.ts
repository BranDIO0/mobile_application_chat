export type FacultyId = 'an' | 'eg' | 'ms' | 'mt' | 'wt' | 'it' | 'sp';

export interface FacultyDef {
  id: FacultyId;
  name: string;
  shortName: string;
  accent: string;
  bg: string;
}

export const DEFAULT_FACULTY_ID: FacultyId = 'it';

/**
 * The 7 official faculties of Hochschule Esslingen.
 */
export const FACULTIES: readonly FacultyDef[] = [
  {
    id: 'an',
    name: 'Fakultät Angewandte Naturwissenschaften',
    shortName: 'Naturwiss.',
    accent: '#0f766e',
    bg: '#f0fdfa',
  },
  {
    id: 'eg',
    name: 'Fakultät Energie- und Gebäudetechnik',
    shortName: 'Energie & Gebäude',
    accent: '#b45309',
    bg: '#fffbeb',
  },
  {
    id: 'ms',
    name: 'Fakultät Maschinen und Systeme',
    shortName: 'Maschinen & Systeme',
    accent: '#334155',
    bg: '#f1f5f9',
  },
  {
    id: 'mt',
    name: 'Fakultät Mobilität und Technik',
    shortName: 'Mobilität & Technik',
    accent: '#1d4ed8',
    bg: '#eff6ff',
  },
  {
    id: 'wt',
    name: 'Fakultät Wirtschaft und Technik',
    shortName: 'Wirtschaft & Technik',
    accent: '#7c3aed',
    bg: '#f5f3ff',
  },
  {
    id: 'it',
    name: 'Fakultät Informatik und Informationstechnik',
    shortName: 'Informatik & IT',
    accent: '#002b49',
    bg: '#eaf1f7',
  },
  {
    id: 'sp',
    name: 'Fakultät Soziale Arbeit, Bildung und Pflege',
    shortName: 'Soziales & Pflege',
    accent: '#be123c',
    bg: '#fff1f2',
  },
] as const;

const FACULTY_MAP: Record<FacultyId, FacultyDef> = FACULTIES.reduce(
  (acc, f) => {
    acc[f.id] = f;
    return acc;
  },
  {} as Record<FacultyId, FacultyDef>,
);

export function isFacultyId(value: unknown): value is FacultyId {
  return typeof value === 'string' && value in FACULTY_MAP;
}

export function getFacultyById(id?: string): FacultyDef {
  if (id && isFacultyId(id)) {
    return FACULTY_MAP[id];
  }
  return FACULTY_MAP[DEFAULT_FACULTY_ID];
}

/**
 * Safely resolves a module's faculty ID, migrating legacy cached snapshots
 * that may not yet have a `facultyId` field.
 */
export function resolveModuleFacultyId(
  mod?: { facultyId?: unknown } | null,
): FacultyId {
  if (mod && isFacultyId(mod.facultyId)) {
    return mod.facultyId;
  }
  return DEFAULT_FACULTY_ID;
}
