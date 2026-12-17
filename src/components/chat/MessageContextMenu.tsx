import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pin, X } from 'lucide-react-native';
import type { Msg } from '../../data/catalog';
import { useTheme } from '../../theme/theme';

export interface MessageMenuAction {
  id: string;
  label: string;
  icon: ReactNode;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface MessageContextMenuProps {
  message: Msg | null;
  actions: MessageMenuAction[];
  headerSlot?: ReactNode;
  emptyHint?: string;
  onClose: () => void;
}

/**
 * Cross-platform context & action menu for chat messages.
 * Renders as a bottom sheet on mobile and as a compact centered sheet on desktop web.
 */
export function MessageContextMenu({
  message,
  actions,
  headerSlot,
  emptyHint = 'Für diese Nachricht sind aktuell keine Aktionen verfügbar.',
  onClose,
}: MessageContextMenuProps) {
  const { colors, fs, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === 'web';

  const senderLabel = message ? (message.from === 'self' ? 'Du' : message.from) : '';
  const previewText = message
    ? message.text?.trim() || (message.file ? `📎 ${message.file.name}` : 'Nachricht')
    : '';

  return (
    <Modal visible={Boolean(message)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, isWeb ? styles.backdropWeb : styles.backdropMobile]}>
        {/* Tap-to-close layer sits behind the sheet instead of wrapping it: on web,
            role="button" renders a <button>, and the sheet's own buttons must not be nested in it. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Aktionsmenü schließen"
        />
        {message && (
          <View
            style={[
              styles.sheet,
              isWeb
                ? [styles.sheetWeb, { borderColor: colors.line }]
                : [styles.sheetMobile, { paddingBottom: Math.max(insets.bottom, 18) }],
              { backgroundColor: colors.surface },
            ]}
          >
            {!isWeb && <View style={[styles.handle, { backgroundColor: colors.g300 }]} />}

            <View style={[styles.previewBox, { backgroundColor: colors.bg, borderColor: colors.line }]}>
              <View style={styles.previewHeader}>
                <View style={styles.previewMeta}>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}
                  >
                    {senderLabel}
                  </Text>
                  <Text style={{ fontSize: fs(11), color: colors.g500 }}>· {message.time}</Text>
                  {message.important && <Pin size={11} color={colors.warn} strokeWidth={2.6} />}
                </View>
                {isWeb && (
                  <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Schließen"
                    style={styles.closeBtn}
                  >
                    <X size={16} color={colors.g500} />
                  </Pressable>
                )}
              </View>
              <Text numberOfLines={2} style={{ fontSize: fs(13), color: colors.g700, lineHeight: fs(18) }}>
                {previewText}
              </Text>
            </View>

            {headerSlot ? <View style={styles.headerSlot}>{headerSlot}</View> : null}

            {actions.length > 0 ? (
              <View style={styles.actionList}>
                {actions.map((action, idx) => (
                  <Pressable
                    key={action.id}
                    disabled={action.disabled}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    onPress={() => {
                      onClose();
                      action.onPress();
                    }}
                    style={({ pressed }) => [
                      styles.actionRow,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
                      pressed && !action.disabled && { backgroundColor: colors.bg },
                      action.disabled && { opacity: 0.45 },
                    ]}
                  >
                    <View style={styles.actionIcon}>{action.icon}</View>
                    <Text
                      style={{
                        flex: 1,
                        fontSize: fs(14.5),
                        fontWeight: '600',
                        color: action.danger ? colors.red : colors.g900,
                      }}
                    >
                      {action.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={[styles.emptyBox, { backgroundColor: colors.bg, borderRadius: radii.md }]}>
                <Text style={{ fontSize: fs(12.5), color: colors.g500, textAlign: 'center' }}>
                  {emptyHint}
                </Text>
              </View>
            )}

            {!isWeb && (
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Abbrechen"
                style={({ pressed }) => [
                  styles.cancelBtn,
                  {
                    backgroundColor: colors.input,
                    borderRadius: radii.md,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={{ fontSize: fs(14), fontWeight: '600', color: colors.g700 }}>
                  Abbrechen
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.42)',
  },
  backdropMobile: {
    justifyContent: 'flex-end',
  },
  backdropWeb: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  sheetMobile: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '85%',
  },
  sheetWeb: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: 1,
    paddingBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 2,
  },
  previewBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSlot: {
    paddingVertical: 2,
  },
  actionList: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  actionIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    padding: 12,
  },
  cancelBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
});
