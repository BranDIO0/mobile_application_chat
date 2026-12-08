import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';

/** Shared, keyboard-safe dialog shell; backdrop, Escape/Android back, and X cancel. */
export function HelpDialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const { colors, fs, reducedMotion } = useTheme();
  return (
    <Modal visible transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}
            onPress={(event) => event.stopPropagation()}
            accessibilityViewIsModal
          >
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={{ flex: 1, fontSize: fs(18), fontWeight: '700', color: colors.navy }}>
                {title}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Schließen" onPress={onClose} style={styles.close}>
                <X size={20} color={colors.navy} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, maxHeight: '90%', borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 8 },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingTop: 12, gap: 14 },
});
