import { useCallback, type MutableRefObject } from 'react';
import { isMockModeEnabled } from '../../api/mockServer';
import type { Channel, Module } from '../../data/catalog';
import type { ChatRoom } from '../../types';
import type { UserRole } from '../useAuth';
import { parseChatRoom } from '../../utils/roomParser';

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
 * `canDeleteChannel`) and subroom discovery for cascading module deletion.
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

  return {
    canCreateModule,
    isChannelOwnedByUser,
    canDeleteChannel,
    getModuleSubchannels,
  };
}
