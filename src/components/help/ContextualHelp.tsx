import { useEffect, useMemo, useState } from 'react';
import { Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, CircleHelp, X } from 'lucide-react-native';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { getContextualHelp, type HelpActionId } from '../../utils/contextualHelp';
import type { FeedbackContext } from '../../utils/feedbackEmail';
import { FeedbackDialog } from './FeedbackDialog';
import { HelpDialog } from './HelpDialog';

const TAB_SCREENS = ['chats', 'catalog', 'invitations', 'notifications'];
const AUTH_SCREENS = ['splash', 'login', 'register', 'onboarding'];

/**
 * Session-local AC2 prompt, mounted above the screen shell rather than per-screen.
 * Consuming a prompt (close, swipe, help, or feedback) hides it for the rest of the session.
 * The shell keys this component by auth session so drafts never cross accounts.
 */
export function ContextualHelp() {
  const {
    screen, activeChatTab, stuckSignal, subgroupModal, moduleModalOpen, toastMsg,
    navigate, setActiveChatTab, setSubgroupModal, settings, dismissStuckPrompt,
  } = useUI();
  const { token, isSessionReady } = useAuthContext();
  const { modules, channels, activeChannel } = useServerState();
  const { colors, fs, radii } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [helpModuleId, setHelpModuleId] = useState<string | undefined>();
  const [panel, setPanel] = useState<'help' | 'feedback' | null>(null);
  const [feedbackContext, setFeedbackContext] = useState<FeedbackContext | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Do not cover the message composer while the user is actively typing.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const dismiss = dismissStuckPrompt;
  const swipe = useMemo(() => PanResponder.create({
    // Claim only a deliberate drag, preserving normal taps on the banner buttons.
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 20 || gesture.dy > 20,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) >= 60 || gesture.dy >= 45) dismissStuckPrompt();
    },
  }), [dismissStuckPrompt]);

  const targetModuleId = stuckSignal?.targetId?.startsWith('module:')
    ? stuckSignal.targetId.slice('module:'.length) : undefined;
  const subgroupModule = modules.find((m) => m.joined && m.id === (
    panel === 'help' ? helpModuleId : screen === 'chats' ? targetModuleId : activeChannel.moduleId
  )) ?? modules.find((m) => m.joined);
  const hasRoom = channels.some((c) => c.id === activeChannel.id);
  const actions = getContextualHelp(screen, activeChatTab, {
    hasArchive: channels.some((c) => c.archived),
    canAddSubgroup: Boolean(subgroupModule) && !activeChannel.archived,
    hasRoom,
  });

  /** Use existing navigation/modals so quick help follows normal app permissions. */
  const runHelp = (id: HelpActionId) => {
    dismiss();
    setPanel(null);
    if (id === 'archive' || id === 'chats') {
      setActiveChatTab(id === 'archive' ? 'archive' : 'ws26');
      if (screen !== 'chats') navigate('chats');
    } else if (id === 'subgroup') {
      if (subgroupModule) setSubgroupModal(subgroupModule.id);
    } else {
      navigate(id);
    }
  };

  if (!token || !isSessionReady || !settings.contextualHelp || AUTH_SCREENS.includes(screen)) return null;

  if (panel === 'feedback' && feedbackContext) {
    return <FeedbackDialog context={feedbackContext} onClose={() => setPanel(null)} />;
  }
  if (panel === 'help') {
    return (
      <HelpDialog title="Kurzhilfe" onClose={() => setPanel(null)}>
        <Text style={{ color: colors.g700, fontSize: fs(14) }}>Hier geht es direkt weiter:</Text>
        {actions.map((action) => (
          <Pressable
            key={action.id}
            accessibilityRole="button"
            onPress={() => runHelp(action.id)}
            style={({ pressed }) => [styles.helpLink, { backgroundColor: pressed ? colors.input : colors.chatBg, borderRadius: radii.md }]}
          >
            <Text style={{ flex: 1, color: colors.navy, fontSize: fs(14), fontWeight: '600' }}>{action.label}</Text>
            <ArrowRight size={18} color={colors.navy} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFeedbackContext({ screenId: screen, ...(screen === 'chats' ? { tabId: activeChatTab } : {}) });
            setPanel('feedback');
          }}
          style={styles.button}
        >
          <Text style={{ color: colors.navy, fontSize: fs(14), fontWeight: '600' }}>Lieber Feedback geben</Text>
        </Pressable>
      </HelpDialog>
    );
  }

  if (!stuckSignal || subgroupModal || moduleModalOpen || keyboardOpen || toastMsg) return null;

  // Place the prompt above the bottom navigation or chat input, respecting safe areas.
  const bottom = TAB_SCREENS.includes(screen)
    ? 56 + Math.max(insets.bottom, 8) + 10
    : screen === 'chat' || screen === 'archive' ? 78 + insets.bottom : 12 + insets.bottom;

  return (
    <View pointerEvents="box-none" style={[styles.position, { bottom }]}>
      <ScrollView
        style={[styles.banner, { backgroundColor: colors.chatBg, borderColor: colors.chatLine, maxHeight: Math.max(100, height - bottom - insets.top - 80) }]}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.bannerHeader}>
          <View style={styles.message} {...swipe.panHandlers}>
            <CircleHelp size={20} color={colors.navy} style={{ marginTop: 2 }} />
            <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: colors.navy, fontSize: fs(13), lineHeight: fs(19) }}>
              Suchst du etwas Bestimmtes? Brauchst du Unterstützung oder möchtest du uns Feedback geben?
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Hilfe-Hinweis schließen" onPress={dismiss} style={styles.close}>
            <X size={19} color={colors.navy} />
          </Pressable>
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => { setHelpModuleId(subgroupModule?.id); dismiss(); setPanel('help'); }}
            style={({ pressed }) => [styles.button, styles.action, { borderRadius: radii.sm, backgroundColor: colors.navy, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={{ color: colors.white, fontSize: fs(13), fontWeight: '700' }}>Kurzhilfe anzeigen</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              dismiss();
              // Capture where feedback was opened, not any route visited afterwards.
              setFeedbackContext({ screenId: screen, ...(screen === 'chats' ? { tabId: activeChatTab } : {}) });
              setPanel('feedback');
            }}
            style={({ pressed }) => [styles.button, styles.action, { borderRadius: radii.sm, backgroundColor: pressed ? colors.input : colors.surface }]}
          >
            <Text style={{ color: colors.navy, fontSize: fs(13), fontWeight: '700' }}>Feedback geben</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  position: { position: 'absolute', left: 12, right: 12, zIndex: 80, alignItems: 'center' },
  banner: { width: '100%', maxWidth: 480, flexGrow: 0, borderWidth: 1, borderRadius: 14 },
  bannerHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  message: { flex: 1, flexDirection: 'row', gap: 8 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -8, marginRight: -8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, flexBasis: 130 },
  button: { minHeight: 44, padding: 10, alignItems: 'center', justifyContent: 'center' },
  helpLink: { minHeight: 48, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
