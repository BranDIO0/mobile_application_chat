import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Plus, X } from 'lucide-react-native';
import { SubHeader } from '../../components/Layout';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import { SelectField } from '../../components/SelectField';
import { useAuthContext, useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { buildCustomGroupRoomName } from '../../utils/roomParser';

const FREEGROUP_TYPES = [
  { value: 'Freies Projekt', label: 'Freies Projekt' },
  { value: 'Studiengruppe', label: 'Studiengruppe' },
  { value: 'AStA / Hochschulgruppe', label: 'AStA / Hochschulgruppe' },
];

export function FreeGroup() {
  const { createCustomGroup, isOffline } = useServerState();
  const { mockMode } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const [name, setName] = useState('');
  const [type, setType] = useState('Freies Projekt');
  const [invitee, setInvitee] = useState('');
  const [chips, setChips] = useState<string[]>(() => (mockMode ? ['abcdit44', 'abcdit09'] : []));
  const [busy, setBusy] = useState(false);

  const canCreate = Boolean(name.trim()) && !busy && !isOffline;
  const create = async () => {
    if (!canCreate) return;
    setBusy(true);
    await createCustomGroup(name.trim(), type, chips);
    setBusy(false);
  };
  const addChip = () => {
    const v = invitee.trim().toLowerCase();
    if (v && !chips.includes(v)) setChips([...chips, v]);
    setInvitee('');
  };
  const previewCustomName = buildCustomGroupRoomName(name.trim() || 'Name');

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title="Neue Gruppe" backIcon={<X size={24} color={colors.g900} />}>
        <Pressable disabled={!canCreate} onPress={() => void create()} style={{ paddingHorizontal: 8 }}>
          <Text
            style={{
              fontSize: fs(14),
              fontWeight: '700',
              color: canCreate ? colors.navy : colors.g400,
            }}
          >
            {busy ? '…' : 'Erstellen'}
          </Text>
        </Pressable>
      </SubHeader>
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.formBody} keyboardShouldPersistTaps="handled">
          {isOffline && (
            <OfflineNotice message="Offline – neue Gruppen können erst mit Serververbindung erstellt werden." />
          )}
          <View style={styles.field}>
            <Text style={{ fontSize: fs(13), fontWeight: '600', color: colors.g700 }}>
              Gruppenname *
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={22}
              placeholder="z. B. Webtech Team"
              placeholderTextColor={colors.g500}
              editable={!busy}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
              Wird als {previewCustomName} ({previewCustomName.length}/30 Zeichen) auf dem Server
              angelegt
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={{ fontSize: fs(13), fontWeight: '600', color: colors.g700 }}>Typ</Text>
            <SelectField
              label="Gruppentyp"
              value={type}
              options={FREEGROUP_TYPES}
              onChange={setType}
              disabled={busy}
            />
          </View>

          <View
            style={[
              styles.panel,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <Text style={{ fontSize: fs(13.5), fontWeight: '700', color: colors.g900 }}>
              Mitglieder einladen
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={invitee}
                onChangeText={setInvitee}
                onSubmitEditing={addChip}
                placeholder="Kürzel eingeben…"
                placeholderTextColor={colors.g500}
                autoCapitalize="none"
                editable={!busy}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.input,
                    borderColor: colors.line,
                    color: colors.g900,
                    borderRadius: radii.md,
                    fontSize: fs(14),
                  },
                ]}
              />
              <Pressable
                onPress={addChip}
                style={[styles.joinBtn, { backgroundColor: colors.navy, borderRadius: radii.md }]}
              >
                <Plus size={18} color="#ffffff" />
              </Pressable>
            </View>
            {chips.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {chips.map((c) => (
                  <View key={c} style={[styles.chip, { backgroundColor: colors.chatBg }]}>
                    <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.navy }}>
                      {c}
                    </Text>
                    <Pressable onPress={() => setChips(chips.filter((x) => x !== c))}>
                      <X size={14} color={colors.navy} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          <Pressable
            disabled={!canCreate}
            onPress={() => void create()}
            style={[
              styles.btnPrimary,
              {
                backgroundColor: canCreate ? colors.red : colors.g300,
                borderRadius: radii.lg,
              },
            ]}
          >
            <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(15) }}>
              {busy ? 'Erstelle Gruppe…' : 'Gruppe erstellen'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  formBody: {
    padding: 18,
    gap: 12,
  },
  field: {
    gap: 5,
  },
  input: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  panel: {
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  joinBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
