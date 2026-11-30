import type { ReactNode } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Wifi, WifiOff } from 'lucide-react-native';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { ConnectionBanner } from './ConnectionBanner';

// eslint-disable-next-line @typescript-eslint/no-require-imports
export const LOGO_ASSET: ImageSourcePropType = require('../../../assets/hey-logo.png');

export function StatusBar({ chat = false }: { chat?: boolean } = {}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View
      style={{
        height: Math.max(insets.top, Platform.OS === 'web' ? 6 : 0),
        backgroundColor: chat ? colors.navy : colors.bg,
      }}
    >
      <ExpoStatusBar style={chat ? 'light' : 'dark'} />
    </View>
  );
}

export function BackBtn({
  onClick,
  icon,
  light = false,
}: {
  onClick?: () => void;
  icon?: ReactNode;
  light?: boolean;
}) {
  const { back } = useUI();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onClick ?? back}
      accessibilityRole="button"
      accessibilityLabel="Zurück zum vorherigen Bildschirm"
      style={({ pressed }) => [
        styles.iconBtn,
        pressed && { backgroundColor: light ? 'rgba(255,255,255,0.14)' : colors.input },
      ]}
    >
      {icon ?? <ChevronLeft size={26} strokeWidth={2.2} color={light ? '#ffffff' : colors.g900} />}
    </Pressable>
  );
}

/**
 * Main tab-root header displaying the screen title, HEy! logo right next to the title,
 * offline simulation toggle, and profile avatar.
 */
export function MainHeader({ title }: { title: string }) {
  const { navigate, stack } = useUI();
  const { displayName } = useAuthContext();
  const { isOffline, toggleSimulatedOffline } = useServerState();
  const { colors, fs } = useTheme();

  return (
    <>
      <StatusBar />
      <View style={[styles.mainHeader, { backgroundColor: colors.bg }]}>
        {stack.length > 1 && <BackBtn />}
        <View style={styles.mainHeaderTitleWrap}>
          <Text
            numberOfLines={1}
            style={[styles.mainHeaderTitle, { color: colors.g900, fontSize: fs(25) }]}
          >
            {title}
          </Text>
          <Image source={LOGO_ASSET} style={styles.mainHeaderLogo} resizeMode="contain" />
        </View>
        <Pressable
          onPress={toggleSimulatedOffline}
          accessibilityRole="button"
          accessibilityLabel={isOffline ? 'Offline-Modus ausschalten' : 'Offline-Modus simulieren'}
          style={({ pressed }) => [
            styles.offlineChipBtn,
            {
              backgroundColor: isOffline ? colors.red : 'transparent',
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          {isOffline ? (
            <>
              <WifiOff size={14} color="#ffffff" strokeWidth={2.5} />
              <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '700' }}>OFFLINE</Text>
            </>
          ) : (
            <Wifi size={18} color={colors.g600} strokeWidth={2.2} />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Profil von ${displayName.trim()}`}
          onPress={() => navigate('profile')}
          style={({ pressed }) => [
            styles.avatar,
            { backgroundColor: colors.red, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[styles.avatarText, { fontSize: fs(17) }]}>
            {displayName.trim()[0]?.toUpperCase() ?? 'A'}
          </Text>
        </Pressable>
      </View>
      <ConnectionBanner />
    </>
  );
}

export function SubHeader({
  title,
  sub,
  back = true,
  backIcon,
  tone = 'default',
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  back?: boolean;
  backIcon?: ReactNode;
  tone?: 'default' | 'chat';
  children?: ReactNode;
}) {
  const { colors, fs } = useTheme();
  const isChat = tone === 'chat';

  return (
    <>
      <StatusBar chat={isChat} />
      <View
        style={[
          styles.subHeader,
          {
            backgroundColor: isChat ? colors.navy : colors.bg,
            borderBottomColor: isChat ? colors.navyLine : colors.line,
            paddingLeft: back ? 6 : 18,
          },
        ]}
      >
        {back && <BackBtn icon={backIcon} light={isChat} />}
        <View style={{ flex: 1, minWidth: 0 }}>
          {typeof title === 'string' ? (
            <Text
              numberOfLines={1}
              style={{
                fontSize: fs(17),
                fontWeight: '700',
                color: isChat ? '#ffffff' : colors.g900,
              }}
            >
              {title}
            </Text>
          ) : (
            title
          )}
          {sub ? (
            typeof sub === 'string' ? (
              <Text
                numberOfLines={1}
                style={{
                  fontSize: fs(12),
                  color: isChat ? '#c8d9e7' : colors.g500,
                  marginTop: 1,
                }}
              >
                {sub}
              </Text>
            ) : (
              <View style={{ marginTop: 1 }}>{sub}</View>
            )
          ) : null}
        </View>
        <View style={styles.subHeaderActions}>{children}</View>
      </View>
      <ConnectionBanner />
    </>
  );
}

const styles = StyleSheet.create({
  mainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  mainHeaderTitleWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mainHeaderTitle: {
    fontWeight: '700',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  mainHeaderLogo: {
    width: 34,
    height: 28,
  },
  offlineChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9999,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 10,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    minHeight: 52,
  },
  subHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
