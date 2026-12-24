import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import {
  ArrowDown,
  CheckSquare,
  Copy,
  Forward,
  MessageCircle,
  Pin,
  PinOff,
  Reply,
  Trash2,
} from 'lucide-react-native';
import type { Channel, Msg } from '../../data/catalog';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { copyTextToClipboard } from '../../utils/clipboard';
import { getCopyableMessageText } from '../../utils/messageFormatting';
import { formatTodayDateKey, resolveMessageDateLabel } from '../../utils/room/messageParser';
import { EmojiQuickBar } from './EmojiQuickBar';
import { MessageBubble } from './MessageBubble';
import { MessageContextMenu, type MessageMenuAction } from './MessageContextMenu';

/**
 * Scrollable chat message feed orchestrating message bubbles, jump-to-highlight scrolling,
 * typing indicator, and the cross-platform message context menu.
 */
export function ChatArea({
  channel,
  dateLabel = 'Heute',
  firstUnreadMsgId,
  highlightedMsgId,
  jumpNonce,
  searchQuery,
  isSelecting = false,
  selectedIds,
  onEnterSelection,
  onToggleSelect,
  onReplyMessage,
  onForwardMessage,
  onDeleteMessage,
  onJumpToMessage,
}: {
  channel: Channel;
  dateLabel?: string;
  firstUnreadMsgId?: string | null;
  highlightedMsgId?: string | null;
  jumpNonce?: number;
  searchQuery?: string;
  isSelecting?: boolean;
  selectedIds?: ReadonlySet<string>;
  onEnterSelection?: (msgId: string) => void;
  onToggleSelect?: (msgId: string) => void;
  onReplyMessage?: (msg: Msg) => void;
  onForwardMessage?: (msg: Msg) => void;
  onDeleteMessage?: (msg: Msg) => void;
  onJumpToMessage?: (msgId: string) => void;
}) {
  const { openFile, toast, typing } = useUI();
  const { userId } = useAuthContext();
  const { retryMessage, toggleMessageImportant, toggleMessageReaction } = useServerState();
  const { colors, fs } = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const msgPositionsRef = useRef<Record<string, number>>({});
  const pendingScrollTargetRef = useRef<string | null>(null);
  const unreadDividerYRef = useRef<number | null>(null);
  const scrolledUnreadKeyRef = useRef<string | null>(null);
  const lastScrollChannelIdRef = useRef<string>(channel.id);
  const unreadScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Ist der Nutzer (fast) ganz unten? Nur dann wird bei neuen Nachrichten automatisch gescrollt.
  const isNearBottomRef = useRef(true);
  // Bis zu diesem Zeitpunkt läuft ein von uns ausgelöstes scrollToEnd (Animation nicht als „nach oben gescrollt“ werten).
  const autoScrollUntilRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const ownMsgScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef(channel.messages);
  const prevMsgIdsRef = useRef<Set<string>>(new Set(channel.messages.map((m) => m.id)));
  // Anzahl neuer fremder Nachrichten, während der Nutzer weiter oben liest (pro Kanal).
  const [newMsgHint, setNewMsgHint] = useState<{ channelId: string; count: number } | null>(null);
  const [menuTarget, setMenuTarget] = useState<{ channelId: string; msgId: string } | null>(null);
  const [todayKey, setTodayKey] = useState(() => formatTodayDateKey());
  const isTyping = typing === channel.id;
  const effectiveUnreadMsgId = !channel.archived ? (firstUnreadMsgId ?? null) : null;
  const unreadSessionKey = effectiveUnreadMsgId ? `${channel.id}:${effectiveUnreadMsgId}` : null;

  // Bei Tageswechsel um 00:00 Uhr Labels (Heute/Gestern) automatisch aktualisieren.
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timer = setTimeout(() => setTodayKey(formatTodayDateKey()), delayMs);
    return () => clearTimeout(timer);
  }, [todayKey]);

  const todayDate = useMemo(() => {
    const [y, mo, d] = todayKey.split('-').map(Number);
    return new Date(y!, mo! - 1, d!);
  }, [todayKey]);

  const activeMenuMsgId = menuTarget?.channelId === channel.id ? menuTarget.msgId : null;
  const newMsgCount = newMsgHint?.channelId === channel.id ? newMsgHint.count : 0;

  const menuMessage = useMemo(
    () => (activeMenuMsgId ? (channel.messages.find((m) => m.id === activeMenuMsgId) ?? null) : null),
    [channel.messages, activeMenuMsgId],
  );

  const scheduleScrollToUnreadDivider = useCallback(() => {
    if (unreadScrollTimerRef.current) {
      clearTimeout(unreadScrollTimerRef.current);
    }
    unreadScrollTimerRef.current = setTimeout(() => {
      unreadScrollTimerRef.current = null;
      const y = unreadDividerYRef.current;
      if (typeof y === 'number') {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: false });
      }
    }, 60);
  }, []);

  const scrollToBottom = useCallback((animated = true) => {
    isNearBottomRef.current = true;
    autoScrollUntilRef.current = Date.now() + 600;
    setNewMsgHint(null);
    scrollRef.current?.scrollToEnd({ animated });
  }, []);

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = contentOffset.y;
    const distanceFromBottom = contentSize.height - layoutMeasurement.height - y;
    const scrolledUp = y < lastScrollYRef.current - 1;
    lastScrollYRef.current = y;

    if (distanceFromBottom < NEAR_BOTTOM_THRESHOLD) {
      isNearBottomRef.current = true;
      setNewMsgHint(null);
    } else if (scrolledUp || Date.now() > autoScrollUntilRef.current) {
      isNearBottomRef.current = false;
    }
  }, []);

  // Bei Kanalwechsel gespeicherte Layout-Positionen und Start-Scroll-Status zurücksetzen.
  useEffect(() => {
    msgPositionsRef.current = {};
    unreadDividerYRef.current = null;
    scrolledUnreadKeyRef.current = null;
    isNearBottomRef.current = true;
    lastScrollYRef.current = 0;
    return () => {
      if (unreadScrollTimerRef.current) {
        clearTimeout(unreadScrollTimerRef.current);
        unreadScrollTimerRef.current = null;
      }
      if (ownMsgScrollTimerRef.current) {
        clearTimeout(ownMsgScrollTimerRef.current);
        ownMsgScrollTimerRef.current = null;
      }
      // Hinweis gehört zum verlassenen Kanal und soll bei Rückkehr nicht wieder auftauchen.
      setNewMsgHint(null);
    };
  }, [channel.id]);

  // Falls die Y-Position des Trenners bereits bekannt ist, direkt dorthin springen.
  useEffect(() => {
    if (!unreadSessionKey || highlightedMsgId) return;
    if (scrolledUnreadKeyRef.current === unreadSessionKey) return;
    if (typeof unreadDividerYRef.current === 'number') {
      scrolledUnreadKeyRef.current = unreadSessionKey;
      scheduleScrollToUnreadDivider();
    }
  }, [unreadSessionKey, highlightedMsgId, scheduleScrollToUnreadDivider]);

  const handleUnreadDividerLayout = useCallback(
    (y: number) => {
      unreadDividerYRef.current = y;
      if (
        unreadSessionKey &&
        !highlightedMsgId &&
        scrolledUnreadKeyRef.current !== unreadSessionKey
      ) {
        scrolledUnreadKeyRef.current = unreadSessionKey;
        scheduleScrollToUnreadDivider();
      }
    },
    [highlightedMsgId, scheduleScrollToUnreadDivider, unreadSessionKey],
  );

  // Aktuelle Nachrichtenliste für den Scroll-Effekt (der nur bei neuer Anzahl laufen soll).
  useEffect(() => {
    messagesRef.current = channel.messages;
  }, [channel.messages]);

  useEffect(() => {
    const messages = messagesRef.current;
    const isSameChannel = lastScrollChannelIdRef.current === channel.id;
    const prevIds = prevMsgIdsRef.current;
    lastScrollChannelIdRef.current = channel.id;
    prevMsgIdsRef.current = new Set(messages.map((m) => m.id));

    // Neue Nachrichten über die ID bestimmen: Eigene, noch unbestätigte Nachrichten stehen
    // immer am Ende, später eintreffende fremde Nachrichten werden davor einsortiert.
    const addedMessages = isSameChannel ? messages.filter((m) => !prevIds.has(m.id)) : [];
    // Gerade selbst gesendet (optimistische Nachricht); Server-Bestätigungen zählen nicht.
    const hasOwnNewMessage = addedMessages.some((m) => m.from === 'self' && m.clientTempId);
    const foreignNewCount = addedMessages.filter((m) => m.from !== 'self').length;

    // Eigene Nachrichten springen immer ans Ende. Der Timer hängt bewusst nicht am
    // Effekt-Cleanup, damit z. B. ein gleichzeitiges Lesen-Markieren ihn nicht abbricht.
    if (hasOwnNewMessage) {
      isNearBottomRef.current = true;
      if (ownMsgScrollTimerRef.current) clearTimeout(ownMsgScrollTimerRef.current);
      ownMsgScrollTimerRef.current = setTimeout(() => {
        ownMsgScrollTimerRef.current = null;
        scrollToBottom();
      }, 60);
      return;
    }

    // Wer weiter oben liest (oder gerade zu einer Nachricht gesprungen ist), bleibt dort
    // und bekommt stattdessen den Hinweis „Neue Nachricht“.
    if (isSameChannel && (highlightedMsgId || !isNearBottomRef.current)) {
      if (foreignNewCount > 0) {
        const channelId = channel.id;
        setNewMsgHint((prev) => ({
          channelId,
          count: (prev?.channelId === channelId ? prev.count : 0) + foreignNewCount,
        }));
      }
      return;
    }
    if (highlightedMsgId) return;

    // Mit ungelesenen Nachrichten startet der Chat am Trenner statt ganz unten.
    // Erst wenn danach neue Nachrichten dazukommen (oder jemand tippt), nach unten scrollen.
    const hasNewMessagesAfterOpen = addedMessages.length > 0;
    if (unreadSessionKey && !hasNewMessagesAfterOpen && !isTyping) {
      return;
    }

    const t = setTimeout(() => scrollToBottom(), 60);
    return () => clearTimeout(t);
  }, [
    channel.messages.length,
    channel.id,
    isTyping,
    highlightedMsgId,
    unreadSessionKey,
    scrollToBottom,
  ]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (!highlightedMsgId) {
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
      }
    });
    return () => sub.remove();
  }, [highlightedMsgId]);

  useEffect(() => {
    if (!highlightedMsgId) {
      pendingScrollTargetRef.current = null;
      return;
    }
    const y = msgPositionsRef.current[highlightedMsgId];
    if (typeof y === 'number') {
      pendingScrollTargetRef.current = null;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 40), animated: true });
    } else {
      pendingScrollTargetRef.current = highlightedMsgId;
    }
  }, [highlightedMsgId, jumpNonce]);

  const handleLayoutY = useCallback((msgId: string, y: number) => {
    msgPositionsRef.current[msgId] = y;
    if (pendingScrollTargetRef.current === msgId) {
      pendingScrollTargetRef.current = null;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 40), animated: true });
    }
  }, []);

  const handleOpenMenu = useCallback(
    (msg: Msg) => {
      if (msg.deleted) return;
      if (isSelecting) {
        onToggleSelect?.(msg.id);
        return;
      }
      setMenuTarget({ channelId: channel.id, msgId: msg.id });
    },
    [channel.id, isSelecting, onToggleSelect],
  );

  const handleCopyMessage = useCallback(
    async (msg: Msg) => {
      const content = getCopyableMessageText(msg);
      if (!content) return;
      const ok = await copyTextToClipboard(content);
      toast(ok ? 'Nachricht kopiert' : 'Kopieren fehlgeschlagen');
    },
    [toast],
  );

  const handleToggleReaction = useCallback(
    (msgId: string, emoji: string) => {
      void toggleMessageReaction(channel.id, msgId, emoji);
    },
    [channel.id, toggleMessageReaction],
  );

  const activeMenuEmojis = useMemo(() => {
    const set = new Set<string>();
    if (!menuMessage?.reactions) return set;
    const me = userId.trim().toLowerCase();
    for (const [emoji, users] of Object.entries(menuMessage.reactions)) {
      if (users.includes(me)) set.add(emoji);
    }
    return set;
  }, [menuMessage, userId]);

  const menuActions = useMemo<MessageMenuAction[]>(() => {
    if (!menuMessage || menuMessage.deleted) return [];
    const actions: MessageMenuAction[] = [];

    if (!channel.archived && onReplyMessage) {
      actions.push({
        id: 'reply',
        label: 'Antworten',
        icon: <Reply size={18} color={colors.navy} strokeWidth={2.2} />,
        onPress: () => {
          onReplyMessage(menuMessage);
        },
      });
    }

    const copyableText = getCopyableMessageText(menuMessage);
    if (copyableText) {
      actions.push({
        id: 'copy',
        label: menuMessage.text?.trim() ? 'Kopieren' : 'Dateiname kopieren',
        icon: <Copy size={18} color={colors.g700} strokeWidth={2.2} />,
        onPress: () => {
          void handleCopyMessage(menuMessage);
        },
      });
    }

    if (onForwardMessage) {
      actions.push({
        id: 'forward',
        label: 'Weiterleiten',
        icon: <Forward size={18} color={colors.g700} strokeWidth={2.2} />,
        onPress: () => {
          onForwardMessage(menuMessage);
        },
      });
    }

    if (onEnterSelection) {
      actions.push({
        id: 'select',
        label: 'Markieren',
        icon: <CheckSquare size={18} color={colors.g700} strokeWidth={2.2} />,
        onPress: () => {
          onEnterSelection(menuMessage.id);
        },
      });
    }

    if (!channel.archived) {
      actions.push({
        id: 'pin',
        label: menuMessage.important
          ? 'Wichtig-Markierung entfernen'
          : 'Als „Wichtig“ markieren',
        icon: menuMessage.important ? (
          <PinOff size={18} color={colors.warn} strokeWidth={2.2} />
        ) : (
          <Pin size={18} color={colors.navy} strokeWidth={2.2} />
        ),
        onPress: () => {
          void toggleMessageImportant(channel.id, menuMessage.id);
        },
      });
    }

    if (!channel.archived && menuMessage.from === 'self' && onDeleteMessage) {
      actions.push({
        id: 'delete',
        label: 'Löschen',
        icon: <Trash2 size={18} color={colors.red} strokeWidth={2.2} />,
        danger: true,
        onPress: () => {
          onDeleteMessage(menuMessage);
        },
      });
    }

    return actions;
  }, [
    channel.archived,
    channel.id,
    colors.g700,
    colors.navy,
    colors.red,
    colors.warn,
    handleCopyMessage,
    menuMessage,
    onDeleteMessage,
    onEnterSelection,
    onForwardMessage,
    onReplyMessage,
    toggleMessageImportant,
  ]);

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        style={[
          styles.chatArea,
          { backgroundColor: channel.archived ? '#f9fafb' : colors.chatBg },
        ]}
        contentContainerStyle={styles.chatAreaContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
        onScroll={handleScroll}
        scrollEventThrottle={32}
        onScrollBeginDrag={() => {
          if (activeMenuMsgId) setMenuTarget(null);
        }}
      >
        {channel.messages.length === 0 ? (
          <View style={styles.emptyChat}>
            <MessageCircle size={34} color={colors.chatMuted} strokeWidth={1.6} />
            <Text style={{ fontSize: fs(13.5), color: colors.chatMuted, textAlign: 'center' }}>
              Noch keine Nachrichten in <Text style={{ fontWeight: '700' }}>{channel.name}</Text>.
              {'\n'}Schreib die erste!
            </Text>
          </View>
        ) : (
          (() => {
            let lastDividerKey: string | null = null;
            return channel.messages.map((m, idx) => {
              const resolvedLabel = resolveMessageDateLabel(m, todayDate);
              const dividerLabel = resolvedLabel ?? (idx === 0 ? dateLabel : undefined);
              const dividerKey = m.dateKey ?? dividerLabel;
              const showDivider = Boolean(dividerLabel && dividerKey && dividerKey !== lastDividerKey);
              if (showDivider && dividerKey) {
                lastDividerKey = dividerKey;
              }
              const showUnreadDivider = Boolean(effectiveUnreadMsgId) && m.id === effectiveUnreadMsgId;
              return (
                <Fragment key={m.id}>
                  {/* Datums-Trenner pro Kalendertag (00:00–24:00); Fragment erhält Scroll-Y-Koordinaten. */}
                  {showDivider && (
                    <View style={styles.dateDividerRow}>
                      <View style={[styles.dateLine, { backgroundColor: colors.chatLine }]} />
                      <Text style={{ fontSize: fs(11), fontWeight: '600', color: colors.chatMuted }}>
                        {dividerLabel}
                      </Text>
                      <View style={[styles.dateLine, { backgroundColor: colors.chatLine }]} />
                    </View>
                  )}
                  {showUnreadDivider && (
                    <View
                      style={styles.unreadDividerRow}
                      accessibilityRole="header"
                      accessibilityLabel="Neue Nachrichten"
                      onLayout={(e) => handleUnreadDividerLayout(e.nativeEvent.layout.y)}
                    >
                      <View
                        style={[
                          styles.unreadLine,
                          { backgroundColor: colors.red, opacity: 0.45 },
                        ]}
                      />
                      <View
                        style={[
                          styles.unreadPill,
                          { backgroundColor: colors.red10, borderColor: colors.red },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: fs(11.5),
                            fontWeight: '700',
                            color: colors.red,
                          }}
                        >
                          Neue Nachrichten
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.unreadLine,
                          { backgroundColor: colors.red, opacity: 0.45 },
                        ]}
                      />
                    </View>
                  )}
                  <MessageBubble
                    message={m}
                    channelId={channel.id}
                    currentUserId={userId}
                    archived={channel.archived}
                    isHighlighted={highlightedMsgId === m.id}
                    isMenuTarget={!isSelecting && activeMenuMsgId === m.id}
                    isSelecting={isSelecting}
                    isSelected={Boolean(selectedIds?.has(m.id))}
                    searchQuery={searchQuery}
                    onLayoutY={handleLayoutY}
                    onOpenMenu={handleOpenMenu}
                    onToggleSelect={onToggleSelect}
                    onReply={onReplyMessage}
                    onToggleReaction={handleToggleReaction}
                    onJumpToMessage={onJumpToMessage}
                    onOpenFile={openFile}
                    onRetry={retryMessage}
                  />
                </Fragment>
              );
            });
          })()
        )}

        {isTyping && (
          <View style={styles.typingWrap}>
            <View
              style={[
                styles.typingBubble,
                { backgroundColor: colors.surface, borderColor: colors.chatLine },
              ]}
            >
              <Text style={{ color: colors.chatMuted, fontSize: fs(13) }}>schreibt…</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {newMsgCount > 0 && (
        <View style={styles.newMsgHintWrap}>
          <Pressable
            onPress={() => scrollToBottom()}
            accessibilityRole="button"
            accessibilityLabel={
              newMsgCount === 1
                ? 'Neue Nachricht, nach unten springen'
                : `${newMsgCount} neue Nachrichten, nach unten springen`
            }
            hitSlop={8}
            style={({ pressed }) => [
              styles.newMsgHint,
              { backgroundColor: colors.navy, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={{ color: colors.white, fontSize: fs(13), fontWeight: '700' }}>
              {newMsgCount === 1 ? 'Neue Nachricht' : `${newMsgCount} neue Nachrichten`}
            </Text>
            <ArrowDown size={16} color={colors.white} strokeWidth={2.4} />
          </Pressable>
        </View>
      )}

      <MessageContextMenu
        message={isSelecting ? null : menuMessage}
        actions={menuActions}
        headerSlot={
          menuMessage && !channel.archived ? (
            <EmojiQuickBar
              activeEmojis={activeMenuEmojis}
              onSelectEmoji={(emoji) => {
                setMenuTarget(null);
                handleToggleReaction(menuMessage.id, emoji);
              }}
            />
          ) : undefined
        }
        emptyHint={
          channel.archived
            ? 'Dieser Kurs ist archiviert (Nur-Lese-Modus).'
            : 'Für diese Nachricht sind aktuell keine Aktionen verfügbar.'
        }
        onClose={() => setMenuTarget(null)}
      />
    </View>
  );
}

/** Abstand zum Ende (px), unterhalb dessen der Nutzer als „unten“ gilt. */
const NEAR_BOTTOM_THRESHOLD = 80;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  chatArea: {
    flex: 1,
  },
  chatAreaContent: {
    padding: 14,
    gap: 10,
    flexGrow: 1,
  },
  emptyChat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  dateDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  dateLine: {
    flex: 1,
    height: 1,
  },
  unreadDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 6,
  },
  unreadLine: {
    flex: 1,
    height: 1.5,
  },
  unreadPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 9999,
    borderWidth: 1,
  },
  newMsgHintWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  newMsgHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9999,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  typingWrap: {
    alignSelf: 'flex-start',
    maxWidth: '84%',
  },
  typingBubble: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1,
  },
});
