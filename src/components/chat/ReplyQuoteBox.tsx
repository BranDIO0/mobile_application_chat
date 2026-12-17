import { Platform, Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import type { ReplyReference } from '../../data/catalog';
import { useTheme } from '../../theme/theme';

const WEB_WORD_WRAP_STYLE: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ overflowWrap: 'anywhere', wordBreak: 'break-word' } as TextStyle)
    : undefined;

interface ReplyQuoteBoxProps {
  replyTo: ReplyReference;
  isSelfBubble: boolean;
  disabled?: boolean;
  onPress?: () => void;
}

/**
 * Clickable compact quote rendered inside a message bubble.
 * Tapping jumps to the referenced original message in the chat feed.
 */
export function ReplyQuoteBox({
  replyTo,
  isSelfBubble,
  disabled = false,
  onPress,
}: ReplyQuoteBoxProps) {
  const { colors, fs, highContrast } = useTheme();

  const bgColor = isSelfBubble
    ? 'rgba(255, 255, 255, 0.14)'
    : highContrast
      ? colors.bg
      : colors.chatBg;
  const accentColor = isSelfBubble ? '#93c5fd' : colors.navy;
  const senderColor = isSelfBubble ? '#e0f2fe' : colors.navy;
  const snippetColor = isSelfBubble ? 'rgba(255, 255, 255, 0.85)' : colors.g600;

  return (
    <Pressable
      disabled={disabled || !onPress}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Antwort auf ${replyTo.sender}: ${replyTo.snippet}. Tippen um zur Originalnachricht zu springen.`}
      style={({ pressed }) => [
        styles.box,
        {
          backgroundColor: bgColor,
          opacity: pressed && !disabled ? 0.78 : 1,
        },
      ]}
    >
      <View style={[styles.bar, { backgroundColor: accentColor }]} />
      <View style={styles.textCol}>
        <Text numberOfLines={1} style={{ fontSize: fs(11.5), fontWeight: '700', color: senderColor }}>
          {replyTo.sender}
        </Text>
        <Text
          numberOfLines={2}
          style={[{ fontSize: fs(12), color: snippetColor, lineHeight: fs(16) }, WEB_WORD_WRAP_STYLE]}
        >
          {replyTo.snippet}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginBottom: 5,
    minWidth: 140,
    maxWidth: '100%',
  },
  bar: {
    width: 3,
    borderRadius: 99,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
});
