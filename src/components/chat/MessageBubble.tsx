import { useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ban, Check, Ellipsis, Forward } from 'lucide-react-native';
import type { FileAtt, Msg } from '../../data/catalog';
import { useSwipeToReply } from '../../hooks/chat/useSwipeToReply';
import { useTheme } from '../../theme/theme';
import { HighlightedText } from '../common/HighlightedText';
import { MessageFileCard, MessageFooter, MessageMetaRow } from './MessageMetaAndFile';
import { MessageReactionsRow } from './MessageReactionsRow';
import { ReplyQuoteBox } from './ReplyQuoteBox';

// Web-Umbruch für überlange Wörter/Links ohne Leerzeichen.
const WEB_WORD_WRAP_STYLE: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ overflowWrap: 'anywhere', wordBreak: 'break-word' } as TextStyle)
    : undefined;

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
  currentUserId: string;
  archived?: boolean;
  isHighlighted?: boolean;
  isMenuTarget?: boolean;
  isSelecting?: boolean;
  isSelected?: boolean;
  searchQuery?: string;
  onLayoutY?: (msgId: string, y: number) => void;
  onOpenMenu: (msg: Msg) => void;
  onToggleSelect?: (msgId: string) => void;
  onReply?: (msg: Msg) => void;
  onToggleReaction?: (msgId: string, emoji: string) => void;
  onJumpToMessage?: (msgId: string) => void;
  onOpenFile: (file: FileAtt, sender: string, channelId: string) => void;
  onRetry: (channelId: string, msgId: string) => void;
}

/**
 * Single chat message row supporting:
 * - Mobile: Long-Press (400 ms + Haptics) & optional Swipe-Right to reply
 * - Desktop Web: Right-click (`onContextMenu`) and Hover action trigger (`⋯`)
 * - Multi-select mode checkbox & visual highlight
 * - Clickable reply quote box jumping to original message
 */
export function MessageBubble({
  message: m,
  channelId,
  currentUserId,
  archived = false,
  isHighlighted = false,
  isMenuTarget = false,
  isSelecting = false,
  isSelected = false,
  searchQuery,
  onLayoutY,
  onOpenMenu,
  onToggleSelect,
  onReply,
  onToggleReaction,
  onJumpToMessage,
  onOpenFile,
  onRetry,
}: MessageBubbleProps) {
  const { colors, fs, highContrast, reducedMotion } = useTheme();
  const [hovered, setHovered] = useState(false);
  const [imageWidth, setImageWidth] = useState(270);

  const self = m.from === 'self';
  const isDeleted = Boolean(m.deleted);
  const isWeb = Platform.OS === 'web';
  const showHoverBtn = isWeb && !isSelecting && !isDeleted && (hovered || isMenuTarget);
  const swipeEnabled = Boolean(onReply) && !archived && !isSelecting && !isDeleted && !reducedMotion;

  const { translateX, panHandlers } = useSwipeToReply(swipeEnabled, m, onReply);

  if (isDeleted) {
    return (
      <View
        onLayout={(e) => onLayoutY?.(m.id, e.nativeEvent.layout.y)}
        style={[
          styles.rowOuter,
          // This container is a row: horizontal ownership alignment uses justifyContent.
          { justifyContent: self ? 'flex-end' : 'flex-start' },
        ]}
      >
        <View style={[styles.msgWrap, self ? styles.msgSelf : styles.msgOther]}>
          <MessageMetaRow message={m} />
          <View
            style={[
              styles.deletedBubble,
              {
                backgroundColor: colors.surface,
                borderColor: isHighlighted ? colors.red : colors.chatLine,
                borderWidth: isHighlighted ? 2 : 1,
              },
            ]}
          >
            <View style={styles.deletedContent}>
              <Ban size={13} color={colors.chatMuted} strokeWidth={2.2} />
              <Text
                style={{
                  fontSize: fs(13),
                  fontStyle: 'italic',
                  color: colors.chatMuted,
                }}
              >
                Diese Nachricht wurde gelöscht
              </Text>
            </View>
            <MessageFooter message={m} channelId={channelId} onRetry={onRetry} />
          </View>
        </View>
      </View>
    );
  }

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
          if (isSelecting) onToggleSelect?.(m.id);
          else onOpenMenu(m);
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

  const hasBubbleContent = Boolean(m.text || m.replyTo || m.file);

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

      <Animated.View
        {...panHandlers}
        style={[
          styles.rowContent,
          self ? styles.rowSelf : styles.rowOther,
          swipeEnabled ? { transform: [{ translateX }] } : undefined,
        ]}
      >
        <View style={[styles.msgWrap, self ? styles.msgSelf : styles.msgOther]}>
          <MessageMetaRow message={m} />

          <View style={[styles.bubbleActionRow, self && styles.bubbleActionRowSelf]}>
            {self && hoverTriggerBtn}

            <Pressable
              delayLongPress={400}
              onPress={isSelecting ? () => onToggleSelect?.(m.id) : undefined}
              onLongPress={handleLongPress}
              style={[styles.bubbleStack, { alignItems: self ? 'flex-end' : 'flex-start' }]}
            >
              {hasBubbleContent ? (
                <View
                  style={[
                    styles.msgBubble,
                    m.file && styles.attachmentBubble,
                    m.file?.kind === 'img' && [styles.imageBubble, { width: imageWidth }],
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
                  {m.forwarded ? (
                    <View style={[styles.forwardedRow, m.file?.kind === 'img' && styles.imageHeader]}>
                      <Forward
                        size={12}
                        color={self ? 'rgba(255, 255, 255, 0.78)' : colors.chatMuted}
                        strokeWidth={2.2}
                      />
                      <Text
                        style={{
                          fontSize: fs(11),
                          fontStyle: 'italic',
                          color: self ? 'rgba(255, 255, 255, 0.78)' : colors.chatMuted,
                        }}
                      >
                        Weitergeleitet
                      </Text>
                    </View>
                  ) : null}
                  {m.replyTo ? (
                    <View style={m.file?.kind === 'img' ? styles.imageHeader : undefined}>
                    <ReplyQuoteBox
                      replyTo={m.replyTo}
                      isSelfBubble={self}
                      disabled={isSelecting}
                      onPress={
                        onJumpToMessage ? () => onJumpToMessage(m.replyTo!.msgId) : undefined
                      }
                    />
                    </View>
                  ) : null}
                  {m.file ? (
                    <MessageFileCard
                      file={m.file}
                      footer={m.file.kind === 'audio' && !m.text ? <MessageFooter message={m} channelId={channelId} onRetry={onRetry} dark={self} inline /> : undefined}
                      channelId={channelId}
                      selecting={isSelecting}
                      onImageWidthChange={setImageWidth}
                      embedded
                      isSelf={self}
                      isHighlighted={isHighlighted}
                      isMenuTarget={isMenuTarget}
                      searchQuery={searchQuery}
                      onPress={() => {
                        if (isSelecting) {
                          onToggleSelect?.(m.id);
                          return;
                        }
                        if (m.file!.kind === 'audio') return;
                        onOpenFile(m.file!, self ? 'dir' : m.from, channelId);
                      }}
                      onLongPress={handleLongPress}
                    />
                  ) : null}
                  <View
                    style={[
                      styles.bubbleBody,
                      m.file?.kind === 'img' && styles.imageCaption,
                    ]}
                  >
                  {m.text ? (
                    <HighlightedText
                      text={m.text}
                      query={searchQuery}
                      tone={self ? 'dark' : 'light'}
                      style={[
                        {
                          fontSize: fs(14),
                          lineHeight: fs(20),
                          color: self ? '#ffffff' : colors.g900,
                        },
                        WEB_WORD_WRAP_STYLE,
                      ]}
                    />
                  ) : null}
                  {m.file?.kind !== 'audio' || m.text ? <MessageFooter message={m} channelId={channelId} onRetry={onRetry} dark={self} /> : null}
                  </View>
                </View>
              ) : null}
            </Pressable>

            {!self && hoverTriggerBtn}
          </View>

          <MessageReactionsRow
            reactions={m.reactions}
            currentUserId={currentUserId}
            isSelf={self}
            disabled={archived || isSelecting}
            onToggleReaction={
              onToggleReaction ? (emoji) => onToggleReaction(m.id, emoji) : undefined
            }
          />
        </View>
      </Animated.View>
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
    minWidth: 0,
  },
  rowSelf: {
    alignItems: 'flex-end',
  },
  rowOther: {
    alignItems: 'flex-start',
  },
  msgWrap: {
    maxWidth: '86%',
    minWidth: 0,
    gap: 3,
  },
  msgSelf: {
    alignItems: 'flex-end',
  },
  msgOther: {
    alignItems: 'flex-start',
  },
  bubbleActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    minWidth: 0,
  },
  bubbleActionRowSelf: {
    justifyContent: 'flex-end',
  },
  bubbleStack: {
    gap: 4,
    flexShrink: 1,
    maxWidth: '100%',
    minWidth: 0,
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
    maxWidth: '100%',
    minWidth: 0,
  },
  bubbleBody: {
    maxWidth: '100%',
    minWidth: 0,
  },
  imageBubble: {
    minWidth: 0,
    maxWidth: '100%',
    paddingHorizontal: 0,
    paddingVertical: 0,
    gap: 0,
    overflow: 'hidden',
  },
  imageHeader: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4 },
  imageCaption: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  attachmentBubble: {
    minWidth: 200,
    maxWidth: 296,
    gap: 6,
  },
  forwardedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  deletedContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deletedBubble: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    opacity: 0.85,
  },
});
