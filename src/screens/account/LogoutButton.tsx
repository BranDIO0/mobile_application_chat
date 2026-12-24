import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LogOut } from 'lucide-react-native';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useAuthContext, useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function LogoutButton({
  variant = 'danger',
  showIcon = false,
}: {
  variant?: 'danger' | 'secondary';
  showIcon?: boolean;
}) {
  const { logout } = useAuthContext();
  const { outboxQueue, isOffline, flushOutboxQueue, flushingOutbox } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [open, setOpen] = useState(false);

  const isDanger = variant === 'danger';
  // Offline geschriebene Nachrichten in der Warteschlange gehen beim Abmelden verloren.
  const pendingCount = outboxQueue.length;
  const hasPending = pendingCount > 0;

  const pendingWarning = hasPending ? (
    <View
      style={[
        styles.pendingBox,
        { backgroundColor: colors.warnBg, borderColor: 'rgba(180, 83, 9, 0.35)' },
      ]}
    >
      <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.warn, textAlign: 'center' }}>
        {pendingCount === 1
          ? 'Du hast 1 Nachricht, die noch nicht gesendet wurde.'
          : `Du hast ${pendingCount} Nachrichten, die noch nicht gesendet wurden.`}
      </Text>
      <Text style={{ fontSize: fs(12), color: colors.g700, textAlign: 'center' }}>
        {isOffline
          ? 'Du bist offline. Senden ist erst wieder möglich, wenn du online bist. Beim Abmelden gehen sie verloren.'
          : 'Sende sie jetzt, sonst gehen sie beim Abmelden verloren.'}
      </Text>
    </View>
  ) : undefined;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.actionBtn,
          {
            backgroundColor: isDanger ? colors.red10 : colors.input,
            borderColor: isDanger ? 'rgba(227, 0, 57, 0.3)' : colors.line,
            borderRadius: radii.md,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        {showIcon && <LogOut size={18} color={isDanger ? colors.red : colors.g900} />}
        <Text
          style={{
            fontSize: fs(14),
            fontWeight: '700',
            color: isDanger ? colors.red : colors.g900,
          }}
        >
          Abmelden
        </Text>
      </Pressable>

      <ConfirmDialog
        visible={open}
        icon={<LogOut size={30} color={colors.red} />}
        title="Abmelden?"
        description="Möchtest du dich wirklich abmelden? Lokale Caches und Entwürfe werden gelöscht."
        confirmLabel={hasPending ? 'Verwerfen und abmelden' : 'Abmelden'}
        busyLabel="Melde ab…"
        warningBox={pendingWarning}
        extraAction={
          hasPending
            ? {
                label: 'Jetzt senden',
                busyLabel: 'Wird gesendet…',
                disabled: isOffline,
                busy: flushingOutbox,
                // Nach dem Senden bleibt der Dialog offen; ist die Schlange leer, wird er
                // automatisch zum normalen Abmelde-Dialog.
                onPress: flushOutboxQueue,
              }
            : undefined
        }
        onConfirm={logout}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  actionBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
  },
  pendingBox: {
    width: '100%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
    marginTop: 4,
  },
});
