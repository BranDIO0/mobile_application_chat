import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RotateCcw, WifiOff } from 'lucide-react-native';
import { useAuthContext, useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

/** Visible outage, exponential backoff, and offline outbox synchronization banner. */
export function ConnectionBanner() {
  const { token } = useAuthContext();
  const {
    hasConnectionOutage,
    isOffline,
    simulatedOffline,
    consecutivePollErrors,
    nextRetryDelayMs,
    retryConnectionNow,
    isSyncing,
    outboxQueue,
    flushingOutbox,
  } = useServerState();
  const { colors, fs } = useTheme();

  if (!token) return null;

  const queuedCount = outboxQueue.length;
  if (!hasConnectionOutage && !flushingOutbox && queuedCount === 0) return null;

  const retrySec = Math.round(nextRetryDelayMs / 1000);

  if (!hasConnectionOutage && (flushingOutbox || queuedCount > 0)) {
    return (
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.banner,
          { backgroundColor: colors.successBg, borderBottomColor: 'rgba(5, 150, 105, 0.25)' },
        ]}
      >
        <ActivityIndicator size="small" color={colors.success} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.success, fontSize: fs(12), fontWeight: '700' }}>
            Verbindung wiederhergestellt · Synchronisiere…
          </Text>
          <Text style={{ color: colors.success, fontSize: fs(11), opacity: 0.9 }}>
            {queuedCount === 1
              ? '1 Nachricht aus der Warteschleife wird gesendet'
              : `${queuedCount} Nachrichten aus der Warteschleife werden gesendet`}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        { backgroundColor: colors.warnBg, borderBottomColor: 'rgba(180, 83, 9, 0.28)' },
      ]}
    >
      <WifiOff size={16} color={colors.warn} strokeWidth={2.4} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.warn, fontSize: fs(12), fontWeight: '700' }}>
          {isOffline
            ? 'Keine Verbindung zum Server – Offline-Modus'
            : 'Keine Verbindung zum Server'}
        </Text>
        <Text style={{ color: colors.warn, fontSize: fs(11), opacity: 0.92 }}>
          {isOffline
            ? queuedCount > 0
              ? `${queuedCount} Nachricht(en) in Warteschleife · Versand folgt automatisch`
              : 'Gespeicherte Chats bleiben lesbar. Neue Nachrichten werden in der Warteschleife gespeichert.'
            : `${consecutivePollErrors}× fehlgeschlagen · Nächster Versuch in ${retrySec}s`}
        </Text>
      </View>
      <Pressable
        disabled={isSyncing}
        onPress={() => void retryConnectionNow()}
        style={({ pressed }) => [
          styles.btn,
          { backgroundColor: colors.warn, opacity: isSyncing ? 0.6 : pressed ? 0.85 : 1 },
        ]}
      >
        <RotateCcw size={12} color="#ffffff" strokeWidth={2.4} />
        <Text style={{ color: '#ffffff', fontSize: fs(11), fontWeight: '700' }}>
          {simulatedOffline ? 'Online gehen' : 'Prüfen'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
  },
});
