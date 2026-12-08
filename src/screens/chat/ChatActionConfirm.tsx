import { StyleSheet, Text, View } from 'react-native';
import { LogOut, ShieldAlert, Trash2 } from 'lucide-react-native';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import type { ModuleDeletionCheck } from '../../hooks/chat/useRoomPermissions';
import { useTheme } from '../../theme/theme';

interface ChatActionConfirmProps {
  visible: boolean;
  action: 'leave' | 'delete';
  channelName: string;
  isModuleMain?: boolean;
  subrooms?: Array<{ id: string; chatid: number; name: string }>;
  /** Ergebnis der Eigentümer-Prüfung vor dem Löschen eines Moduls (Issue #59) */
  deletionCheck?: ModuleDeletionCheck;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/**
 * Confirmation dialog for leaving or deleting a chat room / module (with cascade warning list).
 * If the module contains rooms owned by other people, deletion is blocked and the owners are listed.
 */
export function ChatActionConfirm({
  visible,
  action,
  channelName,
  isModuleMain,
  subrooms,
  deletionCheck,
  onConfirm,
  onClose,
}: ChatActionConfirmProps) {
  const { colors, fs } = useTheme();
  const subCount = subrooms?.length ?? 0;
  const blocked = action === 'delete' && isModuleMain && deletionCheck && !deletionCheck.canDelete;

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
      : blocked
        ? `Das Modul „${channelName}“ kann gerade nicht gelöscht werden, weil darin Räume anderer Personen liegen.`
        : isModuleMain
          ? `Möchtest du das Modul „${channelName}“ wirklich vollständig löschen?`
          : `Möchtest du den Raum „${channelName}“ wirklich löschen?`;

  const blockedBox =
    blocked && deletionCheck ? (
      <View
        style={[
          styles.cascadeBox,
          { backgroundColor: colors.red10, borderColor: 'rgba(227, 0, 57, 0.3)' },
        ]}
        accessibilityRole="alert"
      >
        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.red }}>
          Löschen nicht möglich – Räume anderer Personen:
        </Text>
        <Text style={{ fontSize: fs(11.5), color: colors.g700, marginTop: 2 }}>
          Räume können auf dem Server nur von ihrem Eigentümer gelöscht werden. Damit kein halb
          gelöschtes Modul entsteht, wird nichts gelöscht.
        </Text>
        {deletionCheck.mainForeign && (
          <Text style={{ fontSize: fs(11.5), color: colors.g900, fontWeight: '600' }}>
            • Hauptkanal
            {deletionCheck.mainOwnerLabel ? ` – gehört ${deletionCheck.mainOwnerLabel}` : ''}
          </Text>
        )}
        {deletionCheck.blockedSubrooms.map((sr) => (
          <Text key={sr.id} style={{ fontSize: fs(11.5), color: colors.g900, fontWeight: '600' }}>
            • {sr.name} (#{sr.chatid}){sr.ownerLabel ? ` – gehört ${sr.ownerLabel}` : ''}
          </Text>
        ))}
        <Text style={{ fontSize: fs(11.5), color: colors.g700, marginTop: 4 }}>
          Bitte die Eigentümer:innen, ihre Räume zuerst zu löschen. Danach kannst du das Modul
          löschen.
        </Text>
      </View>
    ) : undefined;

  const warningBox =
    blockedBox ??
    (action === 'delete' && isModuleMain && subCount > 0 ? (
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
    ) : undefined);

  return (
    <ConfirmDialog
      visible={visible}
      icon={
        action === 'leave' ? (
          <LogOut size={30} color={colors.red} />
        ) : blocked ? (
          <ShieldAlert size={30} color={colors.red} />
        ) : (
          <Trash2 size={30} color={colors.red} />
        )
      }
      title={blocked ? 'Modul kann nicht gelöscht werden' : `${label}?`}
      description={description}
      confirmLabel={label}
      busyLabel={action === 'leave' ? 'Verlasse…' : 'Lösche…'}
      cancelLabel={blocked ? 'Schließen' : undefined}
      hideConfirm={Boolean(blocked)}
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
