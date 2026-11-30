import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Bell,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  FileText,
  Image as ImageIcon,
  LibraryBig,
  Mail,
  MessageCircle,
  Paperclip,
  Pin,
  PinOff,
  RotateCcw,
  SendHorizontal,
  Wifi,
  WifiOff,
} from 'lucide-react-native';
import type { Channel, Msg, ScreenId } from '../data/catalog';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import { useTheme } from '../theme/theme';
import { uriToBase64DataUrl } from '../utils/fileToBase64';
import { CameraModal } from './CameraModal';

// eslint-disable-next-line @typescript-eslint/no-require-imports
export const LOGO_ASSET: ImageSourcePropType = require('../../assets/hey-logo.png');

function triggerLightHaptic() {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

/**
 * Native safe-area status bar header (no fake phone bezel or fake clock).
 */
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

/** Visible outage, backoff & offline outbox queue banner. */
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
        style={[
          styles.connBanner,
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
      style={[
        styles.connBanner,
        { backgroundColor: colors.warnBg, borderBottomColor: 'rgba(180, 83, 9, 0.28)' },
      ]}
    >
      <WifiOff size={16} color={colors.warn} strokeWidth={2.4} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.warn, fontSize: fs(12), fontWeight: '700' }}>
          {isOffline ? 'Keine Internetverbindung (Offline-Modus)' : 'Server-Verbindung gestört'}
        </Text>
        <Text style={{ color: colors.warn, fontSize: fs(11), opacity: 0.92 }}>
          {isOffline
            ? queuedCount > 0
              ? `${queuedCount} Nachricht(en) in Schleife · Versand folgt automatisch`
              : 'Du kannst weiter Nachrichten schreiben (werden in Schleife gespeichert).'
            : `${consecutivePollErrors}× fehlgeschlagen · Nächster Versuch in ${retrySec}s`}
        </Text>
      </View>
      <Pressable
        disabled={isSyncing}
        onPress={() => void retryConnectionNow()}
        style={({ pressed }) => [
          styles.connBannerBtn,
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
 * Large title header used on tab-root screens with the HEy! logo right next to the page title,
 * quick offline-simulation toggle button, and profile avatar.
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

const TABS = [
  { id: 'chats', Icon: MessageCircle, label: 'Chats', shortLabel: 'Chats' },
  { id: 'catalog', Icon: LibraryBig, label: 'Modulkatalog', shortLabel: 'Katalog' },
  { id: 'invitations', Icon: Mail, label: 'Einladungen', shortLabel: 'Einladungen' },
  { id: 'notifications', Icon: Bell, label: 'Benachrichtigungen', shortLabel: 'Infos' },
] as const;

export function TabBar({ active }: { active: ScreenId }) {
  const { tab, settings } = useUI();
  const { invitations, notifs } = useServerState();
  const { colors, fs } = useTheme();
  const insets = useSafeAreaInsets();

  const open = invitations.filter((i) => i.status === 'open').length;
  const unread = notifs.some((n) => n.unread);
  const showLabels = settings.showTabLabels;

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {TABS.map(({ id, Icon, label, shortLabel }) => {
        const on = id === active;
        return (
          <Pressable
            key={id}
            onPress={() => tab(id)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            style={styles.tabBtn}
          >
            <View
              style={[
                styles.tabTopIndicator,
                { backgroundColor: on ? colors.red : 'transparent' },
              ]}
            />
            <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
              <Icon
                size={showLabels ? 22 : 26}
                strokeWidth={on ? 2.4 : 1.8}
                color={on ? colors.g900 : colors.g600}
              />
              {id === 'invitations' && open > 0 && (
                <View style={[styles.tabBadge, { backgroundColor: colors.red, borderColor: colors.bg }]}>
                  <Text style={styles.tabBadgeText}>{open}</Text>
                </View>
              )}
              {id === 'notifications' && unread && (
                <View style={[styles.tabDot, { backgroundColor: colors.red, borderColor: colors.bg }]} />
              )}
            </View>
            {showLabels && (
              <Text
                numberOfLines={1}
                style={{
                  fontSize: fs(10.5),
                  fontWeight: on ? '700' : '600',
                  color: on ? colors.g900 : colors.g600,
                  marginTop: 2,
                }}
              >
                {shortLabel}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function MessageStatusBadge({
  msg,
  channelId,
  onRetry,
}: {
  msg: Msg;
  channelId: string;
  onRetry: (chId: string, msgId: string) => void;
}) {
  const { colors, fs } = useTheme();
  if (msg.from !== 'self') return null;
  const status = msg.deliveryStatus ?? 'synced';

  switch (status) {
    case 'sending':
      return (
        <View style={styles.msgStatusRow}>
          <ActivityIndicator size={11} color={colors.chatMuted} />
          <Text style={{ fontSize: fs(10.5), color: colors.chatMuted, fontWeight: '600' }}>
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
      return <Check size={14} color={colors.chatMuted} strokeWidth={2.5} />;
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
      return <CheckCheck size={14} color={colors.navy} strokeWidth={2.4} />;
  }
}

/**
 * Compact pinned important messages bar below the chat header.
 */
export function PinnedMessagesBar({
  channel,
  onJumpToMessage,
}: {
  channel: Channel;
  onJumpToMessage?: (msgId: string) => void;
}) {
  const { toggleMessageImportant } = useServerState();
  const { colors, fs } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const importantMsgs = channel.messages.filter((m) => Boolean(m.important));
  if (importantMsgs.length === 0) return null;

  const latest = importantMsgs[importantMsgs.length - 1]!;
  const latestSender = latest.from === 'self' ? 'Du' : latest.from;
  const latestSummary =
    latest.text || (latest.file ? `📎 ${latest.file.name}` : 'Wichtige Nachricht');

  return (
    <View
      style={[
        styles.pinnedBarWrap,
        { backgroundColor: colors.surface, borderBottomColor: colors.chatLine },
      ]}
    >
      <View style={styles.pinnedBarRow}>
        <Pressable
          style={styles.pinnedBarMain}
          onPress={() => {
            if (importantMsgs.length === 1) {
              onJumpToMessage?.(latest.id);
            } else {
              setExpanded((v) => !v);
            }
          }}
        >
          <View style={[styles.pinnedBarIcon, { backgroundColor: colors.warnBg }]}>
            <Pin size={14} color={colors.warn} strokeWidth={2.5} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.warn }} numberOfLines={1}>
              Wichtige Nachricht{importantMsgs.length > 1 ? `en (${importantMsgs.length})` : ''} ·{' '}
              {latestSender}
            </Text>
            <Text
              style={{ fontSize: fs(12.5), fontWeight: '500', color: colors.g900 }}
              numberOfLines={1}
            >
              {latestSummary}
            </Text>
          </View>
        </Pressable>

        {importantMsgs.length > 1 ? (
          <Pressable
            onPress={() => setExpanded((v) => !v)}
            style={[
              styles.pinnedToggleBtn,
              { backgroundColor: colors.chatBg, borderColor: colors.chatLine },
            ]}
          >
            <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.navy }}>
              {expanded ? 'Schließen' : `Alle (${importantMsgs.length})`}
            </Text>
            {expanded ? (
              <ChevronUp size={14} color={colors.navy} />
            ) : (
              <ChevronDown size={14} color={colors.navy} />
            )}
          </Pressable>
        ) : !channel.archived ? (
          <Pressable
            onPress={() => void toggleMessageImportant(channel.id, latest.id, false)}
            style={styles.pinnedUnpinBtn}
            accessibilityLabel="Wichtig-Markierung entfernen"
          >
            <PinOff size={15} color={colors.g500} strokeWidth={2.3} />
          </Pressable>
        ) : null}
      </View>

      {expanded && (
        <ScrollView
          style={[styles.pinnedDropdown, { borderTopColor: colors.line, backgroundColor: colors.bg }]}
        >
          {[...importantMsgs].reverse().map((m) => {
            const sender = m.from === 'self' ? 'Du' : m.from;
            const summary = m.text || (m.file ? `📎 ${m.file.name}` : 'Wichtige Nachricht');
            return (
              <View
                key={m.id}
                style={[
                  styles.pinnedListItem,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <Pressable
                  style={{ flex: 1, minWidth: 0 }}
                  onPress={() => {
                    setExpanded(false);
                    onJumpToMessage?.(m.id);
                  }}
                >
                  <Text style={{ fontSize: fs(11), color: colors.g500 }}>
                    <Text style={{ fontWeight: '700', color: colors.navy }}>{sender}</Text> · {m.time}
                  </Text>
                  <Text style={{ fontSize: fs(12.5), color: colors.g900 }} numberOfLines={1}>
                    {summary}
                  </Text>
                </Pressable>
                {!channel.archived && (
                  <Pressable
                    onPress={() => void toggleMessageImportant(channel.id, m.id, false)}
                    style={styles.pinnedUnpinBtn}
                  >
                    <PinOff size={14} color={colors.g500} />
                  </Pressable>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

/**
 * Scrollable chat message feed with native `Pressable onLongPress` (450 ms + Haptics)
 * to mark/unmark any message as "Wichtig".
 */
export function ChatArea({
  channel,
  dateLabel = 'Heute',
  highlightedMsgId,
  jumpNonce,
}: {
  channel: Channel;
  dateLabel?: string;
  highlightedMsgId?: string | null;
  jumpNonce?: number;
}) {
  const { openFile, typing } = useUI();
  const { retryMessage, toggleMessageImportant } = useServerState();
  const { colors, fs, highContrast } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const msgPositionsRef = useRef<Record<string, number>>({});
  const [actionMsgId, setActionMsgId] = useState<string | null>(null);
  const isTyping = typing === channel.id;

  useEffect(() => {
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [channel.messages.length, channel.id, isTyping]);

  useEffect(() => {
    if (!highlightedMsgId) return;
    const y = msgPositionsRef.current[highlightedMsgId];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 40), animated: true });
    }
  }, [highlightedMsgId, jumpNonce]);

  return (
    <ScrollView
      ref={scrollRef}
      style={[
        styles.chatArea,
        { backgroundColor: channel.archived ? '#f9fafb' : colors.chatBg },
      ]}
      contentContainerStyle={styles.chatAreaContent}
      keyboardShouldPersistTaps="handled"
      onScrollBeginDrag={() => {
        if (actionMsgId) setActionMsgId(null);
      }}
    >
      <Pressable
        style={{ flex: 1, gap: 10 }}
        onPress={() => {
          if (actionMsgId) setActionMsgId(null);
        }}
      >
        {channel.messages.length === 0 ? (
          <View style={styles.emptyChat}>
            <MessageCircle size={34} color={colors.chatMuted} strokeWidth={1.6} />
            <Text style={{ fontSize: fs(13.5), color: colors.chatMuted, textAlign: 'center' }}>
              Noch keine Nachrichten in <Text style={{ fontWeight: '700' }}>{channel.name}</Text>.
              {'\n'}Schreib die erste!
            </Text>
          </View>
        ) : (
          <View style={styles.dateDividerRow}>
            <View style={[styles.dateLine, { backgroundColor: colors.chatLine }]} />
            <Text style={{ fontSize: fs(11), fontWeight: '600', color: colors.chatMuted }}>
              {dateLabel}
            </Text>
            <View style={[styles.dateLine, { backgroundColor: colors.chatLine }]} />
          </View>
        )}

        {channel.messages.map((m) => {
          const self = m.from === 'self';
          const isActionOpen = actionMsgId === m.id;
          const isHighlighted = highlightedMsgId === m.id;

          return (
            <View
              key={m.id}
              onLayout={(e) => {
                msgPositionsRef.current[m.id] = e.nativeEvent.layout.y;
              }}
              style={[
                styles.msgWrap,
                self ? styles.msgSelf : styles.msgOther,
              ]}
            >
              <View style={styles.msgMetaRow}>
                {m.dozent && (
                  <View
                    style={[
                      styles.badgeDozent,
                      highContrast
                        ? { backgroundColor: colors.red, borderColor: colors.red }
                        : { backgroundColor: colors.red10, borderColor: 'rgba(227, 0, 57, 0.25)' },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: fs(9),
                        fontWeight: '700',
                        color: highContrast ? '#ffffff' : '#b8002e',
                        textTransform: 'uppercase',
                      }}
                    >
                      Dozent
                    </Text>
                  </View>
                )}
                {m.important && (
                  <View
                    style={[
                      styles.badgeImportant,
                      { backgroundColor: colors.warnBg, borderColor: 'rgba(180, 83, 9, 0.35)' },
                    ]}
                  >
                    <Pin size={10} color={colors.warn} strokeWidth={2.6} />
                    <Text style={{ fontSize: fs(9.5), fontWeight: '700', color: colors.warn }}>
                      Wichtig
                    </Text>
                  </View>
                )}
                <Text style={{ fontSize: fs(11), color: colors.chatMuted }}>
                  {self ? 'Du' : m.from} · {m.time}
                </Text>
                {self && (
                  <MessageStatusBadge msg={m} channelId={channel.id} onRetry={retryMessage} />
                )}
              </View>

              <Pressable
                delayLongPress={400}
                onLongPress={() => {
                  if (channel.archived) return;
                  triggerLightHaptic();
                  setActionMsgId((prev) => (prev === m.id ? null : m.id));
                }}
                onPress={() => {
                  if (actionMsgId) setActionMsgId(null);
                }}
                style={{ alignItems: self ? 'flex-end' : 'flex-start', gap: 4 }}
              >
                {m.text ? (
                  <View
                    style={[
                      styles.msgBubble,
                      self
                        ? {
                            backgroundColor:
                              m.deliveryStatus === 'failed' ? '#4b1d2a' : colors.navy,
                            borderTopRightRadius: 4,
                            opacity:
                              m.deliveryStatus === 'sending' || m.deliveryStatus === 'queued'
                                ? 0.85
                                : 1,
                          }
                        : {
                            backgroundColor: m.important ? '#fffdf7' : colors.surface,
                            borderWidth: 1,
                            borderColor: m.important
                              ? 'rgba(180, 83, 9, 0.5)'
                              : colors.chatLine,
                            borderTopLeftRadius: 4,
                          },
                      m.important && self && { borderWidth: 2, borderColor: '#f59e0b' },
                      isHighlighted && { borderWidth: 2.5, borderColor: colors.red },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: fs(14),
                        lineHeight: fs(20),
                        color: self ? '#ffffff' : colors.g900,
                      }}
                    >
                      {m.text}
                    </Text>
                  </View>
                ) : null}

                {m.file ? (
                  <Pressable
                    onPress={() => openFile(m.file!, self ? 'dir' : m.from, channel.id)}
                    onLongPress={() => {
                      if (channel.archived) return;
                      triggerLightHaptic();
                      setActionMsgId((prev) => (prev === m.id ? null : m.id));
                    }}
                    delayLongPress={400}
                    style={[
                      styles.msgFileCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isHighlighted ? colors.red : colors.chatLine,
                      },
                    ]}
                  >
                    <View style={[styles.msgFileIcon, { backgroundColor: colors.chatBg }]}>
                      {m.file.kind === 'img' ? (
                        <ImageIcon size={18} color={colors.navy} />
                      ) : (
                        <FileText size={18} color={colors.navy} />
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: fs(13), fontWeight: '600', color: colors.g900 }}
                      >
                        {m.file.name}
                      </Text>
                      <Text style={{ fontSize: fs(11), color: colors.g500 }}>
                        {m.file.size}
                        {m.file.kind === 'img' && !self ? ' · Tippen zum Öffnen' : ''}
                      </Text>
                    </View>
                  </Pressable>
                ) : null}
              </Pressable>

              {isActionOpen && !channel.archived && (
                <View style={{ marginTop: 4 }}>
                  <Pressable
                    onPress={() => {
                      void toggleMessageImportant(channel.id, m.id);
                      setActionMsgId(null);
                    }}
                    style={[
                      styles.pinActionBtn,
                      m.important
                        ? { backgroundColor: colors.red10, borderColor: colors.red }
                        : { backgroundColor: colors.surface, borderColor: colors.navy },
                    ]}
                  >
                    {m.important ? (
                      <>
                        <PinOff size={14} color={colors.red} strokeWidth={2.4} />
                        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.red }}>
                          Wichtig-Markierung entfernen
                        </Text>
                      </>
                    ) : (
                      <>
                        <Pin size={14} color={colors.navy} strokeWidth={2.4} />
                        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
                          Als „Wichtig“ markieren
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

        {isTyping && (
          <View style={[styles.msgWrap, styles.msgOther]}>
            <View
              style={[
                styles.msgBubble,
                { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.chatLine },
              ]}
            >
              <Text style={{ color: colors.chatMuted, fontSize: fs(13) }}>schreibt…</Text>
            </View>
          </View>
        )}
      </Pressable>
    </ScrollView>
  );
}

/**
 * Native Chat InputBar with CameraModal (`expo-camera`), DocumentPicker (`expo-document-picker`),
 * Important Pin toggle, persistent per-room drafts, and read-only archive state.
 */
export function InputBar({ channel }: { channel: Channel }) {
  const { sendMessage, attachFile, getDraft, setDraft } = useServerState();
  const { toast } = useUI();
  const { colors, fs } = useTheme();
  const insets = useSafeAreaInsets();
  const [important, setImportant] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const text = getDraft(channel.id);

  if (channel.archived) {
    return (
      <View
        style={[
          styles.inputBarDisabled,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <Text style={{ color: colors.g500, fontSize: fs(13), fontWeight: '500' }}>
          Dieser Kurs ist archiviert (Nur-Lese-Modus).
        </Text>
      </View>
    );
  }

  const handleSend = () => {
    if (!text.trim()) return;
    const toSend = text;
    const isImp = important;
    setDraft(channel.id, '');
    setImportant(false);
    void sendMessage(channel.id, toSend, isImp);
  };

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const mime = asset.mimeType || (asset.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const dataUrl = await uriToBase64DataUrl(asset.uri, mime);
      const sizeBytes = asset.size ?? Math.round((dataUrl.length * 3) / 4);
      await attachFile(channel.id, {
        name: asset.name,
        mimeType: mime,
        sizeBytes,
        base64DataUrl: dataUrl,
      });
    } catch {
      toast('Datei konnte nicht ausgewählt werden');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <Pressable
          onPress={() => setCameraOpen(true)}
          accessibilityLabel="Foto mit Kamera aufnehmen"
          style={styles.inputIconBtn}
        >
          <Camera size={21} color={colors.g600} />
        </Pressable>

        <Pressable
          onPress={() => void handlePickDocument()}
          accessibilityLabel="Datei anhängen"
          style={styles.inputIconBtn}
        >
          <Paperclip size={20} color={colors.g600} />
        </Pressable>

        <Pressable
          onPress={() => setImportant((v) => !v)}
          accessibilityLabel={important ? 'Wichtig deaktivieren' : 'Nachricht als wichtig markieren'}
          style={[
            styles.inputIconBtn,
            important && { backgroundColor: colors.warnBg, borderRadius: 10 },
          ]}
        >
          <Pin size={19} color={important ? colors.warn : colors.g600} strokeWidth={important ? 2.6 : 2} />
        </Pressable>

        <TextInput
          value={text}
          onChangeText={(val) => setDraft(channel.id, val)}
          placeholder={important ? 'Wichtige Nachricht schreiben…' : 'Nachricht schreiben…'}
          placeholderTextColor={colors.g500}
          multiline
          maxLength={1000}
          onSubmitEditing={Platform.OS === 'web' ? handleSend : undefined}
          style={[
            styles.textInput,
            {
              backgroundColor: colors.input,
              borderColor: important ? colors.warn : colors.line,
              color: colors.g900,
              fontSize: fs(14),
            },
          ]}
        />

        <Pressable
          disabled={!text.trim()}
          onPress={handleSend}
          accessibilityLabel="Nachricht senden"
          style={({ pressed }) => [
            styles.sendBtn,
            {
              backgroundColor: text.trim() ? colors.red : colors.g300,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <SendHorizontal size={18} color="#ffffff" />
        </Pressable>
      </View>

      <CameraModal
        visible={cameraOpen}
        channelName={channel.name}
        onClose={() => setCameraOpen(false)}
        onSendPhoto={async (att, caption) => {
          await attachFile(channel.id, att, caption);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  connBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  connBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
  },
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
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  tabBtn: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabTopIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3.5,
  },
  tabBadge: {
    position: 'absolute',
    top: -6,
    right: -12,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '700',
  },
  tabDot: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 2,
  },
  pinnedBarWrap: {
    borderBottomWidth: 1,
  },
  pinnedBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pinnedBarMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  pinnedBarIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(180, 83, 9, 0.28)',
  },
  pinnedToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
    borderWidth: 1,
  },
  pinnedUnpinBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedDropdown: {
    maxHeight: 175,
    borderTopWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pinnedListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 4,
  },
  chatArea: {
    flex: 1,
  },
  chatAreaContent: {
    padding: 14,
    flexGrow: 1,
  },
  emptyChat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  dateDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  dateLine: {
    flex: 1,
    height: 1,
  },
  msgWrap: {
    maxWidth: '84%',
    gap: 3,
  },
  msgSelf: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  msgOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  msgMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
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
  badgeDozent: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
    borderWidth: 1,
  },
  badgeImportant: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
    borderWidth: 1,
  },
  msgBubble: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
  },
  msgFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 200,
    maxWidth: 270,
  },
  msgFileIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  inputBarDisabled: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
  },
  inputIconBtn: {
    width: 36,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 110,
    borderRadius: 20,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 9 : 7,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
