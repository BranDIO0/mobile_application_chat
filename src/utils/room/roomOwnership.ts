import type { ChatRoom } from '../../types';
import { isRoomOwnedByUser } from '../roomParser';

/**
 * Eigentümerschaft eines Raums aus Sicht des HSE-Servers (Issue #59).
 *
 * Der Server erlaubt `deletechat` nur dem Eigentümer (Owner) eines Raums – sonst Fehler 460.
 * Die App-Rollen (Admin/Dozent) sind nur clientseitig simuliert und ändern daran nichts.
 * Deshalb zählt für das Löschen ausschließlich, was der Server zum Raum meldet.
 *
 * - `mine`    → der Raum gehört mir (laut Server oder in dieser Sitzung selbst erstellt)
 * - `foreign` → der Server meldet eindeutig eine andere Person als Eigentümer
 * - `unknown` → der Server liefert keine Owner-Infos; wir versuchen es und fangen Fehler sauber ab
 */
export type RoomOwnership =
  | { status: 'mine' }
  | { status: 'foreign'; ownerLabel?: string }
  | { status: 'unknown' };

export function getRoomOwnership(
  room: ChatRoom | undefined,
  userId: string,
  createdLocally = false,
): RoomOwnership {
  if (createdLocally) return { status: 'mine' };
  if (!room) return { status: 'unknown' };
  if (isRoomOwnedByUser(room, userId)) return { status: 'mine' };

  const owner = room.owner && !Array.isArray(room.owner) ? room.owner : undefined;
  if (owner?.userid) {
    const name = owner.fullname?.trim() || owner.nickname?.trim();
    const ownerLabel = name && name !== owner.userid ? `${name} (${owner.userid})` : owner.userid;
    return { status: 'foreign', ownerLabel };
  }
  // Server nennt eine Rolle (z. B. "member"), aber nicht "owner" → gehört jemand anderem.
  // Ausnahme "admin": ein echter Server-Admin darf evtl. löschen → wie "unknown" behandeln.
  const role = room.role?.trim().toLowerCase();
  if (role && role !== 'admin') return { status: 'foreign' };

  return { status: 'unknown' };
}
