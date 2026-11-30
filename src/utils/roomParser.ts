import { chatApi } from '../api/chatApi';
import {
  CATEGORIES,
  INITIAL_MODULES,
  isDozentUser,
  slugifyName,
  unslugifyName,
  type Channel,
  type ChannelSubtype,
  type FileAtt,
  type Invitation,
  type Module,
  type Msg,
} from '../data/catalog';
import type { ChatInvite, ChatMessage, ChatRoom } from '../types';
import { formatSemesterLabel, getActiveSemesterCode } from './semesterConfig';

export const CURRENT_SEMESTER = 'WS26';
export const MAX_CHATNAME_LENGTH = 30;

/**
  * Sanitizes a token so it only contains ASCII letters, digits, and underscores (no ':', '.', '-', or umlauts)
  * to comply with the HSE server's parameter validation (Error 402).
  */
export function sanitizeServerToken(s: string): string {
  return s
    .trim()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
  * Matches "_", ":", and "::" delimiter formats so names stay under the 30-char server limit
  * and avoid Error 402 (Illegal characters in parameter) on the HSE Live & Backup servers:
  * - WS26_MOD_Mathe_1_MAIN
  * - WS26_MOD_Mathe_1_SUB_LG_A (legacy: infer type from name)
  * - WS26_MOD_Mathe_1_SUBS_Team_A (study; SUBE = exercise, SUBP = project)
  * - WS26:MOD:Mathe_1:MAIN (legacy)
  * - WS26::MOD::Mathe_1::MAIN (legacy)
  * - SS25_MOD_Mathe_1_MAIN
  */
const MOD_REGEX =
  /^(?:(?<sem>[A-Z]{2}\d{2})(?:::?|_))?MOD(?:::?|_)(?<mod>.+?)(?:(?:::?|_)(?<kind>MAIN|SUB[SEP]?)(?:(?:::?|_)(?<sub>.+))?)?$/i;

/**
  * Matches:
  * - CUSTOM_Webtech_Proj
  * - WS26_CUSTOM_Webtech_Proj
  * - CUSTOM:Webtech-Proj. (legacy)
  * - CUSTOM::Webtech-Proj. (legacy)
  */
const CUSTOM_REGEX = /^(?:(?<sem>[A-Z]{2}\d{2})(?:::?|_))?CUSTOM(?:::?|_)(?<name>.+)$/i;

/**
  * Matches embedded attachment metadata in text:
  * [ATTACHMENT::Tafelanschrieb_VL3.jpg::1.2 MB::img]
  */
const ATTACHMENT_REGEX = /^\[ATTACHMENT::(?<name>[^:]+)::(?<size>[^:]+)::(?<kind>img|pdf)\](?:\s*(?<rest>.*))?$/is;

/**
  * Matches room-wide important/pin toggle command messages:
  * [PIN_TOGGLE::12::1] (mark message #12 as important) or [PIN_TOGGLE::12::0] (remove important mark)
  */
const PIN_TOGGLE_REGEX = /^\[PIN_TOGGLE::(?<targetId>[^:]+)::(?<state>0|1)\]$/i;

export function buildPinToggleCommand(targetMsgId: string, important: boolean): string {
  return `[PIN_TOGGLE::${targetMsgId}::${important ? '1' : '0'}]`;
}

export function parsePinToggleCommand(
  rawText?: string,
): { targetMsgId: string; important: boolean } | null {
  if (!rawText) return null;
  const m = rawText.trim().match(PIN_TOGGLE_REGEX);
  if (!m || !m.groups) return null;
  return {
    targetMsgId: m.groups.targetId,
    important: m.groups.state === '1',
  };
}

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

/**
  * Creates a dynamic Module object when a user or server room creates a brand-new Module
  * not in INITIAL_MODULES.
  */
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
    category: CATEGORIES[2] ?? 'Wahlpflicht',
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

/**
  * Discovers any user-created modules from server rooms (`getchats`) and merges them with existing modules.
  */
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

  // Keep all INITIAL_MODULES plus custom modules that aren't duplicates of an initial module's abbreviation
  const cleanedModules = currentModules.filter(
    (m) => initialIds.has(m.id) || !initialAbbrs.has(m.short.toLowerCase()),
  );

  // In mock mode, initial mock rooms belong to WS26; if a newer semester (e.g. SS27) is active,
  // WS26 modules are archived so the new semester starts fresh unless rooms for the new semester exist.
  const isDefaultWs26Active = activeSem === 'WS26';

  const nextModules = cleanedModules.map((m) => ({
    ...m,
    participants: isMock && isDefaultWs26Active ? m.participants : 0,
    joined: isMock && isDefaultWs26Active ? m.joined : false,
  }));

  // Process MAIN rooms before SUB rooms so custom modules are registered by their full slug before any subgroup abbreviations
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
    const modDisplayName = matchedMod.short;
    const semLabel = formatSemesterLabel(sem, true);

    const name = isMain ? 'Hauptkanal' : unslugifyName(subRaw);

    const members = participantCount ?? (isMain ? Math.max(1, matchedMod.participants) : 1);

    let subtype: ChannelSubtype = 'study';
    if (isMain) {
      subtype = 'main';
    } else if (kind === 'SUBS') {
      subtype = 'study';
    } else if (kind === 'SUBE') {
      subtype = 'exercise';
    } else if (kind === 'SUBP') {
      subtype = 'project';
    } else {
      // Legacy SUB rooms did not store a type; keep their existing name-based fallback.
      const lower = `${subRaw} ${name}`.toLowerCase();
      if (/übung|uebung|blatt|aufgabe/.test(lower)) {
        subtype = 'exercise';
      } else if (/projekt|project|proj/.test(lower)) {
        subtype = 'project';
      } else {
        subtype = 'study';
      }
    }

    return {
      id,
      chatid,
      rawName,
      name,
      icon: archived ? '📦' : '💬',
      moduleId: archived ? undefined : matchedMod.id,
      archivedModuleId: archived ? `arch_${sem}_${matchedMod.id}` : undefined,
      archivedModuleTitle: archived ? `${modDisplayName} (${semLabel})` : undefined,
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
    const lower = name.toLowerCase();
    const subtype: ChannelSubtype = /projekt|project|proj/.test(lower) ? 'project' : 'custom';
    const semLabel = sem ? formatSemesterLabel(sem, true) : '';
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
      archivedModuleTitle: archived ? `Eigene Gruppen (${semLabel})` : undefined,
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

export function parseChatInvite(inv: ChatInvite, modules: Module[] = INITIAL_MODULES): Invitation {
  const rawName = String(inv.chatname ?? `Raum #${inv.chatid}`).trim();
  const chatid = Number(inv.chatid);
  const from =
    inv.usernick ||
    inv.userid ||
    inv.owner?.nickname ||
    inv.owner?.userid ||
    'Kommilitone';

  const modMatch = rawName.match(MOD_REGEX);
  if (modMatch && modMatch.groups) {
    const modToken = modMatch.groups.mod ?? '';
    const subRaw = modMatch.groups.sub ?? 'Hauptkanal';
    const matchedMod = findModuleByToken(modToken, modules);
    const modLabel = matchedMod ? matchedMod.short : unslugifyName(modToken);
    const channelName = unslugifyName(subRaw);
    return {
      id: String(chatid),
      chatid,
      room: `${channelName} — ${modLabel}`,
      icon: '💬',
      from,
      when: 'gerade eben',
      status: 'open',
      moduleId: matchedMod?.id,
      channelName,
    };
  }

  const customMatch = rawName.match(CUSTOM_REGEX);
  if (customMatch && customMatch.groups) {
    const channelName = unslugifyName(customMatch.groups.name ?? rawName);
    return {
      id: String(chatid),
      chatid,
      room: channelName,
      icon: '🔧',
      from,
      when: 'gerade eben',
      status: 'open',
      channelName,
    };
  }

  return {
    id: String(chatid),
    chatid,
    room: rawName,
    icon: '💬',
    from,
    when: 'gerade eben',
    status: 'open',
    channelName: rawName,
  };
}

function formatMessageTime(rawTime?: string): string {
  if (!rawTime) {
    const d = new Date();
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  // Matches standard HH:MM (e.g. "2026-11-09 10:12:00")
  const colonMatch = rawTime.match(/(\d{1,2}):(\d{2})/);
  if (colonMatch) {
    return `${Number(colonMatch[1])}:${colonMatch[2]}`;
  }
  // Matches HSE server format Y-m-d_H-i-s (e.g. "2026-09-13_18-22-05")
  const hseMatch = rawTime.match(/_(\d{2})-(\d{2})(?:-(\d{2}))?$/);
  if (hseMatch) {
    return `${Number(hseMatch[1])}:${hseMatch[2]}`;
  }
  return rawTime;
}

export function parseChatMessage(m: ChatMessage, currentUserId: string, token?: string): Msg {
  const isSelf = (m.userid ?? '').toLowerCase() === currentUserId.toLowerCase();
  const senderLabel = isSelf ? 'self' : m.usernick || m.userid || 'Nutzer';
  const dozent = isDozentUser(m.userid, m.usernick);
  const time = formatMessageTime(m.time);

  let text: string | undefined = (m.text ?? '').trim() || undefined;
  let file: FileAtt | undefined;
  const photoid = m.photoid ?? undefined;
  const fileid = m.fileid ?? undefined;

  if (text) {
    const attMatch = text.match(ATTACHMENT_REGEX);
    if (attMatch && attMatch.groups) {
      const kind = attMatch.groups.kind === 'img' ? 'img' : 'pdf';
      const url =
        kind === 'img' && photoid
          ? chatApi.photoUrl(photoid, token)
          : fileid
            ? chatApi.fileUrl(fileid, token)
            : undefined;
      file = {
        name: attMatch.groups.name,
        size: attMatch.groups.size,
        kind,
        url,
        photoid,
        fileid,
        timestamp: m.time,
      };
      text = attMatch.groups.rest?.trim() || undefined;
    }
  }

  if (!file && photoid) {
    file = {
      name: `Foto_${m.id}.jpg`,
      size: '420 KB',
      kind: 'img',
      url: chatApi.photoUrl(photoid, token),
      photoid,
      timestamp: m.time,
    };
  } else if (!file && fileid) {
    file = {
      name: `Dokument_${m.id}.pdf`,
      size: '240 KB',
      kind: 'pdf',
      url: chatApi.fileUrl(fileid, token),
      fileid,
      timestamp: m.time,
    };
  }

  return {
    id: String(m.id),
    from: senderLabel,
    senderId: m.userid,
    dozent,
    time,
    text,
    file,
    important: Boolean(m.important),
    deliveryStatus: isSelf ? 'synced' : undefined,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
  * Ensures any generated server room name stays <= 30 characters so `createchat` never fails with 463 on the real HSE server.
  */
function clampRoomName(name: string): string {
  return name.slice(0, MAX_CHATNAME_LENGTH);
}

export function buildModuleMainRoomName(
  mod: Module,
  semCode: string = getActiveSemesterCode(),
): string {
  const modKey = sanitizeServerToken(mod.slug || mod.short).slice(0, 14) || 'Modul';
  return clampRoomName(`${semCode.toUpperCase()}_MOD_${modKey}_MAIN`);
}

// Store type in the server room name: getchats has no separate subgroup-type field.
// Keep the marker out of the display name and reserve its length before truncating.
export function buildSubgroupRoomName(
  mod: Module,
  subgroupName: string,
  type = 'Lerngruppe',
  semCode: string = getActiveSemesterCode(),
): string {
  const modKey = sanitizeServerToken(mod.slug || mod.short).slice(0, 10) || 'Mod';
  const kind = type === 'Übungsblatt' ? 'SUBE' : type === 'Projekt' ? 'SUBP' : 'SUBS';
  const prefix = `${semCode.toUpperCase()}_MOD_${modKey}_${kind}_`;
  const maxSubLen = Math.max(2, MAX_CHATNAME_LENGTH - prefix.length);
  const subKey = sanitizeServerToken(subgroupName).slice(0, maxSubLen) || 'Gruppe';
  return clampRoomName(`${prefix}${subKey}`);
}

export function buildCustomGroupRoomName(groupName: string): string {
  const prefix = 'CUSTOM_';
  const maxLen = MAX_CHATNAME_LENGTH - prefix.length;
  const key = sanitizeServerToken(groupName).slice(0, maxLen) || 'Gruppe';
  return clampRoomName(`${prefix}${key}`);
}
