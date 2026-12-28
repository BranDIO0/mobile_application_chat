import { isAdminUserId, isDozentUserId } from '../data/roles';

/** Minimal fields of a message needed to decide who may change its "Wichtig" marker. */
export interface PinTarget {
  senderId?: string;
  dozent?: boolean;
}

/** A message counts as a lecturer message if it carries the lecturer badge or a lecturer user ID. */
export function isDozentMessage(target: PinTarget): boolean {
  return Boolean(target.dozent) || isDozentUserId(target.senderId);
}

/** Lecturers and admins may change every "Wichtig" marker. */
export function isPrivilegedActor(actorId: string | undefined, actorIsDozent: boolean): boolean {
  return actorIsDozent || isDozentUserId(actorId) || isAdminUserId(actorId);
}

/**
 * Issue #134: The "Wichtig" marker of a lecturer message may only be changed by its
 * author, another lecturer or an admin. All other messages keep the previous behaviour.
 * Unknown targets (not loaded yet) are allowed, so nothing changes for them.
 */
export function canChangeImportant(
  target: PinTarget | undefined,
  actorId: string | undefined,
  actorIsDozent: boolean,
): boolean {
  if (!target) return true;
  if (!isDozentMessage(target)) return true;
  if (isPrivilegedActor(actorId, actorIsDozent)) return true;
  const owner = (target.senderId ?? '').trim().toLowerCase();
  const actor = (actorId ?? '').trim().toLowerCase();
  return Boolean(owner) && owner === actor;
}
