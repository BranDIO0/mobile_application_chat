import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import { SelectField } from '../../components/SelectField';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { getStoredNameLength, getSubgroupNameBudget } from '../../utils/roomParser';

const SUBGROUP_TYPE_OPTIONS = [
  { value: 'Lerngruppe', label: 'Lerngruppe' },
  { value: 'Übungsblatt', label: 'Übungsblatt' },
  { value: 'Projekt', label: 'Projekt' },
];

export function SubgroupModal() {
  const { subgroupModal, setSubgroupModal, navigate } = useUI();
  const { modules, activeChannel, createSubgroup, activeSemesterCode, isOffline } =
    useServerState();
  const { colors, fs, radii } = useTheme();
  const joinedMods = modules.filter((m) => m.joined);
  const initialModId =
    joinedMods.find((m) => m.id === subgroupModal)?.id ??
    joinedMods.find((m) => m.id === activeChannel?.moduleId)?.id ??
    joinedMods[0]?.id ??
    '';

  const [selectedModId, setSelectedModId] = useState<string>(initialModId);
  const [name, setName] = useState('');
  const [type, setType] = useState('Lerngruppe');
  const [busy, setBusy] = useState(false);

  if (!subgroupModal) return null;
  const close = () => setSubgroupModal(null);
  const currentMod = modules.find((m) => m.id === selectedModId) ?? joinedMods[0];
  if (!currentMod) return null;

  // Der Server erlaubt 30 Zeichen pro Raumname; davon belegt das Präfix
  // (z. B. „WS26_MOD_Mathe_1_SUBS_“) je nach Modul 21–28 Zeichen (#133).
  const nameBudget = getSubgroupNameBudget(currentMod, type, activeSemesterCode);
  const usedChars = getStoredNameLength(name);
  const remainingChars = Math.max(0, nameBudget - usedChars);
  const handleNameChange = (next: string) => {
    // Nur so viel annehmen, wie auf dem Server gespeichert werden kann
    // (auch beim Einfügen längerer Texte), statt später still abzuschneiden.
    let limited = next;
    while (limited.length > 0 && getStoredNameLength(limited) > nameBudget) {
      limited = limited.slice(0, -1);
    }
    setName(limited);
  };
  const modOptions = joinedMods.map((m) => ({ value: m.id, label: `${m.short} — ${m.full}` }));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.sheetBackdrop} onPress={close}>
          <Pressable
            style={[styles.sheetBox, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.g300 }]} />
            <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
              Untergruppe erstellen
            </Text>
            <Text style={{ fontSize: fs(12.5), color: colors.g500, marginBottom: 14 }}>
              in {currentMod.short} · {activeSemesterCode}
            </Text>

            <View style={{ gap: 12 }}>
              {isOffline && (
                <OfflineNotice message="Offline – Untergruppen können erst mit Serververbindung erstellt werden." />
              )}
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                  Zugehöriges Modul (Kurs) *
                </Text>
                <SelectField
                  label="Modul auswählen"
                  value={selectedModId}
                  options={modOptions}
                  onChange={setSelectedModId}
                  disabled={busy}
                />
              </View>

              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                  Name der Untergruppe *
                </Text>
                <TextInput
                  value={name}
                  onChangeText={handleNameChange}
                  placeholder="z. B. Lerngruppe B"
                  placeholderTextColor={colors.g500}
                  autoFocus
                  editable={!busy}
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: colors.input,
                      borderColor: colors.inputBorder,
                      color: colors.g900,
                      borderRadius: radii.md,
                      fontSize: fs(14),
                    },
                  ]}
                />
                <Text
                  style={{
                    fontSize: fs(11.5),
                    color: remainingChars === 0 ? colors.red : colors.g500,
                  }}
                >
                  {remainingChars === 1
                    ? 'Noch 1 Zeichen frei'
                    : `Noch ${remainingChars} von ${nameBudget} Zeichen frei`}
                  {usedChars > nameBudget ? ' – der Name wird gekürzt' : ''}
                </Text>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                  Typ
                </Text>
                <SelectField
                  label="Untergruppen-Typ"
                  value={type}
                  options={SUBGROUP_TYPE_OPTIONS}
                  onChange={setType}
                  disabled={busy}
                />
              </View>

              <Pressable
                disabled={!name.trim() || busy || isOffline}
                onPress={async () => {
                  if (!name.trim() || busy || isOffline) return;
                  setBusy(true);
                  await createSubgroup(currentMod.id, name.trim(), type);
                  setBusy(false);
                }}
                style={[
                  styles.sheetPrimaryBtn,
                  {
                    backgroundColor: !name.trim() || busy || isOffline ? colors.g300 : colors.red,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                  {busy ? 'Erstelle…' : 'Untergruppe erstellen'}
                </Text>
              </Pressable>

              <Pressable
                disabled={busy}
                onPress={close}
                style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
              >
                <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                  Abbrechen
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  close();
                  navigate('freegroup');
                }}
                style={{ alignItems: 'center', paddingVertical: 6 }}
              >
                <Text
                  style={{
                    color: colors.navy80,
                    fontSize: fs(13),
                    fontWeight: '600',
                    textDecorationLine: 'underline',
                  }}
                >
                  Lieber eine freie Gruppe anlegen? Hier klicken
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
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
  modalInput: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
