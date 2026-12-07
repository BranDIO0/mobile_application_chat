import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';

interface ChatSearchBarProps {
  query: string;
  debouncedQuery: string;
  matchCount: number;
  activeIndex: number;
  onChangeQuery: (value: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

/**
 * Compact in-chat search toolbar rendered below `SubHeader` with live match count,
 * prev/next jump buttons, clear button (`×`), and an empty-state indicator.
 */
export function ChatSearchBar({
  query,
  debouncedQuery,
  matchCount,
  activeIndex,
  onChangeQuery,
  onPrev,
  onNext,
  onClose,
}: ChatSearchBarProps) {
  const { colors, fs, radii } = useTheme();
  const hasDebouncedQuery = debouncedQuery.trim().length > 0;
  const hasMatches = matchCount > 0;

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.surface, borderBottomColor: colors.chatLine },
      ]}
    >
      <View style={styles.mainRow}>
        <View
          style={[
            styles.inputWrap,
            { backgroundColor: colors.input, borderRadius: radii.md },
          ]}
        >
          <Search size={15} color={colors.g500} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={onChangeQuery}
            autoFocus
            placeholder="Im Chat suchen…"
            placeholderTextColor={colors.g500}
            returnKeyType="search"
            onSubmitEditing={hasMatches ? onNext : undefined}
            accessibilityLabel="Im aktuellen Chat suchen"
            style={[styles.input, { color: colors.g900, fontSize: fs(13.5) }]}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => onChangeQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Suchbegriff löschen"
              style={styles.clearBtn}
            >
              <X size={14} color={colors.g600} strokeWidth={2.4} />
            </Pressable>
          )}
        </View>

        {hasDebouncedQuery && hasMatches && (
          <Text
            style={{
              fontSize: fs(12),
              fontWeight: '700',
              color: colors.navy,
              minWidth: 38,
              textAlign: 'center',
            }}
          >
            {activeIndex + 1} / {matchCount}
          </Text>
        )}

        <View style={styles.navBtns}>
          <Pressable
            disabled={!hasMatches}
            onPress={onPrev}
            accessibilityRole="button"
            accessibilityLabel="Vorheriger Treffer"
            style={[
              styles.iconBtn,
              { backgroundColor: colors.chatBg, opacity: hasMatches ? 1 : 0.4 },
            ]}
          >
            <ChevronUp size={17} color={colors.navy} strokeWidth={2.4} />
          </Pressable>
          <Pressable
            disabled={!hasMatches}
            onPress={onNext}
            accessibilityRole="button"
            accessibilityLabel="Nächster Treffer"
            style={[
              styles.iconBtn,
              { backgroundColor: colors.chatBg, opacity: hasMatches ? 1 : 0.4 },
            ]}
          >
            <ChevronDown size={17} color={colors.navy} strokeWidth={2.4} />
          </Pressable>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Suche schließen"
            style={[styles.iconBtn, { backgroundColor: colors.input }]}
          >
            <X size={16} color={colors.g700} strokeWidth={2.4} />
          </Pressable>
        </View>
      </View>

      {hasDebouncedQuery && !hasMatches && (
        <Text style={{ fontSize: fs(12), color: colors.red, fontWeight: '600', paddingHorizontal: 2 }}>
          Keine Treffer gefunden für „{debouncedQuery}“
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 6,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 36,
  },
  input: {
    flex: 1,
    paddingVertical: 4,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
