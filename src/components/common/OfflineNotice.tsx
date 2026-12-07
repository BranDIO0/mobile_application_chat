import { StyleSheet, Text, View } from 'react-native';
import { WifiOff } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';

interface OfflineNoticeProps {
  message?: string;
}

/**
 * Compact inline notice shown in forms/screens whose actions require an active server connection.
 */
export function OfflineNotice({
  message = 'Offline – diese Aktion erfordert eine aktive Serververbindung.',
}: OfflineNoticeProps) {
  const { colors, fs, radii } = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.box,
        {
          backgroundColor: colors.warnBg,
          borderColor: 'rgba(180, 83, 9, 0.3)',
          borderRadius: radii.md,
        },
      ]}
    >
      <WifiOff size={15} color={colors.warn} strokeWidth={2.3} />
      <Text style={{ flex: 1, fontSize: fs(12), fontWeight: '600', color: colors.warn }}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
  },
});
