import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Reply, X } from 'lucide-react-native';
import type { ReplyReference } from '../../data/catalog';
import { useTheme } from '../../theme/theme';

interface ReplyPreviewBarProps {
  replyTo: ReplyReference;
  onCancel: () => void;
}

/**
 * Cancelable preview banner rendered above `InputBar` when replying to a message.
 */
export function ReplyPreviewBar({ replyTo, onCancel }: ReplyPreviewBarProps) {
  const { colors, fs } = useTheme();

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.bg, borderTopColor: colors.line },
      ]}
    >
      <View style={[styles.accent, { backgroundColor: colors.red }]} />
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Reply size={13} color={colors.navy} strokeWidth={2.4} />
          <Text
            numberOfLines={1}
            style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}
          >
            Antwort an {replyTo.sender}
          </Text>
        </View>
        <Text numberOfLines={1} style={{ fontSize: fs(12.5), color: colors.g600 }}>
          {replyTo.snippet}
        </Text>
      </View>
      <Pressable
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel="Antwort abbrechen"
        style={({ pressed }) => [
          styles.cancelBtn,
          { backgroundColor: colors.input, opacity: pressed ? 0.75 : 1 },
        ]}
      >
        <X size={15} color={colors.g700} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  accent: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 99,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cancelBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
