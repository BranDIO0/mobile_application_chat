import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Trash2, Volume2, VolumeX } from 'lucide-react-native';
import type { Channel } from '../../data/catalog';
import { useTheme } from '../../theme/theme';

interface SubroomActionSheetProps {
  channel: Channel | null;
  muted: boolean;
  canDelete: boolean;
  onToggleMute: (c: Channel) => void;
  onOpen: (c: Channel) => void;
  onRequestDelete: (c: Channel) => void;
  onClose: () => void;
}

/**
 * Bottom sheet shown after long-pressing a subroom in the chat tree.
 */
export function SubroomActionSheet({
  channel,
  muted,
  canDelete,
  onToggleMute,
  onOpen,
  onRequestDelete,
  onClose,
}: SubroomActionSheetProps) {
  const { colors, fs, radii } = useTheme();

  return (
    <Modal visible={Boolean(channel)} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose}>
        {channel && (
          <Pressable
            style={[styles.sheetBox, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.g300 }]} />
            <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
              {channel.name}
            </Text>
            <Text style={{ fontSize: fs(12.5), color: colors.g500, marginBottom: 14 }}>
              Unterraum #{channel.chatid} · {channel.members} Teiln.
            </Text>

            <View style={{ gap: 8 }}>
              <Pressable
                onPress={() => onToggleMute(channel)}
                style={[styles.sheetPrimaryBtn, { backgroundColor: colors.navy, borderRadius: radii.md }]}
              >
                {muted ? (
                  <>
                    <Volume2 size={18} color="#ffffff" />
                    <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                      Stummschaltung aufheben (Entstummen)
                    </Text>
                  </>
                ) : (
                  <>
                    <VolumeX size={18} color="#ffffff" />
                    <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                      Unterraum stummschalten
                    </Text>
                  </>
                )}
              </Pressable>

              <Pressable
                onPress={() => onOpen(channel)}
                style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
              >
                <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                  Unterraum öffnen
                </Text>
              </Pressable>

              {canDelete ? (
                <Pressable
                  onPress={() => onRequestDelete(channel)}
                  style={[styles.sheetDangerBtn, { backgroundColor: colors.red10, borderRadius: radii.md }]}
                >
                  <Trash2 size={17} color={colors.red} />
                  <Text style={{ color: colors.red, fontWeight: '700', fontSize: fs(14) }}>
                    Unterraum löschen
                  </Text>
                </Pressable>
              ) : (
                <View
                  style={{
                    padding: 10,
                    backgroundColor: colors.input,
                    borderRadius: radii.md,
                  }}
                >
                  <Text style={{ fontSize: fs(12), color: colors.g500, textAlign: 'center' }}>
                    Nur eigene Unterräume (oder als Admin) können gelöscht werden.
                  </Text>
                </View>
              )}

              <Pressable
                onPress={onClose}
                style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
              >
                <Text style={{ color: colors.g600, fontWeight: '600', fontSize: fs(14) }}>
                  Abbrechen
                </Text>
              </Pressable>
            </View>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.45)',
    justifyContent: 'flex-end',
  },
  sheetBox: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetPrimaryBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sheetSecondaryBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetDangerBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(227,0,57,0.3)',
  },
});
