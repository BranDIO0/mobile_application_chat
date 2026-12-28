import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, Pin, PinOff } from 'lucide-react-native';
import type { Channel } from '../../data/catalog';
import { useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

/**
 * Compact pinned important messages bar below the chat header.
 */
export function PinnedMessagesBar({
  channel,
  onJumpToMessage,
}: {
  channel: Channel;
  onJumpToMessage?: (msgId: string) => void;
}) {
  const { toggleMessageImportant, canToggleImportant } = useServerState();
  const { colors, fs } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const importantMsgs = channel.messages.filter((m) => Boolean(m.important) && !m.deleted);
  if (importantMsgs.length === 0) return null;

  const latest = importantMsgs[importantMsgs.length - 1]!;
  const latestSender = latest.from === 'self' ? 'Du' : latest.from;
  const latestSummary =
    latest.text || (latest.file ? `📎 ${latest.file.name}` : 'Wichtige Nachricht');

  return (
    <View
      style={[
        styles.pinnedBarWrap,
        { backgroundColor: colors.surface, borderBottomColor: colors.chatLine },
      ]}
    >
      <View style={styles.pinnedBarRow}>
        <Pressable
          style={styles.pinnedBarMain}
          onPress={() => {
            if (importantMsgs.length === 1) {
              onJumpToMessage?.(latest.id);
            } else {
              setExpanded((v) => !v);
            }
          }}
        >
          <View style={[styles.pinnedBarIcon, { backgroundColor: colors.warnBg }]}>
            <Pin size={14} color={colors.warn} strokeWidth={2.5} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.warn }} numberOfLines={1}>
              Wichtige Nachricht{importantMsgs.length > 1 ? `en (${importantMsgs.length})` : ''} ·{' '}
              {latestSender}
            </Text>
            <Text
              style={{ fontSize: fs(12.5), fontWeight: '500', color: colors.g900 }}
              numberOfLines={1}
            >
              {latestSummary}
            </Text>
          </View>
        </Pressable>

        {importantMsgs.length > 1 ? (
          <Pressable
            onPress={() => setExpanded((v) => !v)}
            style={[
              styles.pinnedToggleBtn,
              { backgroundColor: colors.chatBg, borderColor: colors.chatLine },
            ]}
          >
            <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.navy }}>
              {expanded ? 'Schließen' : `Alle (${importantMsgs.length})`}
            </Text>
            {expanded ? (
              <ChevronUp size={14} color={colors.navy} />
            ) : (
              <ChevronDown size={14} color={colors.navy} />
            )}
          </Pressable>
        ) : !channel.archived && canToggleImportant(latest) ? (
          <Pressable
            onPress={() => void toggleMessageImportant(channel.id, latest.id, false)}
            style={styles.pinnedUnpinBtn}
            accessibilityLabel="Wichtig-Markierung entfernen"
          >
            <PinOff size={15} color={colors.g500} strokeWidth={2.3} />
          </Pressable>
        ) : null}
      </View>

      {expanded && (
        <ScrollView
          style={[styles.pinnedDropdown, { borderTopColor: colors.line, backgroundColor: colors.bg }]}
        >
          {[...importantMsgs].reverse().map((m) => {
            const sender = m.from === 'self' ? 'Du' : m.from;
            const summary = m.text || (m.file ? `📎 ${m.file.name}` : 'Wichtige Nachricht');
            return (
              <View
                key={m.id}
                style={[
                  styles.pinnedListItem,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <Pressable
                  style={{ flex: 1, minWidth: 0 }}
                  onPress={() => {
                    setExpanded(false);
                    onJumpToMessage?.(m.id);
                  }}
                >
                  <Text style={{ fontSize: fs(11), color: colors.g500 }}>
                    <Text style={{ fontWeight: '700', color: colors.navy }}>{sender}</Text> · {m.time}
                  </Text>
                  <Text style={{ fontSize: fs(12.5), color: colors.g900 }} numberOfLines={1}>
                    {summary}
                  </Text>
                </Pressable>
                {!channel.archived && canToggleImportant(m) && (
                  <Pressable
                    onPress={() => void toggleMessageImportant(channel.id, m.id, false)}
                    style={styles.pinnedUnpinBtn}
                  >
                    <PinOff size={14} color={colors.g500} />
                  </Pressable>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pinnedBarWrap: {
    borderBottomWidth: 1,
  },
  pinnedBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pinnedBarMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  pinnedBarIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(180, 83, 9, 0.28)',
  },
  pinnedToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
  },
  pinnedUnpinBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedDropdown: {
    maxHeight: 175,
    borderTopWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pinnedListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 4,
  },
});
