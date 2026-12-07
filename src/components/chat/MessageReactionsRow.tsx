import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/theme';

interface MessageReactionsRowProps {
  reactions?: Record<string, string[]>;
  currentUserId: string;
  isSelf: boolean;
  disabled?: boolean;
  onToggleReaction?: (emoji: string) => void;
}

/**
 * Compact row of emoji reaction pills with counters rendered below a message.
 * Tapping an active own reaction removes it; tapping another pill adds the user's reaction.
 */
export function MessageReactionsRow({
  reactions,
  currentUserId,
  isSelf,
  disabled = false,
  onToggleReaction,
}: MessageReactionsRowProps) {
  const { colors, fs, highContrast } = useTheme();
  if (!reactions) return null;

  const entries = Object.entries(reactions).filter(([, users]) => users.length > 0);
  if (entries.length === 0) return null;

  const normalizedMe = currentUserId.trim().toLowerCase();

  return (
    <View style={[styles.row, isSelf ? styles.rowSelf : styles.rowOther]}>
      {entries.map(([emoji, users]) => {
        const reactedByMe = users.includes(normalizedMe);
        const pillBg = reactedByMe
          ? highContrast
            ? colors.navy
            : 'rgba(0, 43, 73, 0.12)'
          : colors.surface;
        const pillBorder = reactedByMe ? colors.navy : colors.chatLine;
        const countColor = reactedByMe
          ? highContrast
            ? '#ffffff'
            : colors.navy
          : colors.g700;

        return (
          <Pressable
            key={emoji}
            disabled={disabled || !onToggleReaction}
            onPress={() => onToggleReaction?.(emoji)}
            accessibilityRole="button"
            accessibilityState={{ selected: reactedByMe }}
            accessibilityLabel={
              reactedByMe
                ? `Reaktion ${emoji} (${users.length}), tippen zum Entfernen`
                : `Reaktion ${emoji} (${users.length}), tippen zum Reagieren`
            }
            style={({ pressed }) => [
              styles.pill,
              {
                backgroundColor: pillBg,
                borderColor: pillBorder,
                opacity: pressed && !disabled ? 0.75 : 1,
              },
            ]}
          >
            <Text style={{ fontSize: fs(13) }}>{emoji}</Text>
            <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: countColor }}>
              {users.length}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 2,
  },
  rowSelf: {
    justifyContent: 'flex-end',
  },
  rowOther: {
    justifyContent: 'flex-start',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    borderWidth: 1,
  },
});
