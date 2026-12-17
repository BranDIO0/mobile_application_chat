import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FileText, Pin } from 'lucide-react-native';
import type { FileAtt, Msg } from '../../data/catalog';
import { useTheme } from '../../theme/theme';
import { HighlightedText } from '../common/HighlightedText';
import { ChatAudioAttachment } from './ChatAudioAttachment';
import { ChatImageAttachment } from './ChatImageAttachment';
import { MessageStatusBadge } from './MessageStatusBadge';

interface MessageMetaRowProps {
  message: Msg;
}

/**
 * Header containing sender identity and role/pin badges; time lives inside the message.
 */
export function MessageMetaRow({ message: m }: MessageMetaRowProps) {
  const { colors, fs, highContrast } = useTheme();
  const self = m.from === 'self';
  if (self && !m.dozent && !m.important) return null;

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
      {!self && (
        <Text style={{ fontSize: fs(11), color: colors.chatMuted }}>{m.from}</Text>
      )}
    </View>
  );
}

interface MessageFooterProps {
  message: Msg;
  channelId: string;
  onRetry: (channelId: string, msgId: string) => void;
  dark?: boolean;
  inline?: boolean;
}

/** Time and delivery state share a dedicated bottom row without overlapping content. */
export function MessageFooter({ message, channelId, onRetry, dark = false, inline = false }: MessageFooterProps) {
  const { colors, fs } = useTheme();
  const color = dark ? '#dbeaf5' : colors.chatMuted;
  return (
    <View style={[styles.messageFooter, inline && { marginTop: 0, flexShrink: 0 }]}>
      <Text style={{ fontSize: fs(10.5), color }}>{message.time}</Text>
      <MessageStatusBadge msg={message} channelId={channelId} onRetry={onRetry} dark={dark} />
    </View>
  );
}

interface MessageFileCardProps {
  footer?: ReactNode;
  embedded?: boolean;
  channelId: string;
  selecting?: boolean;
  onImageWidthChange?: (width: number) => void;
  file: FileAtt;
  isSelf: boolean;
  isHighlighted: boolean;
  isMenuTarget: boolean;
  searchQuery?: string;
  onPress: () => void;
  onLongPress: () => void;
}

/**
 * Attachment action, optionally embedded in the same bubble as its caption.
 */
export function MessageFileCard({
  file,
  footer,
  embedded = false,
  channelId,
  selecting,
  onImageWidthChange,
  isSelf,
  isHighlighted,
  isMenuTarget,
  searchQuery,
  onPress,
  onLongPress,
}: MessageFileCardProps) {
  const { colors, fs } = useTheme();

  const dark = embedded && isSelf;
  if (file.kind === 'img') {
    return <ChatImageAttachment file={file} channelId={channelId} dark={dark} selecting={selecting} onWidthChange={onImageWidthChange} onPress={onPress} onLongPress={onLongPress} />;
  }
  if (file.kind === 'audio') {
    return <ChatAudioAttachment file={file} channelId={channelId} dark={dark} selecting={selecting} onPress={onPress} onLongPress={onLongPress} footer={footer} />;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${file.name} öffnen`}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={[
        embedded ? styles.embeddedFile : styles.msgFileCard,
        !embedded && {
          backgroundColor: colors.surface,
          borderColor: isHighlighted ? colors.red : isMenuTarget ? colors.navy : colors.chatLine,
        },
      ]}
    >
      <View style={styles.fileContentRow}>
        <View style={[styles.msgFileIcon, { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : colors.chatBg }]}>
          <FileText size={18} color={dark ? '#ffffff' : colors.navy} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <HighlightedText
            text={file.name}
            query={searchQuery}
            tone={dark ? 'dark' : 'light'}
            numberOfLines={1}
            style={{ fontSize: fs(13), fontWeight: '600', color: dark ? '#ffffff' : colors.g900 }}
          />
          <Text style={{ fontSize: fs(11), color: dark ? '#dbeaf5' : colors.chatMuted }}>
            {file.size}
          </Text>
        </View>
      </View>
      {footer}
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
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 4,
  },
  fileContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  embeddedFile: {
    alignSelf: 'stretch',
    paddingVertical: 4,
    minHeight: 44,
  },
  msgFileCard: {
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
