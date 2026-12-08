import { useCallback, type MutableRefObject } from 'react';
import { isMockModeEnabled } from '../../api/mockServer';
import type { Channel, Module } from '../../data/catalog';
import type { ChatRoom } from '../../types';
import type { UserRole } from '../useAuth';
import { parseChatRoom } from '../../utils/roomParser';
import { getRoomOwnership, type RoomOwnership } from '../../utils/room/roomOwnership';

interface UseRoomPermissionsParams {
  userId: string;
  userRole: UserRole;
  activeSemesterCode: string;
  modules: Module[];
  channels: Channel[];
  serverRooms: ChatRoom[];
  localChannelsRef: MutableRefObject<Map<string, Channel>>;
  localModulesRef: MutableRefObject<Map<string, Module>>;
}

/**
 * Encapsulates role permission guards (`canCreateModule`, `isChannelOwnedByUser`,
 * `canDeleteChannel`), subroom discovery for cascading module deletion and the
 * server-side ownership pre-check before a module is deleted (`getModuleDeletionCheck`).
 */
export function useRoomPermissions({
  userId,
  userRole,
  activeSemesterCode,
  modules,
  channels,
  serverRooms,
  localChannelsRef,
  localModulesRef,
}: UseRoomPermissionsParams) {
  const canCreateModule = userRole === 'admin' || userRole === 'dozent';

  const isChannelOwnedByUser = useCallback(
    (c?: Channel): boolean => {
      if (!c || c.chatid === 0) return false;
      if (c.isOwner || localChannelsRef.current.get(c.id)?.isOwner) return true;
      if (c.moduleId) {
        const mod =
          modules.find((m) => m.id === c.moduleId) ?? localModulesRef.current.get(c.moduleId);
        if (mod?.isOwner) return true;
      }
      if (isMockModeEnabled() && (c.chatid === 2 || c.chatid === 6)) return true;
      if (isMockModeEnabled() && userRole === 'dozent' && c.moduleId === 'mathe1') return true;
      return false;
    },
    [modules, userRole, localChannelsRef, localModulesRef],
  );

  const canDeleteChannel = useCallback(
    (c?: Channel): boolean => {
      if (!c || c.chatid === 0) return false;
      if (userRole === 'admin') return true;
      const isMainModuleRoom =
        Boolean(c.moduleId) &&
        (c.subtype === 'main' ||
          c.name.toLowerCase() === 'hauptkanal' ||
          /[:_]MAIN$/i.test(c.rawName));

      if (userRole === 'dozent') return isChannelOwnedByUser(c);
      if (isMainModuleRoom) return false;
      return isChannelOwnedByUser(c);
    },
    [userRole, isChannelOwnedByUser],
  );

  const getModuleSubchannels = useCallback(
    (moduleId?: string): Array<{ id: string; chatid: number; name: string }> => {
      if (!moduleId) return [];
      const byId = new Map<number, { id: string; chatid: number; name: string }>();

      for (const c of channels) {
        if (c.moduleId === moduleId && c.subtype !== 'main') {
          byId.set(c.chatid, { id: c.id, chatid: c.chatid, name: c.name });
        }
      }
      for (const r of serverRooms) {
        const parsed = parseChatRoom(r, [], modules, userId, activeSemesterCode);
        if (parsed.moduleId === moduleId && parsed.subtype !== 'main' && !byId.has(parsed.chatid)) {
          byId.set(parsed.chatid, { id: parsed.id, chatid: parsed.chatid, name: parsed.name });
        }
      }
      return Array.from(byId.values());
    },
    [channels, serverRooms, modules, userId, activeSemesterCode],
  );

  /** Eigentümerschaft eines Raums laut Server (nicht laut simulierter App-Rolle), Issue #59. */
  const getServerOwnership = useCallback(
    (c: { id: string; chatid: number; isOwner?: boolean }): RoomOwnership => {
      if (c.isOwner) return { status: 'mine' };
      const createdLocally = Boolean(localChannelsRef.current.get(c.id)?.isOwner);
      const room = serverRooms.find((r) => Number(r.chatid) === c.chatid);
      return getRoomOwnership(room, userId, createdLocally);
    },
    [serverRooms, userId, localChannelsRef],
  );

  /**
   * Vorab-Prüfung vor dem Löschen eines Moduls (Issue #59).
   *
   * Der Server erlaubt das Löschen nur dem Eigentümer eines Raums. Gehört ein Unterraum
   * (oder der Hauptkanal) eindeutig jemand anderem, darf die Kaskaden-Löschung gar nicht
   * erst starten – sonst bricht sie mittendrin ab und hinterlässt ein halb gelöschtes Modul.
   */
  const getModuleDeletionCheck = useCallback(
    (main: Channel): ModuleDeletionCheck => {
      const subrooms: ModuleSubroom[] = getModuleSubchannels(main.moduleId)
        .filter((sub) => sub.chatid !== main.chatid)
        .map((sub) => {
          const local = channels.find((c) => c.id === sub.id);
          const ownership = getServerOwnership({ ...sub, isOwner: local?.isOwner });
          return {
            ...sub,
            foreign: ownership.status === 'foreign',
            ownerLabel: ownership.status === 'foreign' ? ownership.ownerLabel : undefined,
          };
        });
      const mainOwnership = getServerOwnership(main);
      const mainForeign = mainOwnership.status === 'foreign';
      const blockedSubrooms = subrooms.filter((s) => s.foreign);
      return {
        subrooms,
        blockedSubrooms,
        mainForeign,
        mainOwnerLabel: mainForeign ? mainOwnership.ownerLabel : undefined,
        canDelete: !mainForeign && blockedSubrooms.length === 0,
      };
    },
    [getModuleSubchannels, channels, getServerOwnership],
  );

  return {
    canCreateModule,
    isChannelOwnedByUser,
    canDeleteChannel,
    getModuleSubchannels,
    getModuleDeletionCheck,
  };
}

export type ModuleSubroom = {
  id: string;
  chatid: number;
  name: string;
  /** Gehört laut Server eindeutig jemand anderem → darf nicht gelöscht werden */
  foreign: boolean;
  ownerLabel?: string;
};

export type ModuleDeletionCheck = {
  subrooms: ModuleSubroom[];
  blockedSubrooms: ModuleSubroom[];
  mainForeign: boolean;
  mainOwnerLabel?: string;
  /** true, wenn kein Raum eindeutig fremd ist und die Kaskade starten darf */
  canDelete: boolean;
};
