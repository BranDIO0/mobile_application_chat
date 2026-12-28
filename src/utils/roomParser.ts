import {
  INITIAL_MODULES,
  slugifyName,
  unslugifyName,
  type Channel,
  type ChannelSubtype,
  type Invitation,
  type Module,
} from '../data/catalog';
import { DEFAULT_FACULTY_ID } from '../data/faculties';
import type { ChatInvite, ChatRoom } from '../types';
import { getActiveSemesterCode } from './semesterConfig';
import {
  formatMessageDateLabel,
  formatTodayDateKey,
  parseChatInvite as parseInviteCore,
  parseChatMessage,
  resolveMessageDateLabel,
} from './room/messageParser';
import {
  CUSTOM_REGEX,
  MAX_CHATNAME_LENGTH,
  MOD_REGEX,
  buildCustomGroupRoomName,
  buildModuleMainRoomName,
  buildPinToggleCommand,
  buildSubgroupRoomName,
  formatFileSize,
  getStoredNameLength,
  getStoredSubgroupName,
  getSubgroupNameBudget,
  parsePinToggleCommand,
  sanitizeServerToken,
} from './room/roomNameBuilder';

export {
  MAX_CHATNAME_LENGTH,
  buildCustomGroupRoomName,
  buildModuleMainRoomName,
  buildPinToggleCommand,
  buildSubgroupRoomName,
  formatFileSize,
  formatMessageDateLabel,
  getStoredNameLength,
  getStoredSubgroupName,
  getSubgroupNameBudget,
  formatTodayDateKey,
  parseChatMessage,
  parsePinToggleCommand,
  resolveMessageDateLabel,
  sanitizeServerToken,
};

export function findModuleByToken(modToken: string, modules: Module[]): Module | undefined {
  const clean = modToken.trim().toLowerCase();
  const sanitized = sanitizeServerToken(modToken).toLowerCase();
  const unslug = unslugifyName(modToken).toLowerCase();
  return modules.find(
    (m) =>
      m.id.toLowerCase() === clean ||
      m.slug.toLowerCase() === clean ||
      sanitizeServerToken(m.slug).toLowerCase() === sanitized ||
      m.abbr.toLowerCase() === clean ||
      slugifyName(m.abbr).toLowerCase() === clean ||
      slugifyName(m.short).toLowerCase() === clean ||
      sanitizeServerToken(m.short).toLowerCase() === sanitized ||
      m.short.toLowerCase() === unslug ||
      m.full.toLowerCase() === unslug ||
      m.code.toLowerCase() === clean,
  );
}

export function createDynamicModuleFromToken(modToken: string, joined = true): Module {
  const display = unslugifyName(modToken);
  const slug = sanitizeServerToken(display) || slugifyName(display);
  const id = `mod_${slug.toLowerCase()}`;
  const words = display.split(/\s+/).filter(Boolean);
  const abbr =
    words.length >= 2
      ? `${words[0]![0]}${words[1]![0]}`.toUpperCase()
      : display.slice(0, 2).toUpperCase();

  return {
    id,
    slug,
    abbr,
    short: display.slice(0, 18),
    full: display,
    code: `MOD-${abbr}`,
    prof: 'Hochschulkurs',
    participants: 0,
    facultyId: DEFAULT_FACULTY_ID,
    joined,
  };
}

export function isRoomOwnedByUser(r: ChatRoom, currentUserId?: string): boolean {
  if (Number(r.chatid) === 0) return false;
  if (r.role && r.role.toLowerCase() === 'owner') return true;
  const uid = currentUserId?.trim().toLowerCase();
  if (uid && r.owner && !Array.isArray(r.owner)) {
    return r.owner.userid?.toLowerCase() === uid;
  }
  return false;
}

export function isRoomJoinedByUser(r: ChatRoom, currentUserId?: string): boolean {
  if (Number(r.chatid) === 0) return true;
  if (typeof r.joined === 'boolean') return r.joined;
  if (r.role) {
    const role = r.role.toLowerCase();
    return role === 'owner' || role === 'member' || role === 'admin';
  }
  const uid = currentUserId?.trim().toLowerCase();
  if (uid) {
    const ownerObj = r.owner && !Array.isArray(r.owner) ? r.owner : undefined;
    if (ownerObj?.userid?.toLowerCase() === uid) return true;
    if (Array.isArray(r.participants) && r.participants.length > 0) {
      return r.participants.some((p) => p.userid?.toLowerCase() === uid);
    }
  }
  return true;
}

export function syncModulesWithServerRooms(
  rooms: ChatRoom[],
  currentModules: Module[],
  isMock: boolean,
  currentUserId?: string,
  activeSemesterCode: string = getActiveSemesterCode(),
): Module[] {
  const activeSem = activeSemesterCode.toUpperCase();
  const initialIds = new Set(INITIAL_MODULES.map((m) => m.id));
  const initialAbbrs = new Set(INITIAL_MODULES.map((m) => m.abbr.toLowerCase()));

  const cleanedModules = currentModules.filter(
    (m) => initialIds.has(m.id) || !initialAbbrs.has(m.short.toLowerCase()),
  );

  const isDefaultWs26Active = activeSem === 'WS26';
  const nextModules = cleanedModules.map((m) => ({
    ...m,
    participants: isMock && isDefaultWs26Active ? m.participants : 0,
    joined: isMock && isDefaultWs26Active ? m.joined : false,
  }));

  const sortedRooms = [...rooms].sort((a, b) => {
    const aIsSub = /[:_]SUB[SEP]?[:_]/i.test(a.chatname ?? '') ? 1 : 0;
    const bIsSub = /[:_]SUB[SEP]?[:_]/i.test(b.chatname ?? '') ? 1 : 0;
    return aIsSub - bIsSub;
  });

  for (const r of sortedRooms) {
    const rawName = String(r.chatname ?? '').trim();
    const match = rawName.match(MOD_REGEX);
    if (!match || !match.groups) continue;

    const sem = (match.groups.sem ?? activeSem).toUpperCase();
    if (sem !== activeSem) continue;

    const modToken = match.groups.mod ?? '';
    if (!modToken) continue;

    const isRoomJoined = isRoomJoinedByUser(r, currentUserId);
    const existing = findModuleByToken(modToken, nextModules);

    if (existing) {
      if (isRoomJoined) existing.joined = true;
      if (Array.isArray(r.participants) && r.participants.length > 0) {
        existing.participants = Math.max(existing.participants, r.participants.length);
      } else if (isRoomJoined && existing.participants === 0) {
        existing.participants = 1;
      }
    } else {
      const dyn = createDynamicModuleFromToken(modToken, isRoomJoined);
      if (Array.isArray(r.participants) && r.participants.length > 0) {
        dyn.participants = r.participants.length;
      } else if (isRoomJoined) {
        dyn.participants = 1;
      }
      nextModules.push(dyn);
    }
  }

  return nextModules;
}

export function parseChatRoom(
  room: ChatRoom,
  existingMessages: Channel['messages'] = [],
  modules: Module[] = INITIAL_MODULES,
  currentUserId?: string,
  activeSemesterCode: string = getActiveSemesterCode(),
): Channel {
  const activeSem = activeSemesterCode.toUpperCase();
  const rawName = String(room.chatname ?? `Chat #${room.chatid}`).trim();
  const chatid = Number(room.chatid);
  const id = String(chatid);
  const participantCount = Array.isArray(room.participants) ? room.participants.length : undefined;
  const isOwner = isRoomOwnedByUser(room, currentUserId);

  const modMatch = rawName.match(MOD_REGEX);
  if (modMatch && modMatch.groups) {
    const sem = (modMatch.groups.sem ?? activeSem).toUpperCase();
    const modToken = modMatch.groups.mod ?? '';
    const kind = (modMatch.groups.kind ?? 'MAIN').toUpperCase();
    const subRaw = modMatch.groups.sub ?? '';

    const matchedMod =
      findModuleByToken(modToken, modules) ?? createDynamicModuleFromToken(modToken, true);
    const archived = sem !== activeSem;
    const isMain = kind === 'MAIN' || !subRaw;
    const name = isMain ? 'Hauptkanal' : unslugifyName(subRaw);
    const members = participantCount ?? (isMain ? Math.max(1, matchedMod.participants) : 1);

    let subtype: ChannelSubtype = 'study';
    if (isMain) subtype = 'main';
    else if (kind === 'SUBS') subtype = 'study';
    else if (kind === 'SUBE') subtype = 'exercise';
    else if (kind === 'SUBP') subtype = 'project';
    else {
      const lower = `${subRaw} ${name}`.toLowerCase();
      if (/übung|uebung|blatt|aufgabe/.test(lower)) subtype = 'exercise';
      else if (/projekt|project|proj/.test(lower)) subtype = 'project';
    }

    return {
      id,
      chatid,
      rawName,
      name,
      icon: archived ? '📦' : '💬',
      moduleId: archived ? undefined : matchedMod.id,
      archivedModuleId: archived ? `arch_${sem}_${matchedMod.id}` : undefined,
      archivedModuleTitle: archived ? matchedMod.short : undefined,
      semesterCode: sem,
      subtype,
      members,
      archived,
      visibility: room.visibility,
      isOwner,
      messages: existingMessages,
    };
  }

  const customMatch = rawName.match(CUSTOM_REGEX);
  if (customMatch && customMatch.groups) {
    const sem = customMatch.groups.sem ? customMatch.groups.sem.toUpperCase() : undefined;
    const archived = Boolean(sem && sem !== activeSem);
    const name = unslugifyName(customMatch.groups.name ?? rawName);
    const subtype: ChannelSubtype = /projekt|project|proj/.test(name.toLowerCase())
      ? 'project'
      : 'custom';
    return {
      id,
      chatid,
      rawName,
      name,
      icon: archived ? '📦' : '🔧',
      subtype,
      members: participantCount ?? 1,
      archived,
      semesterCode: sem ?? activeSem,
      archivedModuleId: archived ? `arch_${sem}_custom` : undefined,
      archivedModuleTitle: archived ? 'Eigene Gruppen' : undefined,
      visibility: room.visibility,
      isOwner,
      messages: existingMessages,
    };
  }

  return {
    id,
    chatid,
    rawName,
    name: rawName,
    icon: '💬',
    subtype: 'custom',
    members: participantCount ?? 1,
    archived: false,
    visibility: room.visibility,
    isOwner,
    messages: existingMessages,
  };
}

export function parseChatInvite(
  inv: ChatInvite,
  modules: Module[] = INITIAL_MODULES,
): Invitation {
  return parseInviteCore(inv, modules, findModuleByToken);
}
