import type { StyleProp, TextStyle } from 'react-native';
import { Text } from 'react-native';
import { useTheme } from '../../theme/theme';
import { splitTextByHighlight } from '../../utils/chatSearch';

interface HighlightedTextProps {
  text: string;
  query?: string;
  tone?: 'light' | 'dark';
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
}

/**
 * Renders `text` with case-insensitive visual highlights for all occurrences of `query`.
 * Supports light surfaces (search snippets / incoming bubbles) and dark navy self-bubbles.
 */
export function HighlightedText({
  text,
  query,
  tone = 'light',
  numberOfLines,
  style,
}: HighlightedTextProps) {
  const { highContrast } = useTheme();
  const cleanQuery = query?.trim() ?? '';

  if (!cleanQuery) {
    return (
      <Text numberOfLines={numberOfLines} style={style}>
        {text}
      </Text>
    );
  }

  const segments = splitTextByHighlight(text, cleanQuery);
  const highlightStyle: TextStyle =
    tone === 'dark'
      ? {
          backgroundColor: highContrast ? '#fde047' : '#facc15',
          color: '#101828',
          fontWeight: '700',
        }
      : {
          backgroundColor: highContrast ? '#fde047' : '#fef08a',
          color: '#101828',
          fontWeight: '700',
        };

  return (
    <Text numberOfLines={numberOfLines} style={style}>
      {segments.map((seg, idx) =>
        seg.match ? (
          <Text key={idx} style={highlightStyle}>
            {seg.text}
          </Text>
        ) : (
          seg.text
        ),
      )}
    </Text>
  );
}
