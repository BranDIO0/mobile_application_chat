import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Check,
  Ellipsis,
  FileText,
  Image as ImageIcon,
  Pin,
} from 'lucide-react-native';
import type { FileAtt, Msg } from '../../data/catalog';
import { useTheme } from '../../theme/theme';
import { MessageStatusBadge } from './MessageStatusBadge';

function triggerMenuHaptic() {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

interface WebPointerHandlers {
  onContextMenu?: (e: { preventDefault: () => void }) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

interface MessageBubbleProps {
  message: Msg;
  channelId: string;
  isHighlighted?: boolean;
  isMenuTarget?: boolean;
  isSelecting?: boolean;
  isSelected?: boolean;
  onLayoutY?: (msgId: string, y: number) => void;
  onOpenMenu: (msg: Msg) => void;
  onToggleSelect?: (msgId: string) => void;
  onOpenFile: (file: FileAtt, sender: string, channelId: string) => void;
  onRetry: (channelId: string, msgId: string) => void;
}

/**
 * Single chat message row supporting:
 * - Mobile: Long-Press (400 ms + Haptics)
 * - Desktop Web: Right-click (`onContextMenu`) and Hover action trigger (`⋯`)
 */
export function MessageBubble({
  message: m,
  channelId,
  isHighlighted = false,
  isMenuTarget = false,
  isSelecting = false,
  isSelected = false,
  onLayoutY,
  onOpenMenu,
  onToggleSelect,
  onOpenFile,
  onRetry,
}: MessageBubbleProps) {
  const { colors, fs, highContrast } = useTheme();
  const [hovered, setHovered] = useState(false);

  const self = m.from === 'self';
  const isWeb = Platform.OS === 'web';
  const showHoverBtn = isWeb && !isSelecting && (hovered || isMenuTarget);

  const handleLongPress = () => {
    if (isSelecting) {
      onToggleSelect?.(m.id);
      return;
    }
    triggerMenuHaptic();
    onOpenMenu(m);
  };

  const webRowProps: WebPointerHandlers = isWeb
    ? {
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onContextMenu: (e) => {
          e.preventDefault();
          if (isSelecting) {
            onToggleSelect?.(m.id);
          } else {
            onOpenMenu(m);
          }
        },
      }
    : {};

  const hoverTriggerBtn = showHoverBtn ? (
    <Pressable
      onPress={() => onOpenMenu(m)}
      accessibilityRole="button"
      accessibilityLabel="Nachrichtenaktionen öffnen"
      style={({ pressed }) => [
        styles.hoverActionBtn,
        {
          backgroundColor: colors.surface,
          borderColor: isMenuTarget ? colors.navy : colors.chatLine,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ellipsis size={16} color={colors.navy} />
    </Pressable>
  ) : null;

  const selectionHighlight = highContrast
    ? 'rgba(0, 18, 32, 0.14)'
    : 'rgba(0, 43, 73, 0.09)';

  return (
    <Pressable
      disabled={!isSelecting}
      onPress={() => onToggleSelect?.(m.id)}
      onLayout={(e) => onLayoutY?.(m.id, e.nativeEvent.layout.y)}
      accessibilityRole={isSelecting ? 'checkbox' : undefined}
      accessibilityState={isSelecting ? { checked: isSelected } : undefined}
      style={[
        styles.rowOuter,
        isSelecting && styles.rowSelecting,
        isSelected && { backgroundColor: selectionHighlight, borderRadius: 14 },
      ]}
      {...(webRowProps as Record<string, unknown>)}
    >
      {isSelecting && (
        <View
          style={[
            styles.selectCheck,
            isSelected
              ? { backgroundColor: colors.navy, borderColor: colors.navy }
              : { backgroundColor: colors.surface, borderColor: colors.g400 },
          ]}
        >
          {isSelected && <Check size={13} color="#ffffff" strokeWidth={3} />}
        </View>
      )}
      <View style={[styles.rowContent, self ? styles.rowSelf : styles.rowOther]}>
        <View style={[styles.msgWrap, self ? styles.msgSelf : styles.msgOther]}>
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
          {self && <MessageStatusBadge msg={m} channelId={channelId} onRetry={onRetry} />}
        </View>

        <View style={[styles.bubbleActionRow, self && styles.bubbleActionRowSelf]}>
          {self && hoverTriggerBtn}

          <Pressable
            delayLongPress={400}
            onPress={isSelecting ? () => onToggleSelect?.(m.id) : undefined}
            onLongPress={handleLongPress}
            style={[styles.bubbleStack, { alignItems: self ? 'flex-end' : 'flex-start' }]}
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
                  isMenuTarget && { borderWidth: 2, borderColor: colors.navy80 },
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
                onPress={() => {
                  if (isSelecting) {
                    onToggleSelect?.(m.id);
                    return;
                  }
                  onOpenFile(m.file!, self ? 'dir' : m.from, channelId);
                }}
                onLongPress={handleLongPress}
                delayLongPress={400}
                style={[
                  styles.msgFileCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isHighlighted
                      ? colors.red
                      : isMenuTarget
                        ? colors.navy
                        : colors.chatLine,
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

          {!self && hoverTriggerBtn}
        </View>
      </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowOuter: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowSelecting: {
    gap: 10,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  selectCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowContent: {
    flex: 1,
  },
  rowSelf: {
    alignItems: 'flex-end',
  },
  rowOther: {
    alignItems: 'flex-start',
  },
  msgWrap: {
    maxWidth: '86%',
    gap: 3,
  },
  msgSelf: {
    alignItems: 'flex-end',
  },
  msgOther: {
    alignItems: 'flex-start',
  },
  msgMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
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
  bubbleActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  bubbleActionRowSelf: {
    justifyContent: 'flex-end',
  },
  bubbleStack: {
    gap: 4,
    flexShrink: 1,
  },
  hoverActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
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
});
