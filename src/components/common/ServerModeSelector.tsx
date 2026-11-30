import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuthContext, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

const SERVER_OPTIONS = [
  { id: 'live' as const, label: 'HSE-Live', msg: 'HSE-Server (www2.hs-esslingen.de) aktiv' },
  { id: 'backup' as const, label: 'Backup-Server', msg: 'Backup-Server (api.chat.throin.de) aktiv' },
  { id: 'mock' as const, label: 'Mockup', msg: 'Mockup-Daten (Lokaler Server) aktiv' },
];

/**
 * Shared 3-way selector for HSE-Live / Backup-Server / Mockup (used in Login, Register, Settings).
 */
export function ServerModeSelector({ disabled }: { disabled?: boolean }) {
  const { serverMode, setServerMode } = useAuthContext();
  const { toast } = useUI();
  const { colors, fs, radii } = useTheme();

  return (
    <View
      style={[
        styles.pillGroup,
        { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
      ]}
    >
      {SERVER_OPTIONS.map((opt) => {
        const active = serverMode === opt.id;
        return (
          <Pressable
            key={opt.id}
            disabled={disabled}
            onPress={() => {
              setServerMode(opt.id);
              toast(opt.msg);
            }}
            style={[
              styles.pillBtn,
              { backgroundColor: active ? colors.navy : 'transparent' },
            ]}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: fs(11.5),
                fontWeight: '700',
                color: active ? '#ffffff' : colors.g600,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pillGroup: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: 1.5,
  },
  pillBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
