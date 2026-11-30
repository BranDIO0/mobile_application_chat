import { StyleSheet, Text, View } from 'react-native';
import { LogOut, Trash2 } from 'lucide-react-native';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useTheme } from '../../theme/theme';

interface ChatActionConfirmProps {
  visible: boolean;
  action: 'leave' | 'delete';
  channelName: string;
  isModuleMain?: boolean;
  subrooms?: Array<{ id: string; chatid: number; name: string }>;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/**
 * Confirmation dialog for leaving or deleting a chat room / module (with cascade warning list).
 */
export function ChatActionConfirm({
  visible,
  action,
  channelName,
  isModuleMain,
  subrooms,
  onConfirm,
  onClose,
}: ChatActionConfirmProps) {
  const { colors, fs } = useTheme();
  const subCount = subrooms?.length ?? 0;

  const label =
    action === 'leave'
      ? 'Gruppe verlassen'
      : isModuleMain
        ? subCount > 0
          ? `Modul + ${subCount} Unterräume löschen`
          : 'Modul löschen'
        : 'Raum löschen';

  const description =
    action === 'leave'
      ? `Möchtest du die Gruppe „${channelName}“ wirklich verlassen?`
      : isModuleMain
        ? `Möchtest du das Modul „${channelName}“ wirklich vollständig löschen?`
        : `Möchtest du den Raum „${channelName}“ wirklich löschen?`;

  const warningBox =
    action === 'delete' && isModuleMain && subCount > 0 ? (
      <View
        style={[
          styles.cascadeBox,
          { backgroundColor: colors.warnBg, borderColor: 'rgba(180, 83, 9, 0.35)' },
        ]}
      >
        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.warn }}>
          Schutz vor toten Daten ({subCount} Unterräume):
        </Text>
        <Text style={{ fontSize: fs(11.5), color: colors.g700, marginTop: 2 }}>
          Das Modul kann nur zusammen mit allen zugehörigen Unterräumen gelöscht werden. Folgende
          Unterräume werden zuerst entfernt:
        </Text>
        {subrooms!.map((sr) => (
          <Text key={sr.id} style={{ fontSize: fs(11.5), color: colors.g900, fontWeight: '600' }}>
            • {sr.name} (#{sr.chatid})
          </Text>
        ))}
      </View>
    ) : undefined;

  return (
    <ConfirmDialog
      visible={visible}
      icon={
        action === 'leave' ? (
          <LogOut size={30} color={colors.red} />
        ) : (
          <Trash2 size={30} color={colors.red} />
        )
      }
      title={`${label}?`}
      description={description}
      confirmLabel={label}
      busyLabel={action === 'leave' ? 'Verlasse…' : 'Lösche…'}
      warningBox={warningBox}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}

const styles = StyleSheet.create({
  cascadeBox: {
    width: '100%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 3,
    marginTop: 4,
  },
});
