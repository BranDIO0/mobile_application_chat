import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { chatApi } from '../../api/chatApi';
import { formatError } from '../../api/client';
import { isMockModeEnabled, type ServerMode } from '../../api/mockServer';
import {
  INITIAL_MODULES,
  type Channel,
  type Invitation,
  type Module,
  type Notif,
} from '../../data/catalog';
import type { ChatRoom, UserProfile } from '../../types';
import { loadModuleFacultyOverrides } from '../../utils/moduleFacultyStorage';
import {
  isRoomJoinedByUser,
  parseChatInvite,
  parseChatRoom,
  syncModulesWithServerRooms,
} from '../../utils/roomParser';
import { boldText } from './chatHelpers';

interface UseRoomSyncParams {
  token: string | null;
  isSessionReady: boolean;
  isOffline: boolean;
  userId: string;
  serverMode: ServerMode;
  activeSemesterCode: string;
  setDisplayName: (name: string) => void;
  setModules: Dispatch<SetStateAction<Module[]>>;
  setChannels: Dispatch<SetStateAction<Channel[]>>;
  setServerRooms: Dispatch<SetStateAction<ChatRoom[]>>;
  setProfiles: Dispatch<SetStateAction<UserProfile[]>>;
  setInvitations: Dispatch<SetStateAction<Invitation[]>>;
  setNotifs: Dispatch<SetStateAction<Notif[]>>;
  localChannelsRef: MutableRefObject<Map<string, Channel>>;
  localModulesRef: MutableRefObject<Map<string, Module>>;
  activeChannelIdRef: MutableRefObject<string>;
  setActiveChannelId: (id: string) => void;
  toast: (text: string) => void;
}

/**
 * Fetches and reconciles server rooms (`getchats`), invitations (`getinvites`), and
 * user profiles (`getprofiles`) against the active semester and local optimistic rooms.
 */
export function useRoomSync({
  token,
  isSessionReady,
  isOffline,
  userId,
  serverMode,
  activeSemesterCode,
  setDisplayName,
  setModules,
  setChannels,
  setServerRooms,
  setProfiles,
  setInvitations,
  setNotifs,
  localChannelsRef,
  localModulesRef,
  activeChannelIdRef,
  setActiveChannelId,
  toast,
}: UseRoomSyncParams) {
  const [loadingRooms, setLoadingRooms] = useState(false);

  const reloadRooms = useCallback(async () => {
    if (!token || !isSessionReady) return;
    setLoadingRooms(true);
    try {
      const [chatsRes, invitesRes, profilesRes] = await Promise.all([
        chatApi.getChats(token),
        chatApi.getInvites(token).catch(() => ({ invites: [] })),
        chatApi.getProfiles(token).catch(() => ({ profiles: [] })),
      ]);

      const rawRooms = (chatsRes.chats ?? []).map((r) => ({ ...r, chatid: Number(r.chatid) }));
      setServerRooms(rawRooms);
      const fetchedProfiles = profilesRes.profiles ?? [];
      setProfiles(fetchedProfiles);

      const myProfile = fetchedProfiles.find(
        (p) => p.userid.toLowerCase() === userId.toLowerCase(),
      );
      if (myProfile?.fullname) setDisplayName(myProfile.fullname);
      else if (myProfile?.nickname) setDisplayName(myProfile.nickname);

      const baseMods = [
        ...INITIAL_MODULES,
        ...Array.from(localModulesRef.current.values()).filter(
          (lm) => !INITIAL_MODULES.some((im) => im.id === lm.id),
        ),
      ];
      const facultyOverrides = loadModuleFacultyOverrides();
      const syncedMods = syncModulesWithServerRooms(
        rawRooms,
        baseMods,
        isMockModeEnabled(),
        userId,
        activeSemesterCode,
      ).map((m) => {
        const localMod = localModulesRef.current.get(m.id);
        const persistedFaculty = facultyOverrides[m.id];
        if (localMod && localMod.joined) {
          return {
            ...m,
            short: localMod.short || m.short,
            full: localMod.full || m.full,
            code: localMod.code || m.code,
            prof: localMod.prof || m.prof,
            facultyId: localMod.facultyId || persistedFaculty || m.facultyId,
            joined: true,
            participants: Math.max(1, m.participants, localMod.participants),
          };
        }
        return persistedFaculty ? { ...m, facultyId: persistedFaculty } : m;
      });
      setModules(syncedMods);

      setChannels((prev) => {
        const msgMap = new Map(prev.map((c) => [c.id, c.messages]));
        const ownerMap = new Map(prev.map((c) => [c.id, c.isOwner]));
        const joinedRooms = rawRooms.filter(
          (r) => isRoomJoinedByUser(r, userId) || localChannelsRef.current.has(String(r.chatid)),
        );
        const parsed: Channel[] = joinedRooms.map((r) => {
          const idStr = String(r.chatid);
          const localCh = localChannelsRef.current.get(idStr);
          const ch = parseChatRoom(r, msgMap.get(idStr) ?? [], syncedMods, userId, activeSemesterCode);
          return { ...ch, isOwner: Boolean(ch.isOwner || localCh?.isOwner || ownerMap.get(idStr)) };
        });

        for (const [localId, localCh] of localChannelsRef.current.entries()) {
          if (!parsed.some((c) => c.id === localId)) {
            const reparsed = parseChatRoom(
              {
                chatid: localCh.chatid,
                chatname: localCh.rawName,
                visibility: localCh.visibility ?? 'public',
                role: 'owner',
              },
              msgMap.get(localId) ?? localCh.messages,
              syncedMods,
              userId,
              activeSemesterCode,
            );
            parsed.push({ ...reparsed, isOwner: Boolean(localCh.isOwner || reparsed.isOwner) });
          }
        }

        if (!isMockModeEnabled() && !parsed.some((c) => c.chatid === 0)) {
          parsed.unshift({
            id: '0',
            chatid: 0,
            rawName: 'Hauptchat (#0)',
            name: 'Hauptchat (#0)',
            icon: '💬',
            subtype: 'custom',
            members: Math.max(1, fetchedProfiles.length),
            visibility: 'public',
            messages: msgMap.get('0') ?? [],
          });
        }

        const currentActiveId = activeChannelIdRef.current;
        if (parsed.length > 0 && !parsed.some((c) => c.id === currentActiveId)) {
          setActiveChannelId(parsed[0]!.id);
        }
        return parsed;
      });

      const serverInvites = (invitesRes.invites ?? []).map((inv) =>
        parseChatInvite(inv, syncedMods.length ? syncedMods : INITIAL_MODULES),
      );
      setInvitations((prevInv) => {
        const archivedInv = prevInv.filter((i) => i.status !== 'open');
        const archivedChatIds = new Set(archivedInv.map((i) => i.chatid));
        const openFiltered = serverInvites.filter((i) => !archivedChatIds.has(i.chatid));
        return [...openFiltered, ...archivedInv];
      });

      if (!isMockModeEnabled() && serverInvites.length > 0) {
        setNotifs((prevNotifs) => {
          const existingIds = new Set(prevNotifs.map((n) => n.id));
          const inviteNotifs: Notif[] = serverInvites
            .filter((inv) => !existingIds.has(`inv-notif-${inv.id}`))
            .map((inv) => ({
              id: `inv-notif-${inv.id}`,
              unread: true,
              time: inv.when,
              target: { type: 'invitations' as const },
              html: boldText([
                { bold: inv.from },
                ' hat dich zu ',
                { bold: inv.room },
                ' eingeladen.',
              ]),
            }));
          return [...inviteNotifs, ...prevNotifs];
        });
      }
    } catch (e) {
      toast(formatError(e));
    } finally {
      setLoadingRooms(false);
    }
  }, [
    token,
    isSessionReady,
    userId,
    activeSemesterCode,
    setDisplayName,
    setModules,
    setChannels,
    setServerRooms,
    setProfiles,
    setInvitations,
    setNotifs,
    localChannelsRef,
    localModulesRef,
    activeChannelIdRef,
    setActiveChannelId,
    toast,
  ]);

  useEffect(() => {
    if (!token || !isSessionReady || isOffline) return;
    const timer = setTimeout(() => {
      void reloadRooms();
    }, 0);
    return () => clearTimeout(timer);
  }, [token, isSessionReady, isOffline, serverMode, reloadRooms]);

  return { loadingRooms, reloadRooms };
}
