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
import { decodeWaveform } from '../voiceFormatting';
import { parseForwardPrefix, parseReplyPrefix } from './messageProtocol';
import { CUSTOM_REGEX, MOD_REGEX } from './roomNameBuilder';

const ATTACHMENT_REGEX =
  /^\[ATTACHMENT::(?<name>[^:]+)::(?<size>[^:]+)::(?<kind>img|pdf|audio)(?:::(?<duration>\d+))?(?:::(?<waveform>[0-9]{8,48}))?\](?:\s*(?<rest>.*))?$/is;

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

/** Formats a Date as a local calendar-day key (`YYYY-MM-DD`, 00:00–24:00). */
export function formatTodayDateKey(now: Date = new Date()): string {
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Extracts a calendar-day key (`YYYY-MM-DD`) from a server timestamp or date label. */
export function extractMessageDateKey(rawTime?: string): string | undefined {
  if (!rawTime) return undefined;
  const trimmed = rawTime.trim();
  // Zeitstempel mit expliziter Zeitzone (Z / ±HH:MM) in lokale Tagesgrenze umrechnen.
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return formatTodayDateKey(parsed);
    }
  }
  const isoMatch = trimmed.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  const deMatch = trimmed.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (deMatch) {
    return `${deMatch[3]}-${deMatch[2]}-${deMatch[1]}`;
  }
  return undefined;
}

/** Formats a message timestamp or `YYYY-MM-DD` date key as `Heute`, `Gestern`, or `DD.MM.YYYY`. */
export function formatMessageDateLabel(
  rawTime?: string,
  now: Date = new Date(),
): string | undefined {
  const dateKey = extractMessageDateKey(rawTime);
  if (!dateKey) return undefined;
  const [yyyy, mm, dd] = dateKey.split('-');
  if (!yyyy || !mm || !dd) return undefined;
  if (dateKey === formatTodayDateKey(now)) return 'Heute';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === formatTodayDateKey(yesterday)) return 'Gestern';
  return `${dd}.${mm}.${yyyy}`;
}

/** Resolves the current display date label for a message, re-evaluating relative days from `dateKey`. */
export function resolveMessageDateLabel(
  msg: Pick<Msg, 'dateKey' | 'dateLabel'>,
  now: Date = new Date(),
): string | undefined {
  if (msg.dateKey) {
    return formatMessageDateLabel(msg.dateKey, now);
  }
  if (msg.dateLabel) {
    return formatMessageDateLabel(msg.dateLabel, now) ?? msg.dateLabel;
  }
  return undefined;
}

export function parseChatMessage(m: ChatMessage, currentUserId: string, token?: string): Msg {
  const isSelf = (m.userid ?? '').toLowerCase() === currentUserId.toLowerCase();
  const senderLabel = isSelf ? 'self' : m.usernick || m.userid || 'Nutzer';
  const time = formatMessageTime(m.time);
  const dateKey = extractMessageDateKey(m.time);
  const dateLabel = formatMessageDateLabel(dateKey);

  let text: string | undefined = (m.text ?? '').trim() || undefined;
  let hasDozentTag = false;
  if (text && DOZENT_PREFIX_REGEX.test(text)) {
    hasDozentTag = true;
    text = text.replace(DOZENT_PREFIX_REGEX, '').trim() || undefined;
  }
  const dozent = hasDozentTag || isDozentUser(m.userid, m.usernick);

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
    if (attMatch && attMatch.groups) {
      const rawKind = attMatch.groups.kind?.toLowerCase();
      const kind: FileAtt['kind'] =
        rawKind === 'img' ? 'img' : rawKind === 'audio' ? 'audio' : 'pdf';
      const parsedDuration = attMatch.groups.duration ? Number(attMatch.groups.duration) : undefined;
      const durationSec =
        kind === 'audio' && parsedDuration != null && Number.isFinite(parsedDuration) && parsedDuration >= 0
          ? parsedDuration
          : undefined;
      const waveform = kind === 'audio' ? decodeWaveform(attMatch.groups.waveform) : undefined;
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
        ...(durationSec != null ? { durationSec } : {}),
        ...(waveform ? { waveform } : {}),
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
    dateKey,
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
