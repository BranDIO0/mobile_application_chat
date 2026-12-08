import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { chatApi } from '../../api/chatApi';
import { formatError } from '../../api/client';
import {
  CATEGORIES,
  slugifyName,
  type Channel,
  type ChannelSubtype,
  type Module,
  type ScreenId,
} from '../../data/catalog';
import type { ChatRoom, UserProfile } from '../../types';
import type { UserRole } from '../useAuth';
import {
  buildCustomGroupRoomName,
  buildModuleMainRoomName,
  buildSubgroupRoomName,
  isRoomJoinedByUser,
  parseChatRoom,
  sanitizeServerToken,
} from '../../utils/roomParser';
import type { InviteState } from './chatHelpers';
import { useRoomPermissions } from './useRoomPermissions';

interface UseRoomActionsParams {
  token: string | null;
  userId: string;
  userRole: UserRole;
  displayName: string;
  screen: ScreenId;
  activeSemesterCode: string;
  modules: Module[];
  setModules: Dispatch<SetStateAction<Module[]>>;
  channels: Channel[];
  setChannels: Dispatch<SetStateAction<Channel[]>>;
  serverRooms: ChatRoom[];
  setServerRooms: Dispatch<SetStateAction<ChatRoom[]>>;
  setProfiles: Dispatch<SetStateAction<UserProfile[]>>;
  setInviteMap: Dispatch<SetStateAction<Record<string, InviteState>>>;
  localChannelsRef: MutableRefObject<Map<string, Channel>>;
  localModulesRef: MutableRefObject<Map<string, Module>>;
  channel: (id: string) => Channel | undefined;
  setActiveChannelId: (id: string) => void;
  setCollapsed: Dispatch<SetStateAction<string[]>>;
  setSubgroupModal: (modId: string | null) => void;
  setModuleModalOpen: (open: boolean) => void;
  navigate: (id: ScreenId) => void;
  replace: (id: ScreenId) => void;
  back: () => void;
  markOb: (step: number) => void;
  toast: (text: string) => void;
  onActionComplete: () => void;
  reloadRooms: () => Promise<void>;
}

/**
 * Handles role permission guards (`canCreateModule`, `canDeleteChannel`),
 * cascading module deletion (preventing orphaned subrooms), and room/module CRUD mutations.
 */
function isMainRoom(c: Channel): boolean {
  return (
    c.subtype === 'main' || c.name.toLowerCase() === 'hauptkanal' || /[:_]MAIN$/i.test(c.rawName)
  );
}

export function useRoomActions(params: UseRoomActionsParams) {
  const {
    token, userId, userRole, displayName, screen, activeSemesterCode,
    modules, setModules, channels, setChannels, serverRooms, setServerRooms,
    setProfiles, setInviteMap, localChannelsRef, localModulesRef, channel,
    setActiveChannelId, setCollapsed, setSubgroupModal, setModuleModalOpen,
    navigate, replace, back, markOb, toast, reloadRooms, onActionComplete,
  } = params;
  const openChannel = useCallback(
    (chId: string, push = true) => {
      setActiveChannelId(chId);
      const c = channels.find((item) => item.id === chId);
      if (c?.moduleId) {
        setCollapsed((prev) => prev.filter((id) => id !== c.moduleId));
      }
      if (push) navigate(c?.archived ? 'archive' : 'chat');
    },
    [channels, navigate, setActiveChannelId, setCollapsed],
  );

  const {
    canCreateModule,
    isChannelOwnedByUser,
    canDeleteChannel,
    getModuleSubchannels,
    getModuleDeletionCheck,
  } = useRoomPermissions({
    userId,
    userRole,
    activeSemesterCode,
    modules,
    channels,
    serverRooms,
    localChannelsRef,
    localModulesRef,
  });

  const leaveChannel = async (chId: string) => {
    const target = channel(chId);
    if (!target || !token) return;
    try {
      await chatApi.leaveChat(token, target.chatid);
      localChannelsRef.current.delete(chId);
      if (target.moduleId && target.subtype === 'main') {
        localModulesRef.current.delete(target.moduleId);
      }
      setChannels((cs) => cs.filter((c) => c.id !== chId));
      onActionComplete();
      toast(`${target.name} verlassen`);
      back();
      void reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  const deleteChannel = async (chId: string, navigateBack = true) => {
    const target = channel(chId);
    if (!target || !token) return;
    if (!canDeleteChannel(target)) {
      toast('Keine Berechtigung zum Löschen dieses Raums');
      return;
    }

    const isMainModuleRoom = Boolean(target.moduleId) && isMainRoom(target);

    if (isMainModuleRoom && target.moduleId) {
      // Issue #59: Vorab prüfen, ob fremde Räume dabei sind – dann gar nicht erst anfangen.
      const check = getModuleDeletionCheck(target);
      if (!check.canDelete) {
        const withOwner = (name: string, owner?: string) => (owner ? `${name} (${owner})` : name);
        const names = [
          ...(check.mainForeign ? [withOwner('Hauptkanal', check.mainOwnerLabel)] : []),
          ...check.blockedSubrooms.map((s) => withOwner(s.name, s.ownerLabel)),
        ];
        toast(`Modul nicht gelöscht – gehört anderen Personen: ${names.join(', ')}`);
        return;
      }
    }

    // Merkt sich, was schon gelöscht wurde – für sauberes Aufräumen bei einem Fehler mittendrin
    const deletedSubrooms: Array<{ id: string; name: string }> = [];
    let failedRoomName: string | undefined;

    try {
      if (isMainModuleRoom && target.moduleId) {
        const modId = target.moduleId;
        const modObj = modules.find((m) => m.id === modId);
        const subrooms = getModuleSubchannels(modId);

        for (const sub of subrooms) {
          if (sub.chatid === target.chatid) continue;
          failedRoomName = sub.name;
          await chatApi.deleteChat(token, sub.chatid);
          localChannelsRef.current.delete(sub.id);
          deletedSubrooms.push({ id: sub.id, name: sub.name });
        }

        failedRoomName = 'Hauptkanal';
        await chatApi.deleteChat(token, target.chatid);
        localChannelsRef.current.delete(chId);
        localModulesRef.current.delete(modId);

        const deletedIds = new Set([chId, ...subrooms.map((s) => s.id)]);
        setChannels((cs) => cs.filter((c) => !deletedIds.has(c.id) && c.moduleId !== modId));
        setModules((ms) =>
          ms.map((m) => (m.id === modId ? { ...m, joined: false, participants: 0 } : m)),
        );

        toast(
          subrooms.length > 0
            ? `Modul „${modObj?.short ?? target.name}“ inkl. ${subrooms.length} Unterraum/Unterräumen gelöscht`
            : `Modul „${modObj?.short ?? target.name}“ gelöscht`,
        );
      } else {
        await chatApi.deleteChat(token, target.chatid);
        localChannelsRef.current.delete(chId);
        setChannels((cs) => cs.filter((c) => c.id !== chId));
        toast(`${target.name} gelöscht`);
      }
      onActionComplete();
      if (navigateBack && screen === 'chat') back();
      void reloadRooms();
    } catch (e) {
      if (deletedSubrooms.length > 0) {
        // Teilweise gelöscht (z. B. Fehler 460, weil die Owner-Infos veraltet waren):
        // bereits gelöschte Räume sofort aus der Liste nehmen und genau melden, was passiert ist.
        const deletedIds = new Set(deletedSubrooms.map((s) => s.id));
        setChannels((cs) => cs.filter((c) => !deletedIds.has(c.id)));
        toast(
          `Löschen abgebrochen bei „${failedRoomName}“ (${formatError(e)}). ` +
            `Bereits gelöscht: ${deletedSubrooms.map((s) => s.name).join(', ')}. Das Modul bleibt bestehen.`,
        );
      } else {
        toast(formatError(e));
      }
      void reloadRooms();
    }
  };

  const createModule = async (
    shortName: string,
    fullName: string,
    codeInput: string,
    profInput: string,
    category: string,
  ): Promise<string | undefined> => {
    if (!token) return undefined;
    const shortClean = shortName.trim().slice(0, 14);
    const fullClean = fullName.trim() || shortClean;
    const slug = sanitizeServerToken(shortClean) || slugifyName(shortClean);
    const words = shortClean.split(/\s+/).filter(Boolean);
    const abbr =
      words.length >= 2
        ? `${words[0]![0]}${words[1]![0]}`.toUpperCase()
        : shortClean.slice(0, 2).toUpperCase();

    const newMod: Module = {
      id: `mod_${slug.toLowerCase()}`,
      slug,
      abbr,
      short: shortClean,
      full: fullClean,
      code: codeInput.trim() || `MOD-${abbr}`,
      prof: profInput.trim() || displayName,
      participants: 1,
      category: category || CATEGORIES[0]!,
      joined: true,
      isOwner: true,
    };

    const rawName = buildModuleMainRoomName(newMod, activeSemesterCode);
    try {
      const res = await chatApi.createChat(token, rawName);
      const newChatId = Number(res.chatid);
      if (!res.chatid && res.chatid !== 0) {
        throw new Error('Server hat keine gültige Chat-ID für das neue Modul zurückgegeben.');
      }
      const newId = String(newChatId);

      localModulesRef.current.set(newMod.id, newMod);
      setModules((prev) =>
        prev.some((m) => m.id === newMod.id)
          ? prev.map((m) =>
              m.id === newMod.id
                ? { ...m, joined: true, participants: Math.max(1, m.participants) }
                : m,
            )
          : [...prev, newMod],
      );
      setCollapsed((prev) => prev.filter((x) => x !== newMod.id));

      const mainChannel: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: 'Hauptkanal',
        icon: '💬',
        moduleId: newMod.id,
        semesterCode: activeSemesterCode,
        subtype: 'main',
        members: 1,
        visibility: 'public',
        isOwner: true,
        messages: [],
      };
      localChannelsRef.current.set(newId, mainChannel);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), mainChannel]);
      setActiveChannelId(newId);
      setModuleModalOpen(false);
      onActionComplete();
      markOb(1);
      toast(`Modul „${newMod.short}“ angelegt (#${newChatId})`);
      if (screen !== 'chat') navigate('chat');
      void reloadRooms();
      return newId;
    } catch (e) {
      toast(formatError(e));
      return undefined;
    }
  };

  const createSubgroup = async (
    moduleId: string,
    name: string,
    type: string,
  ): Promise<string | undefined> => {
    const mod = modules.find((m) => m.id === moduleId);
    if (!mod || !token) return undefined;
    const rawName = buildSubgroupRoomName(mod, name, type, activeSemesterCode);
    try {
      const res = await chatApi.createChat(token, rawName);
      const newChatId = Number(res.chatid);
      const newId = String(newChatId);
      const subtype: ChannelSubtype =
        type === 'Übungsblatt' ? 'exercise' : type === 'Projekt' ? 'project' : 'study';
      const optimistic: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: name.trim(),
        icon: '💬',
        moduleId,
        semesterCode: activeSemesterCode,
        subtype,
        members: 1,
        visibility: 'public',
        isOwner: true,
        messages: [],
      };
      localChannelsRef.current.set(newId, optimistic);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), optimistic]);
      setActiveChannelId(newId);
      setSubgroupModal(null);
      onActionComplete();
      markOb(2);
      toast(`${type} „${name.trim()}“ erstellt (#${newChatId})`);
      if (screen !== 'chat') navigate('chat');
      void reloadRooms();
      return newId;
    } catch (e) {
      toast(formatError(e));
      return undefined;
    }
  };

  const createCustomGroup = async (name: string, type: string, invitees: string[]) => {
    if (!token) return;
    const rawName = buildCustomGroupRoomName(name);
    const icon = type === 'Studiengruppe' ? '📖' : type.startsWith('AStA') ? '🏛️' : '🔧';
    try {
      const res = await chatApi.createChat(token, rawName);
      const newChatId = Number(res.chatid);
      const newId = String(newChatId);
      const optimistic: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: name.trim(),
        icon,
        members: 1,
        visibility: 'public',
        isOwner: true,
        messages: [],
      };
      localChannelsRef.current.set(newId, optimistic);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), optimistic]);
      setInviteMap((m) => ({
        ...m,
        [newId]: { pending: invitees, members: [{ id: 'self', role: 'Ersteller' }] },
      }));

      if (invitees.length > 0) {
        chatApi
          .getProfiles(token)
          .then(async (profRes) => {
            const list = profRes.profiles ?? [];
            setProfiles(list);
            for (const targetUid of invitees) {
              const found = list.find(
                (p) => p.userid.toLowerCase() === targetUid.trim().toLowerCase(),
              );
              if (found && token) {
                await chatApi.invite(token, newChatId, found.hash).catch(() => {});
              }
            }
          })
          .catch(() => {});
      }

      setActiveChannelId(newId);
      onActionComplete();
      replace('chat');
      toast(
        invitees.length
          ? `Gruppe erstellt · ${invitees.length} Einladung(en) gesendet`
          : 'Gruppe erstellt',
      );
      await reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  const joinModule = async (id: string) => {
    const m = modules.find((x) => x.id === id);
    if (!m || !token) return;

    const existingMain = channels.find(
      (c) =>
        !c.archived &&
        c.moduleId === id &&
        (c.subtype === 'main' || c.name === 'Hauptkanal' || /[:_]MAIN$/i.test(c.rawName)),
    );

    if (existingMain) {
      localModulesRef.current.set(id, { ...m, joined: true });
      setModules((ms) => ms.map((x) => (x.id === id ? { ...x, joined: true } : x)));
      setCollapsed((prev) => prev.filter((x) => x !== id));
      setActiveChannelId(existingMain.id);
      onActionComplete();
      markOb(1);
      toast(`${m.full} geöffnet`);
      if (screen !== 'chat') navigate('chat');
      return;
    }

    try {
      let latestRooms = serverRooms;
      try {
        const chatsRes = await chatApi.getChats(token);
        latestRooms = (chatsRes.chats ?? []).map((r) => ({ ...r, chatid: Number(r.chatid) }));
        setServerRooms(latestRooms);
      } catch {
        // fall back to cached serverRooms
      }

      const existingServerRoom = latestRooms.find((r) => {
        const parsed = parseChatRoom(r, [], modules, userId, activeSemesterCode);
        return !parsed.archived && parsed.moduleId === id && parsed.subtype === 'main';
      });

      let newChatId: number;
      let rawName: string;

      if (existingServerRoom) {
        newChatId = Number(existingServerRoom.chatid);
        rawName = String(existingServerRoom.chatname);
        if (!isRoomJoinedByUser(existingServerRoom, userId)) {
          await chatApi.joinChat(token, newChatId);
        }
      } else {
        rawName = buildModuleMainRoomName(m, activeSemesterCode);
        const res = await chatApi.createChat(token, rawName);
        newChatId = Number(res.chatid);
      }

      const newId = String(newChatId);
      const joinedMod: Module = {
        ...m,
        joined: true,
        participants: Math.max(1, m.participants + 1),
      };
      localModulesRef.current.set(id, joinedMod);
      setModules((ms) => ms.map((x) => (x.id === id ? joinedMod : x)));
      setCollapsed((prev) => prev.filter((x) => x !== id));

      const joinedChannel: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: 'Hauptkanal',
        icon: '💬',
        moduleId: id,
        semesterCode: activeSemesterCode,
        subtype: 'main',
        members: Math.max(1, m.participants + 1),
        visibility: 'public',
        messages: [],
      };
      localChannelsRef.current.set(newId, joinedChannel);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), joinedChannel]);
      setActiveChannelId(newId);
      onActionComplete();
      markOb(1);
      toast(`${m.full} beigetreten (#${newChatId})`);
      if (screen !== 'chat') navigate('chat');
      await reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  const openModuleMain = (moduleId: string) => {
    setCollapsed((prev) => prev.filter((id) => id !== moduleId));
    const mainCh = channels.find((c) => !c.archived && c.moduleId === moduleId && isMainRoom(c));
    if (mainCh) {
      setActiveChannelId(mainCh.id);
      navigate('chat');
    } else {
      const anyCh = channels.find((c) => !c.archived && c.moduleId === moduleId);
      if (anyCh) {
        setActiveChannelId(anyCh.id);
        navigate('chat');
      } else {
        void joinModule(moduleId);
      }
    }
  };

  const joinRoomById = async (targetChatId: number): Promise<boolean> => {
    if (!token) return false;
    try {
      await chatApi.joinChat(token, targetChatId);
      onActionComplete();
      setActiveChannelId(String(targetChatId));
      await reloadRooms();
      toast(`Raum #${targetChatId} beigetreten`);
      return true;
    } catch (e) {
      toast(formatError(e));
      return false;
    }
  };

  return {
    openChannel,
    canCreateModule,
    isChannelOwnedByUser,
    canDeleteChannel,
    getModuleSubchannels,
    getModuleDeletionCheck,
    leaveChannel,
    deleteChannel,
    createModule,
    createSubgroup,
    createCustomGroup,
    joinModule,
    openModuleMain,
    joinRoomById,
  };
}
