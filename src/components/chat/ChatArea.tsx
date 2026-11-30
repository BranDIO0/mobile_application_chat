import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FileText, Image as ImageIcon, MessageCircle, Pin, PinOff } from 'lucide-react-native';
import type { Channel } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { MessageStatusBadge } from './MessageStatusBadge';

function triggerLightHaptic() {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

/**
 * Scrollable chat message feed with native `Pressable onLongPress` (400 ms + Haptics)
 * to mark/unmark any message as "Wichtig".
 */
export function ChatArea({
  channel,
  dateLabel = 'Heute',
  highlightedMsgId,
  jumpNonce,
}: {
  channel: Channel;
  dateLabel?: string;
  highlightedMsgId?: string | null;
  jumpNonce?: number;
}) {
  const { openFile, typing } = useUI();
  const { retryMessage, toggleMessageImportant } = useServerState();
  const { colors, fs, highContrast } = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const msgPositionsRef = useRef<Record<string, number>>({});
  const [actionMsgId, setActionMsgId] = useState<string | null>(null);
  const isTyping = typing === channel.id;

  useEffect(() => {
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [channel.messages.length, channel.id, isTyping]);

  useEffect(() => {
    if (!highlightedMsgId) return;
    const y = msgPositionsRef.current[highlightedMsgId];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 40), animated: true });
    }
  }, [highlightedMsgId, jumpNonce]);

  return (
    <ScrollView
      ref={scrollRef}
      style={[
        styles.chatArea,
        { backgroundColor: channel.archived ? '#f9fafb' : colors.chatBg },
      ]}
      contentContainerStyle={styles.chatAreaContent}
      keyboardShouldPersistTaps="handled"
      onScrollBeginDrag={() => {
        if (actionMsgId) setActionMsgId(null);
      }}
    >
      <Pressable
        style={{ flex: 1, gap: 10 }}
        onPress={() => {
          if (actionMsgId) setActionMsgId(null);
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
          <View style={styles.dateDividerRow}>
            <View style={[styles.dateLine, { backgroundColor: colors.chatLine }]} />
            <Text style={{ fontSize: fs(11), fontWeight: '600', color: colors.chatMuted }}>
              {dateLabel}
            </Text>
            <View style={[styles.dateLine, { backgroundColor: colors.chatLine }]} />
          </View>
        )}

        {channel.messages.map((m) => {
          const self = m.from === 'self';
          const isActionOpen = actionMsgId === m.id;
          const isHighlighted = highlightedMsgId === m.id;

          return (
            <View
              key={m.id}
              onLayout={(e) => {
                msgPositionsRef.current[m.id] = e.nativeEvent.layout.y;
              }}
              style={[
                styles.msgWrap,
                self ? styles.msgSelf : styles.msgOther,
              ]}
            >
              <View style={styles.msgMetaRow}>
                {m.dozent && (
                  <View
                    style={[
                      styles.badgeDozent,
                      highContrast
                        ? { backgroundColor: colors.red, borderColor: colors.red }
                        : { backgroundColor: colors.red10, borderColor: 'rgba(227, 0, 57, 0.25)' },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: fs(9),
                        fontWeight: '700',
                        color: highContrast ? '#ffffff' : '#b8002e',
                        textTransform: 'uppercase',
                      }}
                    >
                      Dozent
                    </Text>
                  </View>
                )}
                {m.important && (
                  <View
                    style={[
                      styles.badgeImportant,
                      { backgroundColor: colors.warnBg, borderColor: 'rgba(180, 83, 9, 0.35)' },
                    ]}
                  >
                    <Pin size={10} color={colors.warn} strokeWidth={2.6} />
                    <Text style={{ fontSize: fs(9.5), fontWeight: '700', color: colors.warn }}>
                      Wichtig
                    </Text>
                  </View>
                )}
                <Text style={{ fontSize: fs(11), color: colors.chatMuted }}>
                  {self ? 'Du' : m.from} · {m.time}
                </Text>
                {self && (
                  <MessageStatusBadge msg={m} channelId={channel.id} onRetry={retryMessage} />
                )}
              </View>

              <Pressable
                delayLongPress={400}
                onLongPress={() => {
                  if (channel.archived) return;
                  triggerLightHaptic();
                  setActionMsgId((prev) => (prev === m.id ? null : m.id));
                }}
                onPress={() => {
                  if (actionMsgId) setActionMsgId(null);
                }}
                style={{ alignItems: self ? 'flex-end' : 'flex-start', gap: 4 }}
              >
                {m.text ? (
                  <View
                    style={[
                      styles.msgBubble,
                      self
                        ? {
                            backgroundColor:
                              m.deliveryStatus === 'failed' ? '#4b1d2a' : colors.navy,
                            borderTopRightRadius: 4,
                            opacity:
                              m.deliveryStatus === 'sending' || m.deliveryStatus === 'queued'
                                ? 0.85
                                : 1,
                          }
                        : {
                            backgroundColor: m.important ? '#fffdf7' : colors.surface,
                            borderWidth: 1,
                            borderColor: m.important
                              ? 'rgba(180, 83, 9, 0.5)'
                              : colors.chatLine,
                            borderTopLeftRadius: 4,
                          },
                      m.important && self && { borderWidth: 2, borderColor: '#f59e0b' },
                      isHighlighted && { borderWidth: 2.5, borderColor: colors.red },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: fs(14),
                        lineHeight: fs(20),
                        color: self ? '#ffffff' : colors.g900,
                      }}
                    >
                      {m.text}
                    </Text>
                  </View>
                ) : null}

                {m.file ? (
                  <Pressable
                    onPress={() => openFile(m.file!, self ? 'dir' : m.from, channel.id)}
                    onLongPress={() => {
                      if (channel.archived) return;
                      triggerLightHaptic();
                      setActionMsgId((prev) => (prev === m.id ? null : m.id));
                    }}
                    delayLongPress={400}
                    style={[
                      styles.msgFileCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isHighlighted ? colors.red : colors.chatLine,
                      },
                    ]}
                  >
                    <View style={[styles.msgFileIcon, { backgroundColor: colors.chatBg }]}>
                      {m.file.kind === 'img' ? (
                        <ImageIcon size={18} color={colors.navy} />
                      ) : (
                        <FileText size={18} color={colors.navy} />
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: fs(13), fontWeight: '600', color: colors.g900 }}
                      >
                        {m.file.name}
                      </Text>
                      <Text style={{ fontSize: fs(11), color: colors.g500 }}>
                        {m.file.size}
                        {m.file.kind === 'img' && !self ? ' · Tippen zum Öffnen' : ''}
                      </Text>
                    </View>
                  </Pressable>
                ) : null}
              </Pressable>

              {isActionOpen && !channel.archived && (
                <View style={{ marginTop: 4 }}>
                  <Pressable
                    onPress={() => {
                      void toggleMessageImportant(channel.id, m.id);
                      setActionMsgId(null);
                    }}
                    style={[
                      styles.pinActionBtn,
                      m.important
                        ? { backgroundColor: colors.red10, borderColor: colors.red }
                        : { backgroundColor: colors.surface, borderColor: colors.navy },
                    ]}
                  >
                    {m.important ? (
                      <>
                        <PinOff size={14} color={colors.red} strokeWidth={2.4} />
                        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.red }}>
                          Wichtig-Markierung entfernen
                        </Text>
                      </>
                    ) : (
                      <>
                        <Pin size={14} color={colors.navy} strokeWidth={2.4} />
                        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
                          Als „Wichtig“ markieren
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

        {isTyping && (
          <View style={[styles.msgWrap, styles.msgOther]}>
            <View
              style={[
                styles.msgBubble,
                { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.chatLine },
              ]}
            >
              <Text style={{ color: colors.chatMuted, fontSize: fs(13) }}>schreibt…</Text>
            </View>
          </View>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chatArea: {
    flex: 1,
  },
  chatAreaContent: {
    padding: 14,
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
  msgWrap: {
    maxWidth: '84%',
    gap: 3,
  },
  msgSelf: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  msgOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  msgMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  badgeDozent: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
    borderWidth: 1,
  },
  badgeImportant: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
    borderWidth: 1,
  },
  msgBubble: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
  },
  msgFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 200,
    maxWidth: 270,
  },
  msgFileIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
