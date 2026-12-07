import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Forward, Search, SendHorizontal, X } from 'lucide-react-native';
import type { Channel, Module, Msg } from '../../data/catalog';
import { useTheme } from '../../theme/theme';

interface ForwardMessageModalProps {
  messages: Msg[] | null;
  channels: Channel[];
  currentChannelId: string;
  moduleOf: (c?: Channel) => Module | undefined;
  onForwardToChannel: (targetChannelId: string, messages: Msg[]) => Promise<boolean>;
  onClose: () => void;
}

/**
 * Modal for selecting a target writable chat room to forward one or multiple messages into.
 */
export function ForwardMessageModal({
  messages,
  channels,
  currentChannelId,
  moduleOf,
  onForwardToChannel,
  onClose,
}: ForwardMessageModalProps) {
  const { colors, fs, radii } = useTheme();
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const writableChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels
      .filter((c) => !c.archived)
      .filter((c) => {
        if (!q) return true;
        const mod = moduleOf(c);
        const hay = `${c.name} ${mod?.short ?? ''} ${mod?.full ?? ''} #${c.chatid}`.toLowerCase();
        return hay.includes(q);
      });
  }, [channels, moduleOf, query]);

  const handleClose = () => {
    if (busyId) return;
    setQuery('');
    onClose();
  };

  const count = messages?.length ?? 0;
  const previewText =
    count === 1 && messages?.[0]
      ? messages[0].text?.trim() || (messages[0].file ? `📎 ${messages[0].file.name}` : 'Nachricht')
      : `${count} ausgewählte Nachrichten`;

  return (
    <Modal visible={Boolean(messages && messages.length > 0)} transparent animationType="fade" onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        {messages && messages.length > 0 && (
          <Pressable
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <Forward size={18} color={colors.navy} strokeWidth={2.4} />
                <Text style={{ fontSize: fs(16), fontWeight: '700', color: colors.g900 }}>
                  {count === 1 ? 'Nachricht weiterleiten' : `${count} Nachrichten weiterleiten`}
                </Text>
              </View>
              <Pressable
                onPress={handleClose}
                accessibilityRole="button"
                accessibilityLabel="Schließen"
                style={styles.closeBtn}
              >
                <X size={18} color={colors.g500} />
              </Pressable>
            </View>

            <View style={[styles.previewBox, { backgroundColor: colors.bg, borderColor: colors.line }]}>
              <Text numberOfLines={2} style={{ fontSize: fs(12.5), color: colors.g700 }}>
                {previewText}
              </Text>
            </View>

            <View style={[styles.searchBox, { backgroundColor: colors.input, borderRadius: radii.md }]}>
              <Search size={16} color={colors.g500} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Ziel-Chat suchen…"
                placeholderTextColor={colors.g500}
                style={[styles.searchInput, { color: colors.g900, fontSize: fs(13.5) }]}
              />
            </View>

            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {writableChannels.length === 0 ? (
                <Text style={{ fontSize: fs(13), color: colors.g500, textAlign: 'center', paddingVertical: 18 }}>
                  Keine aktiven Chats gefunden.
                </Text>
              ) : (
                writableChannels.map((c) => {
                  const mod = moduleOf(c);
                  const subtitle = mod
                    ? `${mod.short} · #${c.chatid}`
                    : `Eigene Gruppe · #${c.chatid}`;
                  const isCurrent = c.id === currentChannelId;
                  const isBusy = busyId === c.id;

                  return (
                    <Pressable
                      key={c.id}
                      disabled={Boolean(busyId)}
                      onPress={async () => {
                        setBusyId(c.id);
                        try {
                          await onForwardToChannel(c.id, messages);
                          setQuery('');
                          onClose();
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.roomRow,
                        {
                          backgroundColor: pressed ? colors.bg : colors.surface,
                          borderColor: colors.line,
                          opacity: busyId && !isBusy ? 0.55 : 1,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: fs(14), fontWeight: '600', color: colors.g900 }}
                        >
                          {c.name}
                          {isCurrent ? ' (Aktueller Chat)' : ''}
                        </Text>
                        <Text numberOfLines={1} style={{ fontSize: fs(11.5), color: colors.g500 }}>
                          {subtitle}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.sendPill,
                          { backgroundColor: colors.navy, borderRadius: radii.pill },
                        ]}
                      >
                        <SendHorizontal size={13} color="#ffffff" />
                        <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: '#ffffff' }}>
                          {isBusy ? '…' : 'Senden'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    height: 38,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 4,
  },
  list: {
    maxHeight: 280,
  },
  listContent: {
    gap: 6,
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  sendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
