import { chatApi } from '../../api/chatApi';
import {
  INITIAL_MODULES,
  isDozentUser,
  unslugifyName,
  type FileAtt,
  type Invitation,
  type Module,
  type Msg,
} from '../../data/catalog';
import type { ChatInvite, ChatMessage } from '../../types';
import { parseForwardPrefix, parseReplyPrefix } from './messageProtocol';
import { CUSTOM_REGEX, MOD_REGEX } from './roomNameBuilder';

const ATTACHMENT_REGEX =
  /^\[ATTACHMENT::(?<name>[^:]+)::(?<size>[^:]+)::(?<kind>img|pdf)\](?:\s*(?<rest>.*))?$/is;

const DOZENT_PREFIX_REGEX = /^\[Dozent\]\s*/i;

function formatMessageTime(rawTime?: string): string {
  if (!rawTime) {
    const d = new Date();
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  const colonMatch = rawTime.match(/(\d{1,2}):(\d{2})/);
  if (colonMatch) {
    return `${Number(colonMatch[1])}:${colonMatch[2]}`;
  }
  const hseMatch = rawTime.match(/_(\d{2})-(\d{2})(?:-(\d{2}))?$/);
  if (hseMatch) {
    return `${Number(hseMatch[1])}:${hseMatch[2]}`;
  }
  return rawTime;
}

function formatMessageDateLabel(rawTime?: string): string | undefined {
  if (!rawTime) return undefined;
  const isoMatch = rawTime.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!isoMatch) return undefined;
  const [, yyyy, mm, dd] = isoMatch;
  const now = new Date();
  const isToday =
    now.getFullYear() === Number(yyyy) &&
    now.getMonth() + 1 === Number(mm) &&
    now.getDate() === Number(dd);
  if (isToday) return 'Heute';
  return `${dd}.${mm}.${yyyy}`;
}

export function parseChatMessage(m: ChatMessage, currentUserId: string, token?: string): Msg {
  const isSelf = (m.userid ?? '').toLowerCase() === currentUserId.toLowerCase();
  const senderLabel = isSelf ? 'self' : m.usernick || m.userid || 'Nutzer';
  const time = formatMessageTime(m.time);
  const dateLabel = formatMessageDateLabel(m.time);

  let text: string | undefined = (m.text ?? '').trim() || undefined;
  // Lab 2, F4: the "[Dozent]" text tag and the nickname are chosen by the sender, never proof of
  // a lecturer role. The badge is derived from the sender's user ID only; the tag is just removed.
  if (text && DOZENT_PREFIX_REGEX.test(text)) {
    text = text.replace(DOZENT_PREFIX_REGEX, '').trim() || undefined;
  }
  const dozent = isDozentUser(m.userid);

  let replyTo: Msg['replyTo'];
  if (text) {
    const parsedReply = parseReplyPrefix(text);
    if (parsedReply.replyTo) {
      replyTo = parsedReply.replyTo;
      text = parsedReply.rest || undefined;
    }
  }

  let forwarded = false;
  if (text) {
    const parsedFwd = parseForwardPrefix(text);
    if (parsedFwd.forwarded) {
      forwarded = true;
      text = parsedFwd.rest || undefined;
    }
  }

  let file: FileAtt | undefined;
  const photoid = m.photoid ?? undefined;
  const fileid = m.fileid ?? undefined;

  if (text) {
    const attMatch = text.match(ATTACHMENT_REGEX);
    // Lab 2, F4: only trust the header if the server actually stored a matching photo/file;
    // a typed "[ATTACHMENT::…]" without media must not render as a fake attachment.
    const hasMatchingMedia =
      attMatch?.groups?.kind === 'img' ? Boolean(photoid) : Boolean(fileid);
    if (attMatch && attMatch.groups && hasMatchingMedia) {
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
    dateLabel,
    text,
    file,
    replyTo,
    forwarded: forwarded || undefined,
    important: Boolean(m.important),
    deliveryStatus: isSelf ? 'synced' : undefined,
  };
}

export function parseChatInvite(
  inv: ChatInvite,
  modules: Module[] = INITIAL_MODULES,
  findModule?: (token: string, mods: Module[]) => Module | undefined,
): Invitation {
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
    const matchedMod = findModule ? findModule(modToken, modules) : undefined;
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
