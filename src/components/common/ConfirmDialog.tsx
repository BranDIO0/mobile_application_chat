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
  /** Optionale Zusatzaktion über dem Bestätigen-Button; schließt den Dialog nicht. */
  extraAction?: ConfirmDialogExtraAction;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export interface ConfirmDialogExtraAction {
  label: string;
  busyLabel?: string;
  /** Button sichtbar, aber nicht bedienbar (z. B. offline). */
  disabled?: boolean;
  /** Läuft die Aktion bereits von außen (z. B. automatischer Versand)? */
  busy?: boolean;
  onPress: () => Promise<void> | void;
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
  extraAction,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { colors, fs, radii } = useTheme();
  const [busyAction, setBusyAction] = useState<'confirm' | 'extra' | null>(null);
  const extraBusy = busyAction === 'extra' || Boolean(extraAction?.busy);
  // Während irgendeine Aktion läuft, sind alle Buttons gesperrt.
  const busy = busyAction !== null || extraBusy;
  const extraDisabled = busy || Boolean(extraAction?.disabled);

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
            {extraAction && (
              <Pressable
                disabled={extraDisabled}
                accessibilityRole="button"
                accessibilityState={{ disabled: extraDisabled, busy: extraBusy }}
                onPress={async () => {
                  if (extraDisabled) return;
                  setBusyAction('extra');
                  try {
                    await extraAction.onPress();
                  } finally {
                    setBusyAction(null);
                  }
                }}
                style={[
                  styles.btn,
                  {
                    backgroundColor: colors.navy,
                    borderRadius: radii.md,
                    opacity: extraDisabled ? 0.45 : 1,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                  {extraBusy ? (extraAction.busyLabel ?? busyLabel) : extraAction.label}
                </Text>
              </Pressable>
            )}
            <Pressable
              disabled={busy}
              onPress={async () => {
                if (busy) return;
                setBusyAction('confirm');
                try {
                  await onConfirm();
                } finally {
                  setBusyAction(null);
                  onClose();
                }
              }}
              style={[
                styles.btn,
                { backgroundColor: colors.red, borderRadius: radii.md, opacity: busy ? 0.65 : 1 },
              ]}
            >
              <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                {busyAction === 'confirm' ? busyLabel : confirmLabel}
              </Text>
            </Pressable>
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
