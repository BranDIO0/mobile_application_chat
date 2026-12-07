import { useEffect } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LOGO_ASSET, StatusBar } from '../../components/Layout';
import { useAuthContext } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function Splash() {
  const { finishSplash, validatingSession, needsOnlineValidation } = useAuthContext();
  const { colors, fs } = useTheme();

  useEffect(() => {
    if (validatingSession) return;
    const t = setTimeout(finishSplash, 1400);
    return () => clearTimeout(t);
  }, [validatingSession, finishSplash]);

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <StatusBar />
      <Pressable style={styles.splash} onPress={finishSplash} accessibilityLabel="Weiter">
        <Image source={LOGO_ASSET} style={styles.splashLogo} resizeMode="contain" />
        <Text style={[styles.splashName, { color: colors.navy, fontSize: fs(34) }]}>HEy!</Text>
        <Text style={{ color: colors.g500, fontSize: fs(14), marginBottom: 18 }}>
          Hochschul-Kommunikation
        </Text>
        <ActivityIndicator size="small" color={colors.red} />
        <Text style={{ color: colors.g500, fontSize: fs(12), marginTop: 10 }}>
          {needsOnlineValidation
            ? 'Offline – lade gespeicherte Chats…'
            : 'Sitzung wird geprüft…'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splashLogo: {
    width: 112,
    height: 112,
    marginBottom: 12,
  },
  splashName: {
    fontWeight: '800',
    letterSpacing: -0.8,
  },
});
