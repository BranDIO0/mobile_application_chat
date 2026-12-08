import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FileText, Image as ImageIcon, Pin } from 'lucide-react-native';
import type { FileAtt, Msg } from '../../data/catalog';
import { useTheme } from '../../theme/theme';
import { HighlightedText } from '../common/HighlightedText';
import { MessageStatusBadge } from './MessageStatusBadge';

interface MessageMetaRowProps {
  message: Msg;
  channelId: string;
  onRetry: (channelId: string, msgId: string) => void;
}

/**
 * Compact header row above a message bubble (Dozent badge, Wichtig badge, sender/time, status).
 */
export function MessageMetaRow({ message: m, channelId, onRetry }: MessageMetaRowProps) {
  const { colors, fs, highContrast } = useTheme();
  const self = m.from === 'self';

  return (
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
          <Text style={{ fontSize: fs(9.5), fontWeight: '700', color: colors.warn }}>Wichtig</Text>
        </View>
      )}
      <Text style={{ fontSize: fs(11), color: colors.chatMuted }}>
        {self ? 'Du' : m.from} · {m.time}
      </Text>
      {self && <MessageStatusBadge msg={m} channelId={channelId} onRetry={onRetry} />}
    </View>
  );
}

interface MessageFileCardProps {
  file: FileAtt;
  isSelf: boolean;
  isHighlighted: boolean;
  isMenuTarget: boolean;
  searchQuery?: string;
  onPress: () => void;
  onLongPress: () => void;
}

/**
 * File / image attachment card rendered below or instead of a text bubble.
 */
export function MessageFileCard({
  file,
  isSelf,
  isHighlighted,
  isMenuTarget,
  searchQuery,
  onPress,
  onLongPress,
}: MessageFileCardProps) {
  const { colors, fs } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={[
        styles.msgFileCard,
        {
          backgroundColor: colors.surface,
          borderColor: isHighlighted ? colors.red : isMenuTarget ? colors.navy : colors.chatLine,
        },
      ]}
    >
      <View style={[styles.msgFileIcon, { backgroundColor: colors.chatBg }]}>
        {file.kind === 'img' ? (
          <ImageIcon size={18} color={colors.navy} />
        ) : (
          <FileText size={18} color={colors.navy} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <HighlightedText
          text={file.name}
          query={searchQuery}
          numberOfLines={1}
          style={{ fontSize: fs(13), fontWeight: '600', color: colors.g900 }}
        />
        <Text style={{ fontSize: fs(11), color: colors.g500 }}>
          {file.size}
          {file.kind === 'img' && !isSelf ? ' · Tippen zum Öffnen' : ''}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
});
