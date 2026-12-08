import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, Check, CheckCheck, Clock, RotateCcw } from 'lucide-react-native';
import type { Msg } from '../../data/catalog';
import { useTheme } from '../../theme/theme';

export function MessageStatusBadge({
  msg,
  channelId,
  onRetry,
  dark = false,
}: {
  dark?: boolean;
  msg: Msg;
  channelId: string;
  onRetry: (chId: string, msgId: string) => void;
}) {
  const { colors, fs } = useTheme();
  const statusColor = dark ? '#dbeaf5' : colors.chatMuted;
  if (msg.from !== 'self') return null;
  const status = msg.deliveryStatus ?? 'synced';

  switch (status) {
    case 'sending':
      return (
        <View style={styles.msgStatusRow}>
          <ActivityIndicator size={11} color={statusColor} />
          <Text style={{ fontSize: fs(10.5), color: statusColor, fontWeight: '600' }}>
            Senden…
          </Text>
        </View>
      );
    case 'queued':
      return (
        <View
          style={[
            styles.msgStatusPill,
            { backgroundColor: colors.warnBg, borderColor: 'rgba(180, 83, 9, 0.28)' },
          ]}
        >
          <Clock size={11} color={colors.warn} strokeWidth={2.3} />
          <Text style={{ fontSize: fs(10), color: colors.warn, fontWeight: '700' }}>In Schleife</Text>
        </View>
      );
    case 'sent':
      return <Check size={14} color={statusColor} strokeWidth={2.5} />;
    case 'failed':
      return (
        <Pressable
          onPress={() => onRetry(channelId, msg.id)}
          style={[
            styles.msgStatusPill,
            { backgroundColor: colors.red10, borderColor: 'rgba(227, 0, 57, 0.35)' },
          ]}
        >
          <AlertCircle size={12} color={colors.red} strokeWidth={2.4} />
          <Text style={{ fontSize: fs(10), color: colors.red, fontWeight: '700' }}>
            Fehler · Erneut
          </Text>
          <RotateCcw size={11} color={colors.red} strokeWidth={2.4} />
        </Pressable>
      );
    case 'synced':
    default:
      return <CheckCheck size={14} color={dark ? '#dbeaf5' : colors.navy} strokeWidth={2.4} />;
  }
}

const styles = StyleSheet.create({
  msgStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  msgStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 9999,
    borderWidth: 1,
  },
});
