import type { Dispatch, SetStateAction } from 'react';
import { chatApi } from '../../api/chatApi';
import { formatError } from '../../api/client';
import { isMockModeEnabled } from '../../api/mockServer';
import type { Channel, Invitation, Notif, ScreenId } from '../../data/catalog';
import type { ChatRoom, UserProfile } from '../../types';
import type { InviteState, Member } from './chatHelpers';

interface UseInviteActionsParams {
  token: string | null;
  userId: string;
  isOffline: boolean;
  activeChannel: Channel;
  channels: Channel[];
  serverRooms: ChatRoom[];
  channel: (id: string) => Channel | undefined;
  inviteMap: Record<string, InviteState>;
  setInviteMap: Dispatch<SetStateAction<Record<string, InviteState>>>;
  invitations: Invitation[];
  setInvitations: Dispatch<SetStateAction<Invitation[]>>;
  setProfiles: Dispatch<SetStateAction<UserProfile[]>>;
  setNotifs: Dispatch<SetStateAction<Notif[]>>;
  openChannel: (chId: string, push?: boolean) => void;
  navigate: (id: ScreenId) => void;
  markOb: (step: number) => void;
  toast: (text: string) => void;
  onActionComplete: () => void;
  reloadRooms: () => Promise<void>;
}

/**
 * Manages room members, outgoing & incoming invitations, and notification navigation.
 */
export function useInviteActions({
  token,
  userId,
  isOffline,
  activeChannel,
  channels,
  serverRooms,
  channel,
  inviteMap,
  setInviteMap,
  invitations,
  setInvitations,
  setProfiles,
  setNotifs,
  openChannel,
  navigate,
  markOb,
  toast,
  onActionComplete,
  reloadRooms,
}: UseInviteActionsParams) {
  const inviteState = (chId: string): InviteState => {
    if (inviteMap[chId]) return inviteMap[chId];
    const ch = channel(chId);
    const rawRoom = serverRooms.find((r) => String(r.chatid) === chId);

    if (!isMockModeEnabled() && rawRoom) {
      const ownerObj =
        rawRoom.owner && !Array.isArray(rawRoom.owner) ? rawRoom.owner : undefined;
      const serverParticipants = Array.isArray(rawRoom.participants) ? rawRoom.participants : [];
      const serverInvited = Array.isArray(rawRoom.invited) ? rawRoom.invited : [];

      const members: Member[] = [];
      const seenIds = new Set<string>();

      for (const p of serverParticipants) {
        const isMe = p.userid.toLowerCase() === userId.toLowerCase();
        const isOwner = ownerObj?.userid?.toLowerCase() === p.userid.toLowerCase();
        const memberId = isMe ? 'self' : p.userid;
        if (!seenIds.has(memberId.toLowerCase())) {
          seenIds.add(memberId.toLowerCase());
          members.push({
            id: memberId,
            role: isOwner ? 'Ersteller' : 'Mitglied',
            hash: p.hash,
          });
        }
      }

      if (!seenIds.has('self')) {
        const isOwner =
          ownerObj?.userid?.toLowerCase() === userId.toLowerCase() || rawRoom.role === 'owner';
        members.unshift({ id: 'self', role: isOwner ? 'Ersteller' : 'Mitglied' });
      }

      const pending = serverInvited.map((inv) => inv.userid.toLowerCase());
      return { pending, members };
    }

    const dynamicSenders = Array.from(
      new Set(
        (ch?.messages ?? [])
          .map((m) => m.senderId)
          .filter(
            (uid): uid is string =>
              typeof uid === 'string' && uid.toLowerCase() !== userId.toLowerCase(),
          ),
      ),
    );
    const defaultMembers: Member[] = [
      { id: 'self', role: ch?.chatid === 0 ? 'Mitglied' : 'Ersteller' },
      ...dynamicSenders.map((uid) => ({ id: uid, role: 'Mitglied' })),
    ];
    if (isMockModeEnabled() && defaultMembers.length === 1) {
      defaultMembers.push({ id: 'abcdit09', role: 'Mitglied' });
    }
    return {
      pending: isMockModeEnabled() ? ['abcdit44'] : [],
      members: defaultMembers,
    };
  };

  const updateInvite = (chId: string, fn: (s: InviteState) => InviteState) =>
    setInviteMap((m) => ({ ...m, [chId]: fn(m[chId] ?? inviteState(chId)) }));

  const sendInvite = async (chId: string, targetUser: string): Promise<string | null> => {
    const cleanUser = targetUser.trim().toLowerCase();
    const targetChannel = channel(chId) ?? activeChannel;
    if (!token) return 'Nicht angemeldet';

    try {
      const profRes = await chatApi.getProfiles(token);
      const list = profRes.profiles ?? [];
      setProfiles(list);
      const found = list.find((p) => p.userid.toLowerCase() === cleanUser);

      if (!found && !isMockModeEnabled()) {
        const msg = `Nutzer „${cleanUser}“ ist noch nicht auf dem Server registriert.`;
        toast(msg);
        return msg;
      }

      if (found) {
        await chatApi.invite(token, targetChannel.chatid, found.hash);
      }

      updateInvite(chId, (s) => ({
        ...s,
        pending: s.pending.includes(cleanUser) ? s.pending : [...s.pending, cleanUser],
      }));
      onActionComplete();
      markOb(3);
      toast(`Einladung an ${cleanUser} gesendet`);
      return null;
    } catch (e) {
      const errMsg = formatError(e);
      toast(errMsg);
      return errMsg;
    }
  };

  const withdrawInvite = (chId: string, user: string) => {
    updateInvite(chId, (s) => ({ ...s, pending: s.pending.filter((p) => p !== user) }));
    toast('Einladung zurückgezogen');
  };

  const removeMember = (chId: string, user: string) => {
    updateInvite(chId, (s) => ({ ...s, members: s.members.filter((p) => p.id !== user) }));
    toast(`${user} entfernt`);
  };

  const respondInvitation = async (id: string, accept: boolean) => {
    const inv = invitations.find((i) => i.id === id);
    if (!inv || !token) return;
    if (isOffline) {
      toast('Offline: Einladungen können nur mit Serververbindung bearbeitet werden');
      return;
    }

    const prevStatus = inv.status;
    const prevWhen = inv.when;

    setInvitations((is) =>
      is.map((i) =>
        i.id === id
          ? { ...i, status: accept ? 'accepted' : 'rejected', when: 'gerade eben' }
          : i,
      ),
    );

    try {
      if (accept) {
        await chatApi.joinChat(token, inv.chatid);
        onActionComplete();
        await reloadRooms();
        toast(`${inv.channelName} beigetreten`);
      } else {
        await chatApi.rejectInvite(token, inv.chatid);
        onActionComplete();
        toast('Einladung abgelehnt');
      }
    } catch (e) {
      setInvitations((is) =>
        is.map((i) => (i.id === id ? { ...i, status: prevStatus, when: prevWhen } : i)),
      );
      toast(formatError(e));
    }
  };

  const markAllRead = () => setNotifs((ns) => ns.map((n) => ({ ...n, unread: false })));

  const openNotif = (n: Notif) => {
    setNotifs((ns) => ns.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    const t = n.target;
    if (t.type === 'invitations') navigate('invitations');
    else if (t.type === 'archive') {
      const arch = channels.find((c) => c.archived);
      if (arch) openChannel(arch.id);
      else navigate('archive');
    } else if (t.type === 'catalog') navigate('catalog');
    else if (channel(t.channelId)) openChannel(t.channelId);
  };

  return {
    inviteState,
    sendInvite,
    withdrawInvite,
    removeMember,
    respondInvitation,
    markAllRead,
    openNotif,
  };
}
