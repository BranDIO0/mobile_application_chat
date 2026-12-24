import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Archive as ArchiveIcon, MessageCircle, Search, X } from 'lucide-react-native';
import type { Channel, Module } from '../../data/catalog';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useTheme } from '../../theme/theme';
import { searchGlobalChatsAndMessages, type GlobalMessageHit } from '../../utils/chatSearch';
import { HighlightedText } from '../common/HighlightedText';

interface GlobalChatSearchProps {
  query: string;
  onChangeQuery: (value: string) => void;
  channels: Channel[];
  moduleOf: (c?: Channel) => Module | undefined;
  /** True while room histories are still being loaded for the search (#84). */
  isLoadingHistories?: boolean;
  onSelectChannel: (channelId: string) => void;
  onSelectMessageHit: (hit: GlobalMessageHit, activeQuery: string) => void;
}

/**
 * Global search bar and results list for the Chats overview screen.
 * Searches channel/group names and message contents across all rooms (including archive).
 * Room histories are loaded by the caller when a search starts; `isLoadingHistories` shows that state.
 */
export function GlobalChatSearch({
  query,
  onChangeQuery,
  channels,
  moduleOf,
  isLoadingHistories = false,
  onSelectChannel,
  onSelectMessageHit,
}: GlobalChatSearchProps) {
  const { colors, fs, radii } = useTheme();
  const debouncedQuery = useDebouncedValue(query, 180);
  const isActive = query.trim().length > 0;

  const results = useMemo(
    () => searchGlobalChatsAndMessages(channels, moduleOf, debouncedQuery),
    [channels, moduleOf, debouncedQuery],
  );

  const totalHits = results.channels.length + results.messages.length;

  return (
    <>
      <View style={[styles.barWrap, { backgroundColor: colors.navy }]}>
        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              borderColor: isActive ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.18)',
              borderRadius: radii.md,
            },
          ]}
        >
          <Search size={16} color="#cbd5e1" strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={onChangeQuery}
            placeholder="Chats & Nachrichten durchsuchen…"
            placeholderTextColor="#94a3b8"
            returnKeyType="search"
            accessibilityLabel="Chats und Nachrichten durchsuchen"
            style={[styles.input, { fontSize: fs(13.5) }]}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => onChangeQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Suche zurücksetzen"
              style={styles.clearBtn}
            >
              <X size={15} color="#ffffff" strokeWidth={2.4} />
            </Pressable>
          )}
        </View>
      </View>

      {isActive && (
        <ScrollView
          style={[styles.resultsList, { backgroundColor: colors.bg }]}
          contentContainerStyle={styles.resultsContent}
          keyboardShouldPersistTaps="handled"
        >
          {isLoadingHistories ? (
            <View style={styles.loadingRow} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={colors.g500} />
              <Text style={{ fontSize: fs(12.5), color: colors.g500 }}>
                Alle Räume werden durchsucht…
              </Text>
            </View>
          ) : null}

          {debouncedQuery && totalHits === 0 && !isLoadingHistories ? (
            <View style={styles.emptyBox}>
              <Search size={30} color={colors.g400} strokeWidth={1.8} />
              <Text style={{ fontSize: fs(15), fontWeight: '700', color: colors.g700 }}>
                Keine Treffer gefunden
              </Text>
              <Text style={{ fontSize: fs(13), color: colors.g500, textAlign: 'center' }}>
                Keine Chats oder Nachrichten für „{debouncedQuery}“.
              </Text>
            </View>
          ) : null}

          {results.channels.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.g500, fontSize: fs(11.5) }]}>
                CHATS & GRUPPEN ({results.channels.length})
              </Text>
              {results.channels.map(({ channel: ch, subtitle }) => (
                <Pressable
                  key={`ch-${ch.id}`}
                  onPress={() => onSelectChannel(ch.id)}
                  style={({ pressed }) => [
                    styles.cardRow,
                    {
                      backgroundColor: pressed ? colors.chatBg : colors.surface,
                      borderColor: colors.line,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: colors.chatBg }]}>
                    {ch.archived ? (
                      <ArchiveIcon size={17} color={colors.warn} />
                    ) : (
                      <MessageCircle size={17} color={colors.navy} />
                    )}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <HighlightedText
                      text={ch.name}
                      query={debouncedQuery}
                      numberOfLines={1}
                      style={{ fontSize: fs(14), fontWeight: '700', color: colors.g900 }}
                    />
                    <HighlightedText
                      text={subtitle}
                      query={debouncedQuery}
                      numberOfLines={1}
                      style={{ fontSize: fs(12), color: colors.g500 }}
                    />
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          {results.messages.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.g500, fontSize: fs(11.5) }]}>
                NACHRICHTEN ({results.messages.length})
              </Text>
              {results.messages.map((hit) => (
                <Pressable
                  key={`msg-${hit.channel.id}-${hit.msg.id}`}
                  onPress={() => onSelectMessageHit(hit, debouncedQuery)}
                  style={({ pressed }) => [
                    styles.msgHitCard,
                    {
                      backgroundColor: pressed ? colors.chatBg : colors.surface,
                      borderColor: colors.line,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <View style={styles.msgHitHeader}>
                    <Text
                      numberOfLines={1}
                      style={{ flex: 1, fontSize: fs(12.5), fontWeight: '700', color: colors.navy }}
                    >
                      {hit.channelTitle}
                    </Text>
                    <Text style={{ fontSize: fs(11), color: colors.g500 }}>
                      {hit.dateTimeLabel}
                    </Text>
                  </View>
                  <Text numberOfLines={2} style={{ fontSize: fs(13), color: colors.g700, lineHeight: fs(18) }}>
                    <Text style={{ fontWeight: '600', color: colors.g900 }}>{hit.senderLabel}: </Text>
                    <HighlightedText
                      text={hit.snippet}
                      query={debouncedQuery}
                      style={{ fontSize: fs(13), color: colors.g700 }}
                    />
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  barWrap: {
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    height: 38,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    color: '#ffffff',
    paddingVertical: 4,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsList: {
    flex: 1,
  },
  resultsContent: {
    padding: 14,
    gap: 14,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    paddingHorizontal: 20,
    gap: 8,
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 2,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgHitCard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 4,
  },
  msgHitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
