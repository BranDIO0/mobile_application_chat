import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronUp, Plus } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🎉'];

const EXTRA_EMOJIS = [
  '🔥', '👏', '🙌', '✅', '👀', '🤔',
  '💡', '📚', '📝', '💻', '☕', '🚀',
  '🙏', '💯', '😅', '🤯', '🥳', '😎',
  '🤝', '⭐', '📌', '❓', '❗', '💪',
];

interface EmojiQuickBarProps {
  activeEmojis: ReadonlySet<string>;
  onSelectEmoji: (emoji: string) => void;
}

/**
 * Compact emoji quick-reaction row with an expandable inline emoji picker
 * rendered inside `MessageContextMenu`.
 */
export function EmojiQuickBar({ activeEmojis, onSelectEmoji }: EmojiQuickBarProps) {
  const { colors, fs, radii } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);

  const renderEmojiBtn = (emoji: string) => {
    const active = activeEmojis.has(emoji);
    return (
      <Pressable
        key={emoji}
        onPress={() => onSelectEmoji(emoji)}
        accessibilityRole="button"
        accessibilityLabel={
          active ? `Reaktion ${emoji} entfernen` : `Mit ${emoji} reagieren`
        }
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.emojiBtn,
          {
            backgroundColor: active ? colors.red10 : colors.bg,
            borderColor: active ? colors.red : colors.line,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <Text style={{ fontSize: fs(20) }}>{emoji}</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.quickRow}>
        {QUICK_EMOJIS.map(renderEmojiBtn)}
        <Pressable
          onPress={() => setPickerOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={
            pickerOpen ? 'Emoji-Auswahl schließen' : 'Weitere Emojis anzeigen'
          }
          style={({ pressed }) => [
            styles.emojiBtn,
            {
              backgroundColor: pickerOpen ? colors.navy : colors.input,
              borderColor: pickerOpen ? colors.navy : colors.line,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          {pickerOpen ? (
            <ChevronUp size={18} color="#ffffff" strokeWidth={2.4} />
          ) : (
            <Plus size={18} color={colors.g700} strokeWidth={2.4} />
          )}
        </Pressable>
      </View>

      {pickerOpen && (
        <View
          style={[
            styles.pickerGrid,
            {
              backgroundColor: colors.bg,
              borderColor: colors.line,
              borderRadius: radii.md,
            },
          ]}
        >
          {EXTRA_EMOJIS.map(renderEmojiBtn)}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  emojiBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    padding: 8,
    borderWidth: 1,
  },
});
