import { useCallback, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  EllipsisVertical,
  FolderOpen,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react-native';
import {
  ChatArea,
  InputBar,
  PinnedMessagesBar,
  SelectionActionBar,
  SubHeader,
} from '../../components/Layout';
import { ChatSearchBar } from '../../components/chat/ChatSearchBar';
import { ForwardMessageModal } from '../../components/chat/ForwardMessageModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useInChatSearch } from '../../hooks/chat/useInChatSearch';
import { useMessageSelection } from '../../hooks/chat/useMessageSelection';
import { useTheme } from '../../theme/theme';
import { copyTextToClipboard } from '../../utils/clipboard';
import { formatMessagesForCopy } from '../../utils/messageFormatting';
import { buildReplyReference } from '../../utils/room/messageProtocol';
import type { Msg, ReplyReference } from '../../data/catalog';
import { ChatActionConfirm } from './ChatActionConfirm';
import { isSubroomChannel } from './channelHelpers';

export function ChatView() {
  const {
    navigate,
    setSubgroupModal,
    toast,
    isChannelMuted,
    toggleMuteChannel,
    pendingChatJump,
    setPendingChatJump,
  } = useUI();
  const { userRole } = useAuthContext();
  const {
    activeChannel: ch,
    channels,
    moduleOf,
    leaveChannel,
    deleteChannel,
    canDeleteChannel,
    isChannelOwnedByUser,
    getModuleSubchannels,
    getModuleDeletionCheck,
    forwardMessages,
    deleteOwnMessages,
    pollingMode,
    nextRetryDelayMs,
    activeSemesterCode,
  } = useServerState();
  const { colors, fs } = useTheme();
  const mod = moduleOf(ch);
  const selection = useMessageSelection(ch);
  const [menu, setMenu] = useState(false);
  const [jumpState, setJumpState] = useState<{ msgId: string | null; nonce: number }>({
    msgId: null,
    nonce: 0,
  });
  const [replyState, setReplyState] = useState<{
    channelId: string;
    ref: ReplyReference;
  } | null>(null);
  const [forwardTargets, setForwardTargets] = useState<Msg[] | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<Msg[] | null>(null);
  const activeReplyTarget = replyState?.channelId === ch.id ? replyState.ref : null;
  const [confirmation, setConfirmation] = useState<{
    action: 'leave' | 'delete';
    id: string;
    name: string;
    isModuleMain?: boolean;
    subrooms?: Array<{ id: string; chatid: number; name: string }>;
  } | null>(null);

  const isMainModuleRoom =
    Boolean(ch.moduleId) &&
    (ch.subtype === 'main' ||
      ch.name.toLowerCase() === 'hauptkanal' ||
      /[:_]MAIN$/i.test(ch.rawName));
  const allowedToDelete = canDeleteChannel(ch);
  const isOwnRoom = isChannelOwnedByUser(ch);
  const moduleSubrooms = isMainModuleRoom ? getModuleSubchannels(ch.moduleId) : [];
  // Issue #59: Gehören Räume des Moduls anderen Personen? Dann wird das Löschen blockiert.
  const moduleDeletionCheck = isMainModuleRoom ? getModuleDeletionCheck(ch) : undefined;
  const deleteMenuLabel = isMainModuleRoom
    ? moduleSubrooms.length > 0
      ? `Modul + ${moduleSubrooms.length} Unterräume löschen`
      : 'Gesamtes Modul löschen'
    : !isOwnRoom && userRole === 'admin'
      ? 'Raum löschen (Admin)'
      : 'Raum löschen';

  const showOutagePill = pollingMode === 'offline' || pollingMode === 'backoff';

  const handleJumpToMessage = useCallback(
    (msgId: string) => {
      const exists = ch.messages.some((m) => m.id === msgId);
      if (!exists) {
        toast('Originalnachricht nicht im aktuellen Verlauf gefunden');
        return;
      }
      setJumpState((prev) => ({ msgId, nonce: prev.nonce + 1 }));
      setTimeout(() => {
        setJumpState((prev) => (prev.msgId === msgId ? { ...prev, msgId: null } : prev));
      }, 1600);
    },
    [ch.messages, toast],
  );

  const inChatSearch = useInChatSearch({
    channel: ch,
    pendingChatJump,
    setPendingChatJump,
    onScrollToMessage: handleJumpToMessage,
  });

  const effectiveHighlightMsgId = inChatSearch.activeMatchMsgId ?? jumpState.msgId;
  const effectiveJumpNonce = jumpState.nonce + inChatSearch.searchJumpNonce;

  const handleReplyMessage = (msg: Msg) => {
    setReplyState({ channelId: ch.id, ref: buildReplyReference(msg) });
  };

  const canDeleteSelected =
    !ch.archived &&
    selection.selectedMessages.length > 0 &&
    selection.selectedMessages.every((m) => m.from === 'self' && !m.deleted);

  const handleCopySelected = async () => {
    const formatted = formatMessagesForCopy(selection.selectedMessages);
    if (!formatted) return;
    const count = selection.selectedCount;
    const ok = await copyTextToClipboard(formatted);
    if (ok) {
      toast(count === 1 ? 'Nachricht kopiert' : `${count} Nachrichten kopiert`);
      selection.clearSelection();
    } else {
      toast('Kopieren fehlgeschlagen');
    }
  };

  const menuItem = (icon: ReactNode, label: string, fn: () => void, danger = false) => (
    <Pressable
      onPress={() => {
        setMenu(false);
        fn();
      }}
      style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: colors.bg }]}
    >
      {icon}
      <Text
        style={{
          fontSize: fs(14),
          fontWeight: '600',
          color: danger ? colors.red : colors.g900,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.flex1, { backgroundColor: colors.chatBg }]}>
      <SubHeader
        tone="chat"
        title={ch.name}
        sub={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text numberOfLines={1} style={{ fontSize: fs(12), color: '#c8d9e7', flexShrink: 1 }}>
              {`${mod ? `${mod.short} · ${ch.semesterCode ?? activeSemesterCode}` : 'Eigene Gruppe'} · #${ch.chatid} · ${ch.members} Teiln.`}
            </Text>
            {showOutagePill && (
              <View style={styles.outagePill}>
                <WifiOff size={11} color="#fde68a" strokeWidth={2.5} />
                <Text style={{ color: '#fde68a', fontSize: 10, fontWeight: '700' }}>
                  {pollingMode === 'offline'
                    ? 'Offline'
                    : `Verbinde (${Math.round(nextRetryDelayMs / 1000)}s)`}
                </Text>
              </View>
            )}
          </View>
        }
      >
        <Pressable
          onPress={() => (inChatSearch.isOpen ? inChatSearch.close() : inChatSearch.open())}
          accessibilityRole="button"
          accessibilityLabel={inChatSearch.isOpen ? 'Suche schließen' : 'Im Chat suchen'}
          style={[
            styles.headerIconBtn,
            inChatSearch.isOpen && { backgroundColor: 'rgba(255,255,255,0.18)' },
          ]}
        >
          <Search size={19} color="#ffffff" />
        </Pressable>
        <Pressable
          onPress={() => navigate('media')}
          accessibilityLabel="Dateien & Medien im Raum"
          style={styles.headerIconBtn}
        >
          <FolderOpen size={20} color="#ffffff" />
        </Pressable>
        <Pressable
          onPress={() => navigate('invite')}
          accessibilityLabel="Mitglieder"
          style={styles.headerIconBtn}
        >
          <UserPlus size={20} color="#ffffff" />
        </Pressable>
        <Pressable
          onPress={() => setMenu(true)}
          accessibilityLabel="Mehr"
          style={styles.headerIconBtn}
        >
          <EllipsisVertical size={20} color="#ffffff" />
        </Pressable>
      </SubHeader>

      {inChatSearch.isOpen && (
        <ChatSearchBar
          query={inChatSearch.query}
          debouncedQuery={inChatSearch.debouncedQuery}
          matchCount={inChatSearch.matchCount}
          activeIndex={inChatSearch.activeIndex}
          onChangeQuery={inChatSearch.setQuery}
          onPrev={inChatSearch.goPrev}
          onNext={inChatSearch.goNext}
          onClose={inChatSearch.close}
        />
      )}
      <PinnedMessagesBar channel={ch} onJumpToMessage={handleJumpToMessage} />
      <ChatArea
        channel={ch}
        highlightedMsgId={effectiveHighlightMsgId}
        jumpNonce={effectiveJumpNonce}
        searchQuery={inChatSearch.activeHighlightQuery}
        isSelecting={selection.isSelecting}
        selectedIds={selection.selectedIds}
        onEnterSelection={selection.enterSelectionMode}
        onToggleSelect={selection.toggleSelect}
        onReplyMessage={handleReplyMessage}
        onForwardMessage={(msg) => setForwardTargets([msg])}
        onDeleteMessage={(msg) => setDeleteTargets([msg])}
        onJumpToMessage={handleJumpToMessage}
      />
      {selection.isSelecting ? (
        <SelectionActionBar
          count={selection.selectedCount}
          canCopy={Boolean(formatMessagesForCopy(selection.selectedMessages))}
          canForward={selection.selectedMessages.length > 0}
          canDelete={canDeleteSelected}
          onCopy={() => void handleCopySelected()}
          onForward={() => setForwardTargets(selection.selectedMessages)}
          onDelete={() => setDeleteTargets(selection.selectedMessages)}
          onCancel={selection.clearSelection}
        />
      ) : (
        <InputBar
          channel={ch}
          replyTarget={activeReplyTarget}
          onCancelReply={() => setReplyState(null)}
        />
      )}

      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenu(false)}>
          <Pressable
            style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.line }]}
            onPress={(e) => e.stopPropagation()}
          >
            {menuItem(<FolderOpen size={18} color={colors.g700} />, 'Dateien & Medien im Raum', () =>
              navigate('media'),
            )}
            {menuItem(<UserPlus size={18} color={colors.g700} />, 'Mitglieder einladen', () =>
              navigate('invite'),
            )}
            {mod &&
              menuItem(<Plus size={18} color={colors.g700} />, 'Untergruppe erstellen', () =>
                setSubgroupModal(mod.id),
              )}
            {isSubroomChannel(ch) &&
              menuItem(
                isChannelMuted(ch.id) ? (
                  <Volume2 size={18} color={colors.g700} />
                ) : (
                  <VolumeX size={18} color={colors.g700} />
                ),
                isChannelMuted(ch.id) ? 'Stummschaltung aufheben' : 'Unterraum stummschalten',
                () => {
                  const wasMuted = isChannelMuted(ch.id);
                  toggleMuteChannel(ch.id);
                  toast(
                    wasMuted
                      ? `Stummschaltung für „${ch.name}“ aufgehoben`
                      : `Unterraum „${ch.name}“ stummgeschaltet`,
                  );
                },
              )}
            {ch.chatid !== 0 && (
              <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 4 }} />
            )}
            {ch.chatid !== 0 &&
              menuItem(
                <LogOut size={18} color={colors.red} />,
                'Gruppe verlassen',
                () =>
                  setConfirmation({
                    action: 'leave',
                    id: ch.id,
                    name: isMainModuleRoom && mod ? mod.short : ch.name,
                  }),
                true,
              )}
            {ch.chatid !== 0 &&
              allowedToDelete &&
              menuItem(
                <Trash2 size={18} color={colors.red} />,
                deleteMenuLabel,
                () =>
                  setConfirmation({
                    action: 'delete',
                    id: ch.id,
                    name: isMainModuleRoom && mod ? mod.short : ch.name,
                    isModuleMain: isMainModuleRoom,
                    subrooms: moduleSubrooms,
                  }),
                true,
              )}
          </Pressable>
        </Pressable>
      </Modal>

      {confirmation && (
        <ChatActionConfirm
          visible
          action={confirmation.action}
          channelName={confirmation.name}
          isModuleMain={confirmation.isModuleMain}
          subrooms={confirmation.subrooms}
          deletionCheck={confirmation.action === 'delete' ? moduleDeletionCheck : undefined}
          onConfirm={() =>
            confirmation.action === 'leave'
              ? leaveChannel(confirmation.id)
              : deleteChannel(confirmation.id)
          }
          onClose={() => setConfirmation(null)}
        />
      )}

      <ForwardMessageModal
        messages={forwardTargets}
        channels={channels}
        currentChannelId={ch.id}
        moduleOf={moduleOf}
        onForwardToChannel={async (targetChannelId, msgs) => {
          const ok = await forwardMessages(targetChannelId, msgs);
          if (ok && selection.isSelecting) selection.clearSelection();
          return ok;
        }}
        onClose={() => setForwardTargets(null)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTargets && deleteTargets.length > 0)}
        icon={<Trash2 size={28} color={colors.red} />}
        title={
          (deleteTargets?.length ?? 0) > 1
            ? `${deleteTargets?.length} Nachrichten löschen?`
            : 'Nachricht löschen?'
        }
        description={
          (deleteTargets?.length ?? 0) > 1
            ? 'Diese Nachrichten werden für alle Nutzer in HEy! Chat als „Diese Nachricht wurde gelöscht“ angezeigt.'
            : 'Diese Nachricht wird für alle Nutzer in HEy! Chat als „Diese Nachricht wurde gelöscht“ angezeigt.'
        }
        confirmLabel="Löschen"
        busyLabel="Lösche…"
        onConfirm={async () => {
          if (!deleteTargets || deleteTargets.length === 0) return;
          await deleteOwnMessages(
            ch.id,
            deleteTargets.map((m) => m.id),
          );
          if (selection.isSelecting) selection.clearSelection();
        }}
        onClose={() => setDeleteTargets(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  outagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245,158,11,0.25)',
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.3)',
    alignItems: 'flex-end',
    paddingTop: 64,
    paddingRight: 12,
  },
  menuCard: {
    width: 245,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
});
