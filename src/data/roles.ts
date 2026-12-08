export type UserRole = 'admin' | 'dozent' | 'student';

/**
 * Separately maintained allowlist of administrator user IDs (case-insensitive).
 * Can optionally be extended via `EXPO_PUBLIC_ADMIN_USER_IDS` (comma-separated).
 */
export const ADMIN_USER_IDS: readonly string[] = ['jaehit00'];

/** Lecturer IDs at Hochschule Esslingen consist of exactly 6 letters without digits (e.g. `chkohl`). */
export const DOZENT_USER_ID_REGEX = /^[a-zA-Z]{6}$/;

/** Student IDs consist of 4 name letters + 2 program/faculty letters + 2 digits (e.g. `jaehit00`). */
export const STUDENT_USER_ID_REGEX = /^[a-zA-Z]{6}\d{2}$/;

function getEffectiveAdminIds(): Set<string> {
  const admins = new Set(ADMIN_USER_IDS.map((id) => id.trim().toLowerCase()).filter(Boolean));
  const envRaw =
    typeof process !== 'undefined' && process.env
      ? (process.env.EXPO_PUBLIC_ADMIN_USER_IDS as string | undefined)
      : undefined;
  if (envRaw) {
    for (const part of envRaw.split(',')) {
      const clean = part.trim().toLowerCase();
      if (clean) admins.add(clean);
    }
  }
  return admins;
}

export function isAdminUserId(userId?: string): boolean {
  const clean = (userId ?? '').trim().toLowerCase();
  if (!clean) return false;
  return getEffectiveAdminIds().has(clean);
}

export function isDozentUserId(userId?: string): boolean {
  const clean = (userId ?? '').trim();
  return DOZENT_USER_ID_REGEX.test(clean);
}

export function isStudentUserId(userId?: string): boolean {
  const clean = (userId ?? '').trim();
  return STUDENT_USER_ID_REGEX.test(clean);
}

/**
 * Validates whether a user ID matches either the student format (6 letters + 2 digits),
 * the lecturer format (6 letters without digits), or an explicit admin entry.
 */
export function isValidUserId(userId?: string): boolean {
  const clean = (userId ?? '').trim();
  if (!clean) return false;
  return isStudentUserId(clean) || isDozentUserId(clean) || isAdminUserId(clean);
}

/**
 * Resolves the authoritative base role from a user ID using least-privilege fallback:
 * 1. Explicit entry in `ADMIN_USER_IDS` -> `'admin'`
 * 2. Exactly 6 letters without digits -> `'dozent'`
 * 3. Student format / fallback -> `'student'`
 */
export function resolveBaseRoleFromUserId(userId?: string): UserRole {
  if (isAdminUserId(userId)) return 'admin';
  if (isDozentUserId(userId)) return 'dozent';
  return 'student';
}

export function getRoleDisplayLabel(role: UserRole): string {
  if (role === 'admin') return 'Administrator · Vollzugriff';
  if (role === 'dozent') return 'Dozent:in · Lehrende';
  return 'Studierende:r';
}
