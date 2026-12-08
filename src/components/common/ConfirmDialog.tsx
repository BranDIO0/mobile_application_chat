import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/theme';

interface ConfirmDialogProps {
  visible: boolean;
  icon?: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  busyLabel?: string;
  cancelLabel?: string;
  warningBox?: ReactNode;
  /** Blendet den Bestätigen-Button aus, z. B. wenn die Aktion gerade nicht erlaubt ist (Issue #59) */
  hideConfirm?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

/**
 * Reusable confirmation modal used by LogoutButton and ChatActionConfirm (leave/delete).
 */
export function ConfirmDialog({
  visible,
  icon,
  title,
  description,
  confirmLabel,
  busyLabel = 'Bitte warten…',
  cancelLabel = 'Abbrechen',
  warningBox,
  hideConfirm = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { colors, fs, radii } = useTheme();
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <Pressable style={styles.backdrop} onPress={() => !busy && onClose()}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {icon}
          <Text style={[styles.title, { fontSize: fs(17), color: colors.g900 }]}>{title}</Text>
          <Text style={[styles.desc, { fontSize: fs(13.5), color: colors.g600 }]}>
            {description}
          </Text>
          {warningBox}
          <View style={styles.actions}>
            {!hideConfirm && (
              <Pressable
                disabled={busy}
                onPress={async () => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    await onConfirm();
                  } finally {
                    setBusy(false);
                    onClose();
                  }
                }}
                style={[
                  styles.btn,
                  { backgroundColor: colors.red, borderRadius: radii.md, opacity: busy ? 0.65 : 1 },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                  {busy ? busyLabel : confirmLabel}
                </Text>
              </Pressable>
            )}
            <Pressable
              disabled={busy}
              onPress={onClose}
              style={[styles.btn, { backgroundColor: colors.input, borderRadius: radii.md }]}
            >
              <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                {cancelLabel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 8,
    marginTop: 8,
  },
  btn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
