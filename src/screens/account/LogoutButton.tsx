import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { LogOut } from 'lucide-react-native';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useAuthContext } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function LogoutButton({
  variant = 'danger',
  showIcon = false,
}: {
  variant?: 'danger' | 'secondary';
  showIcon?: boolean;
}) {
  const { logout } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const [open, setOpen] = useState(false);

  const isDanger = variant === 'danger';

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
        confirmLabel="Abmelden"
        busyLabel="Melde ab…"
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
});
