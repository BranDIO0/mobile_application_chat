import { useEffect, useState, type ComponentType } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Smartphone } from 'lucide-react-native';
import { ContextualHelp } from './components/help/ContextualHelp';
import { AppProvider, useAuthContext, useUI } from './context/AppContext';
import type { ScreenId } from './data/catalog';
import { Notifications, Profile, Settings } from './screens/Account';
import { Login, Onboarding, Register, Splash } from './screens/Auth';
import { Archive, ChatView, Chats, ModuleModal, SubgroupModal } from './screens/Chat';
import { Catalog, FileView, FreeGroup, Invitations, Invite, RoomMedia } from './screens/Groups';
import { useTheme } from './theme/theme';
import { hydrateSecureStorage } from './storage/secureStorage';
import { hydratePlatformStorage } from './utils/platformStorage';
import { hydrateMockMedia } from './api/mockServer';

const SCREENS: Record<ScreenId, ComponentType> = {
  splash: Splash,
  login: Login,
  register: Register,
  onboarding: Onboarding,
  chats: Chats,
  chat: ChatView,
  archive: Archive,
  catalog: Catalog,
  freegroup: FreeGroup,
  invite: Invite,
  invitations: Invitations,
  file: FileView,
  media: RoomMedia,
  profile: Profile,
  settings: Settings,
  notifications: Notifications,
};

/**
 * Full-screen React Native shell (without artificial phone bezel).
 * On desktop browser widths (> 920px), displays a clear notice that HEy! Chat was built
 * exclusively for smartphones/tablets and should be viewed in a smartphone or tablet format
 * (with a button to continue anyway if desired).
 */
function AppShell() {
  const { screen, subgroupModal, moduleModalOpen, toastMsg } = useUI();
  const { serverMode, userId, token } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const { width } = useWindowDimensions();
  const [dismissedDesktopNotice, setDismissedDesktopNotice] = useState(false);

  const Screen = SCREENS[screen];
  const isWideDesktopWeb = Platform.OS === 'web' && width > 920 && !dismissedDesktopNotice;

  if (isWideDesktopWeb) {
    return (
      <View style={[styles.desktopNoticeStage, { backgroundColor: colors.bg }]}>
        <View
          style={[
            styles.desktopNoticeCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={[styles.desktopIconWrap, { backgroundColor: colors.chatBg }]}>
            <Smartphone size={36} color={colors.navy} strokeWidth={2} />
          </View>
          <Text style={[styles.desktopTitle, { color: colors.g900, fontSize: fs(20) }]}>
            Optimiert für Smartphone & Tablet
          </Text>
          <Text style={[styles.desktopText, { color: colors.g600, fontSize: fs(14) }]}>
            <Text style={{ fontWeight: '700', color: colors.navy }}>HEy! Chat</Text> wurde als
            mobile React-Native-App ausschließlich für Smartphones entwickelt. Bitte öffne die App
            auf einem Smartphone (z. B. über <Text style={{ fontWeight: '700' }}>Expo Go</Text>)
            oder verkleinere dein Browserfenster in ein Smartphone- bzw. Tablet-Format.
          </Text>
          <Pressable
            onPress={() => setDismissedDesktopNotice(true)}
            style={({ pressed }) => [
              styles.desktopContinueBtn,
              {
                backgroundColor: colors.navy,
                borderRadius: radii.md,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={{ color: colors.white, fontSize: fs(14), fontWeight: '700' }}>
              Trotzdem im aktuellen Fenster öffnen
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={styles.screenContainer}>
        <Screen />
      </View>
      <ContextualHelp key={`${serverMode}:${userId}:${token ?? "signed-out"}`} />
      {subgroupModal ? <SubgroupModal /> : null}
      {moduleModalOpen ? <ModuleModal /> : null}
      {toastMsg ? (
        <View pointerEvents="none" style={styles.toastWrap}>
          <View style={[styles.toastBox, { backgroundColor: colors.g900 }]}>
            <Text style={[styles.toastText, { fontSize: fs(13) }]}>{toastMsg.text}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    void hydratePlatformStorage()
      .then(() => hydrateSecureStorage())
      // Mock-Server-Anhänge (Web: IndexedDB) vor dem ersten synchronen Zugriff laden.
      .then(() => hydrateMockMedia())
      .finally(() => {
        if (mounted) setStorageReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!storageReady) {
    return (
      <View style={styles.bootSplash}>
        <ActivityIndicator size="large" color="#002b49" />
        <Text style={styles.bootText}>HEy! Chat wird gestartet…</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  screenContainer: {
    flex: 1,
  },
  bootSplash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f7fa',
    gap: 12,
  },
  bootText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#002b49',
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 78,
    alignItems: 'center',
    zIndex: 99,
  },
  toastBox: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9999,
    maxWidth: '92%',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastText: {
    color: '#ffffff',
    fontWeight: '600',
    textAlign: 'center',
  },
  desktopNoticeStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  desktopNoticeCard: {
    width: '100%',
    maxWidth: 460,
    padding: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 14,
    shadowColor: '#101828',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  desktopIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  desktopTitle: {
    fontWeight: '700',
    textAlign: 'center',
  },
  desktopText: {
    textAlign: 'center',
    lineHeight: 22,
  },
  desktopContinueBtn: {
    marginTop: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
});
