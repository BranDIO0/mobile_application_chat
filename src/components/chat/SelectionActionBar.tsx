import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Copy, Forward, Trash2, X } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';

interface SelectionActionBarProps {
  count: number;
  canCopy?: boolean;
  canForward?: boolean;
  canDelete?: boolean;
  onCopy: () => void;
  onForward?: () => void;
  onDelete?: () => void;
  onCancel: () => void;
}

/**
 * Contextual bottom action bar displayed during message multi-select mode.
 * Shows selection count and bulk actions (Copy, and optional Forward / Delete).
 * Uses compact spacing to keep the count and labeled actions on one row.
 */
export function SelectionActionBar({
  count,
  canCopy = true,
  canForward = false,
  canDelete = false,
  onCopy,
  onForward,
  onDelete,
  onCancel,
}: SelectionActionBarProps) {
  const { colors, fs, radii } = useTheme();
  const insets = useSafeAreaInsets();

  const countLabel = count === 1 ? '1 ausgewählt' : `${count} ausgewählt`;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      <View style={styles.leftGroup}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Auswahl abbrechen"
          style={({ pressed }) => [
            styles.closeBtn,
            {
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <X size={18} color={colors.navy} strokeWidth={2.3} />
        </Pressable>
        <Text
          numberOfLines={1}
          style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}
        >
          {countLabel}
        </Text>
      </View>

      <View style={styles.actionsGroup}>
        <Pressable
          disabled={!canCopy || count === 0}
          onPress={onCopy}
          accessibilityRole="button"
          accessibilityLabel="Ausgewählte Nachrichten kopieren"
          style={({ pressed }) => [
            styles.actionBtn,
            {
              backgroundColor: colors.navy,
              borderRadius: radii.md,
              opacity: !canCopy || count === 0 ? 0.45 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <Copy size={14} color="#ffffff" strokeWidth={2.2} />
          <Text style={{ fontSize: fs(12), fontWeight: '700', color: '#ffffff' }}>Kopieren</Text>
        </Pressable>

        {onForward && (
          <Pressable
            disabled={!canForward || count === 0}
            onPress={onForward}
            accessibilityRole="button"
            accessibilityLabel="Ausgewählte Nachrichten weiterleiten"
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: colors.chatBg,
                borderColor: colors.chatLine,
                borderWidth: 1,
                borderRadius: radii.md,
                opacity: !canForward || count === 0 ? 0.45 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Forward size={14} color={colors.navy} strokeWidth={2.2} />
            <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
              Weiterleiten
            </Text>
          </Pressable>
        )}

        {onDelete && canDelete && (
          <Pressable
            disabled={count === 0}
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel="Ausgewählte Nachrichten löschen"
            style={({ pressed }) => [
              styles.iconDangerBtn,
              {
                backgroundColor: colors.red10,
                borderRadius: radii.md,
                opacity: count === 0 ? 0.45 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Trash2 size={17} color={colors.red} strokeWidth={2.2} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    paddingLeft: 6,
    paddingRight: 14,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  closeBtn: {
    width: 30,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: 6,
  },
  iconDangerBtn: {
    width: 30,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(227, 0, 57, 0.3)',
  },
});
