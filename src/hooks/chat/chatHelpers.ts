import { createElement, Fragment } from 'react';
import { Platform, Text } from 'react-native';
import { isSimulatedOffline } from '../../api/client';
import type { Invitation, Msg, Notif } from '../../data/catalog';
import {
  applyReactionDelta,
  markMessageDeleted,
  parseDeleteCommand,
  parseReactionCommand,
} from '../../utils/room/messageProtocol';
import { parsePinToggleCommand } from '../../utils/roomParser';

export type Member = { id: string; role: string; hash?: string };
export type InviteState = { pending: string[]; members: Member[] };
export type PollingMode = 'chat-fast' | 'list-slow' | 'paused' | 'offline' | 'backoff';

/** Adaptive polling intervals and exponential backoff limits. */
export const CHAT_POLL_INTERVAL_MS = 2500;
export const LIST_POLL_INTERVAL_MS = 10000;
export const MAX_BACKOFF_INTERVAL_MS = 30000;

export function computeBackoffDelayMs(baseMs: number, consecutiveErrors: number): number {
  if (consecutiveErrors <= 0) return baseMs;
  const factor = Math.pow(2, Math.min(consecutiveErrors, 4));
  return Math.min(MAX_BACKOFF_INTERVAL_MS, baseMs * factor);
}

export function formatNowTime(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function isSameMsgSignature(a: Msg, b: Msg): boolean {
  if (a.from !== 'self' || b.from !== 'self') return false;
  const textMatch = (a.text ?? '') === (b.text ?? '');
  const fileMatch = (a.file?.name ?? '') === (b.file?.name ?? '');
  const replyMatch = (a.replyTo?.msgId ?? '') === (b.replyTo?.msgId ?? '');
  const fwdMatch = Boolean(a.forwarded) === Boolean(b.forwarded);
  return textMatch && fileMatch && replyMatch && fwdMatch;
}

export function isNetworkOrOfflineError(err: unknown): boolean {
  const webOffline =
    Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isSimulatedOffline() || webOffline) {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('offline')
    );
  }
  return false;
}

/**
 * Merges incoming server messages with existing room messages without duplicates,
 * replacing optimistic local self-messages (`temp-...`) with their confirmed server message
 * and applying room-wide `[PIN_TOGGLE::...]`, `[REACT::...]`, and `[MSG_DELETE::...]` commands.
 */
export function mergeRoomMessages(
  existing: Msg[],
  incomingServerMsgs: Msg[],
  roomPinOverrides?: Record<string, boolean>,
  roomReactionOverrides?: Record<string, Record<string, Record<string, boolean>>>,
  roomDeletedOverrides?: Record<string, boolean>,
): Msg[] {
  if (
    incomingServerMsgs.length === 0 &&
    !roomPinOverrides &&
    !roomReactionOverrides &&
    !roomDeletedOverrides
  ) {
    return existing;
  }

  const remainingOptimistic = existing.filter((m) => Boolean(m.clientTempId));
  const confirmedById = new Map<string, Msg>();
  const toggleCommands: Array<{ targetMsgId: string; important: boolean }> = [];
  const reactionCommands: Array<{
    targetMsgId: string;
    emoji: string;
    active: boolean;
    actorId: string;
  }> = [];
  const deleteCommands: Array<{ targetMsgId: string; actorId: string }> = [];

  for (const m of existing) {
    if (!m.clientTempId) {
      confirmedById.set(m.id, m);
    }
  }

  let changed = false;
  for (const serverMsg of incomingServerMsgs) {
    const pinCmd = parsePinToggleCommand(serverMsg.text);
    if (pinCmd) {
      toggleCommands.push(pinCmd);
      continue;
    }

    const reactCmd = parseReactionCommand(serverMsg.text);
    if (reactCmd) {
      reactionCommands.push({
        ...reactCmd,
        actorId: (serverMsg.senderId || serverMsg.from || 'user').trim().toLowerCase(),
      });
      continue;
    }

    const deleteCmd = parseDeleteCommand(serverMsg.text);
    if (deleteCmd) {
      deleteCommands.push({
        targetMsgId: deleteCmd.targetMsgId,
        actorId: (serverMsg.senderId || serverMsg.from || '').trim().toLowerCase(),
      });
      continue;
    }

    const prevMsg = confirmedById.get(serverMsg.id);
    if (!prevMsg) {
      changed = true;
    }
    const effectiveImportant =
      roomPinOverrides && serverMsg.id in roomPinOverrides
        ? roomPinOverrides[serverMsg.id]!
        : prevMsg
          ? prevMsg.important
          : serverMsg.important;

    const mergedEntry: Msg = prevMsg?.deleted
      ? markMessageDeleted({
          ...serverMsg,
          deliveryStatus: serverMsg.from === 'self' ? 'synced' : undefined,
        })
      : {
          ...serverMsg,
          important: effectiveImportant,
          reactions: prevMsg?.reactions ?? serverMsg.reactions,
          deliveryStatus: serverMsg.from === 'self' ? 'synced' : undefined,
        };

    confirmedById.set(serverMsg.id, mergedEntry);

    if (serverMsg.from === 'self') {
      const matchIdx = remainingOptimistic.findIndex(
        (opt) =>
          (opt.deliveryStatus === 'sending' ||
            opt.deliveryStatus === 'sent' ||
            opt.deliveryStatus === 'queued') &&
          isSameMsgSignature(opt, serverMsg),
      );
      if (matchIdx !== -1) {
        remainingOptimistic.splice(matchIdx, 1);
        changed = true;
      }
    }
  }

  for (const cmd of toggleCommands) {
    const target = confirmedById.get(cmd.targetMsgId);
    if (target && !target.deleted && target.important !== cmd.important) {
      confirmedById.set(cmd.targetMsgId, { ...target, important: cmd.important });
      changed = true;
    }
  }

  for (const cmd of reactionCommands) {
    const target = confirmedById.get(cmd.targetMsgId);
    if (!target || target.deleted) continue;
    const nextReactions = applyReactionDelta(target.reactions, cmd.emoji, cmd.actorId, cmd.active);
    if (JSON.stringify(nextReactions ?? null) !== JSON.stringify(target.reactions ?? null)) {
      confirmedById.set(cmd.targetMsgId, { ...target, reactions: nextReactions });
      changed = true;
    }
  }

  for (const cmd of deleteCommands) {
    const target = confirmedById.get(cmd.targetMsgId);
    if (!target || target.deleted) continue;
    const targetOwner = (target.senderId || target.from || '').trim().toLowerCase();
    if (cmd.actorId && targetOwner && cmd.actorId === targetOwner) {
      confirmedById.set(cmd.targetMsgId, markMessageDeleted(target));
      changed = true;
    }
  }

  if (roomPinOverrides) {
    for (const [msgId, isImp] of Object.entries(roomPinOverrides)) {
      const target = confirmedById.get(msgId);
      if (target && !target.deleted && target.important !== isImp) {
        confirmedById.set(msgId, { ...target, important: isImp });
        changed = true;
      }
    }
  }

  if (roomReactionOverrides) {
    for (const [msgId, emojiMap] of Object.entries(roomReactionOverrides)) {
      let target = confirmedById.get(msgId);
      if (!target || target.deleted) continue;
      let nextReactions = target.reactions;
      for (const [emoji, actorMap] of Object.entries(emojiMap)) {
        for (const [actorId, active] of Object.entries(actorMap)) {
          nextReactions = applyReactionDelta(nextReactions, emoji, actorId, active);
        }
      }
      if (JSON.stringify(nextReactions ?? null) !== JSON.stringify(target.reactions ?? null)) {
        target = { ...target, reactions: nextReactions };
        confirmedById.set(msgId, target);
        changed = true;
      }
    }
  }

  if (roomDeletedOverrides) {
    for (const [msgId, isDel] of Object.entries(roomDeletedOverrides)) {
      if (!isDel) continue;
      const target = confirmedById.get(msgId);
      if (target && !target.deleted) {
        confirmedById.set(msgId, markMessageDeleted(target));
        changed = true;
      }
    }
  }

  if (!changed) return existing;

  const sortedConfirmed = Array.from(confirmedById.values()).sort(
    (a, b) => Number(a.id) - Number(b.id),
  );
  return [...sortedConfirmed, ...remainingOptimistic];
}

/**
 * Computes the highest confirmed numeric server message ID in a room
 * (ignoring local optimistic `temp-...` messages) to pass as `fromid` to `getmessages`.
 */
export function getHighestServerMessageId(messages: Msg[]): number {
  let maxId = 0;
  for (const m of messages) {
    if (m.clientTempId) continue;
    const numId = Number(m.id);
    if (Number.isFinite(numId) && numId > maxId) {
      maxId = numId;
    }
  }
  return maxId;
}

export const boldText = (parts: Array<string | { bold: string }>) =>
  createElement(
    Fragment,
    null,
    ...parts.map((part, idx) =>
      typeof part === 'string'
        ? part
        : createElement(Text, { key: idx, style: { fontWeight: '700' } }, part.bold),
    ),
  );

export const MOCK_ARCHIVED_INVITATIONS: Invitation[] = [
  {
    id: 'arch-1',
    chatid: 3,
    room: 'Übungsblatt 3 — Mathe 1',
    icon: '💬',
    from: 'abcdit09',
    when: '3 Tage her',
    status: 'accepted',
    channelName: 'Übungsblatt 3',
  },
  {
    id: 'arch-2',
    chatid: 99,
    room: 'Gaming-Gruppe',
    icon: '🎮',
    from: 'abcdit77',
    when: '1 Woche her',
    status: 'rejected',
    channelName: 'Gaming-Gruppe',
  },
];

export const MOCK_INITIAL_NOTIFS: Notif[] = [
  {
    id: 'n1',
    unread: true,
    time: 'vor 2 Stunden',
    target: { type: 'invitations' },
    html: boldText([{ bold: 'abcdit44' }, ' hat dich zur ', { bold: 'Lerngruppe B' }, ' eingeladen.']),
  },
  {
    id: 'n2',
    unread: true,
    time: 'vor 3 Stunden',
    target: { type: 'channel', channelId: '1' },
    html: boldText([
      { bold: '[Dozent]' },
      ' prof.mueller hat eine neue Nachricht in ',
      { bold: 'Mathe 1' },
      ' gepostet.',
    ]),
  },
  {
    id: 'n3',
    unread: true,
    time: 'vor 4 Stunden',
    target: { type: 'channel', channelId: '2' },
    html: boldText([{ bold: 'abcdit09' }, ' hat eine Datei in ', { bold: 'Lerngruppe A' }, ' geteilt.']),
  },
  {
    id: 'n4',
    unread: false,
    time: 'gestern',
    target: { type: 'channel', channelId: '4' },
    html: boldText(['Du bist ', { bold: 'Programmierung 1' }, ' beigetreten.']),
  },
  {
    id: 'n5',
    unread: false,
    time: 'vor 2 Tagen',
    target: { type: 'channel', channelId: '3' },
    html: boldText([
      { bold: 'abcdit09' },
      ' hat deine Einladung zu ',
      { bold: 'Übungsblatt 3' },
      ' angenommen.',
    ]),
  },
  {
    id: 'n6',
    unread: false,
    time: 'vor 1 Monat',
    target: { type: 'archive' },
    html: boldText(['Kurs ', { bold: 'Mathe 1 (SS25)' }, ' wurde archiviert. Nur-Lese-Modus aktiv.']),
  },
];
