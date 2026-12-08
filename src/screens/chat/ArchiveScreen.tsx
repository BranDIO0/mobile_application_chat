import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Archive as ArchiveIcon, FolderOpen, Search } from 'lucide-react-native';
import {
  ChatArea,
  InputBar,
  PinnedMessagesBar,
  SelectionActionBar,
  SubHeader,
} from '../../components/Layout';
import { ChatSearchBar } from '../../components/chat/ChatSearchBar';
import { ForwardMessageModal } from '../../components/chat/ForwardMessageModal';
import { useServerState, useUI } from '../../context/AppContext';
import type { Msg } from '../../data/catalog';
import { useInChatSearch } from '../../hooks/chat/useInChatSearch';
import { useMessageSelection } from '../../hooks/chat/useMessageSelection';
import { useTheme } from '../../theme/theme';
import { copyTextToClipboard } from '../../utils/clipboard';
import { formatMessagesForCopy } from '../../utils/messageFormatting';
import { formatSemesterLabel } from '../../utils/semesterConfig';

export function Archive() {
  const { navigate, toast, pendingChatJump, setPendingChatJump } = useUI();
  const { activeChannel, channels, moduleOf, forwardMessages } = useServerState();
  const { colors, fs } = useTheme();
  const [jumpState, setJumpState] = useState<{ msgId: string | null; nonce: number }>({
    msgId: null,
    nonce: 0,
  });
  const [forwardTargets, setForwardTargets] = useState<Msg[] | null>(null);

  const ch = activeChannel.archived
    ? activeChannel
    : (channels.find((c) => c.archived) ?? activeChannel);
  const selection = useMessageSelection(ch);
  const semCode = ch.semesterCode ?? 'SS25';
  const semLabel = formatSemesterLabel(semCode);
  const headerTitle = ch.archivedModuleTitle ? `${ch.name} (${ch.archivedModuleTitle})` : ch.name;

  const handleJumpToMessage = useCallback(
    (msgId: string) => {
      if (!ch.messages.some((m) => m.id === msgId)) {
        toast('Originalnachricht nicht im Verlauf gefunden');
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

  return (
    <View style={[styles.flex1, { backgroundColor: '#f9fafb' }]}>
      <SubHeader tone="chat" title={headerTitle} sub={`${semCode} · Archiviert`}>
        <Pressable
          onPress={() => (inChatSearch.isOpen ? inChatSearch.close() : inChatSearch.open())}
          accessibilityRole="button"
          accessibilityLabel={inChatSearch.isOpen ? 'Suche schließen' : 'Im Archiv-Chat suchen'}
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
      <View
        style={[
          styles.archiveBanner,
          { backgroundColor: colors.warnBg, borderBottomColor: 'rgba(180, 83, 9, 0.25)' },
        ]}
      >
        <ArchiveIcon size={18} color={colors.warn} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: fs(12.5), fontWeight: '700', color: colors.warn }}>
            Archivierter Kurs — {semLabel}
          </Text>
          <Text style={{ fontSize: fs(11.5), color: colors.g700 }}>
            Nur-Lese-Modus. Nachrichten und Dateien sind weiterhin abrufbar.
          </Text>
        </View>
      </View>
      <PinnedMessagesBar channel={ch} onJumpToMessage={handleJumpToMessage} />
      <ChatArea
        channel={ch}
        dateLabel={`Archiv (${semLabel})`}
        highlightedMsgId={effectiveHighlightMsgId}
        jumpNonce={effectiveJumpNonce}
        searchQuery={inChatSearch.activeHighlightQuery}
        isSelecting={selection.isSelecting}
        selectedIds={selection.selectedIds}
        onEnterSelection={selection.enterSelectionMode}
        onToggleSelect={selection.toggleSelect}
        onForwardMessage={(msg) => setForwardTargets([msg])}
        onJumpToMessage={handleJumpToMessage}
      />
      {selection.isSelecting ? (
        <SelectionActionBar
          count={selection.selectedCount}
          canCopy={Boolean(formatMessagesForCopy(selection.selectedMessages))}
          canForward={selection.selectedMessages.length > 0}
          onCopy={() => void handleCopySelected()}
          onForward={() => setForwardTargets(selection.selectedMessages)}
          onCancel={selection.clearSelection}
        />
      ) : (
        <InputBar channel={ch} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
});
