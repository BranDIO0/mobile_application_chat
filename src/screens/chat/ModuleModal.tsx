import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import { SelectField } from '../../components/SelectField';
import { CATEGORIES, slugifyName } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { buildModuleMainRoomName } from '../../utils/roomParser';

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }));

export function ModuleModal() {
  const { moduleModalOpen, setModuleModalOpen } = useUI();
  const { createModule, activeSemesterCode, isOffline } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [shortName, setShortName] = useState('');
  const [fullName, setFullName] = useState('');
  const [code, setCode] = useState('');
  const [prof, setProf] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0] ?? 'Pflicht — 1. Semester');
  const [busy, setBusy] = useState(false);

  if (!moduleModalOpen) return null;
  const close = () => setModuleModalOpen(false);

  const previewMod = {
    id: 'preview',
    slug: slugifyName(shortName.trim() || 'Modul'),
    abbr: 'M',
    short: shortName.trim() || 'Modul',
    full: fullName.trim() || 'Modul',
    code: code || 'INFB',
    prof: prof || 'Prof.',
    participants: 1,
    category,
    joined: true,
  };
  const previewServerName = buildModuleMainRoomName(previewMod, activeSemesterCode);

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
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
                Neues Modul (Kurs) anlegen
              </Text>
              <Text style={{ fontSize: fs(12.5), color: colors.g500, marginBottom: 14 }}>
                Erstellt das Modul + öffentlichen Hauptkanal auf dem Server
              </Text>

              <View style={{ gap: 11 }}>
                {isOffline && (
                  <OfflineNotice message="Offline – neue Module können erst mit Serververbindung erstellt werden." />
                )}
                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                    Kurzname (max. 14 Zeichen) *
                  </Text>
                  <TextInput
                    value={shortName}
                    onChangeText={setShortName}
                    maxLength={14}
                    placeholder="z. B. Mobile UI"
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
                  <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                    Server-Raumname: {previewServerName} ({previewServerName.length}/30 Zeichen)
                  </Text>
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                    Vollständiger Modulname
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="z. B. Mobile User Interfaces"
                    placeholderTextColor={colors.g500}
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
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                      Modul-Code
                    </Text>
                    <TextInput
                      value={code}
                      onChangeText={setCode}
                      placeholder="z. B. INFB501"
                      placeholderTextColor={colors.g500}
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
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                      Dozent/in
                    </Text>
                    <TextInput
                      value={prof}
                      onChangeText={setProf}
                      placeholder="z. B. Prof. Kohl"
                      placeholderTextColor={colors.g500}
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
                  </View>
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                    Kategorie
                  </Text>
                  <SelectField
                    label="Kategorie wählen"
                    value={category}
                    options={CATEGORY_OPTIONS}
                    onChange={setCategory}
                    disabled={busy}
                  />
                </View>

                <Pressable
                  disabled={!shortName.trim() || busy || isOffline}
                  onPress={async () => {
                    if (!shortName.trim() || busy || isOffline) return;
                    setBusy(true);
                    await createModule(
                      shortName.trim(),
                      fullName.trim() || shortName.trim(),
                      code.trim(),
                      prof.trim(),
                      category,
                    );
                    setBusy(false);
                  }}
                  style={[
                    styles.sheetPrimaryBtn,
                    {
                      backgroundColor: !shortName.trim() || busy || isOffline ? colors.g300 : colors.red,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                    {busy ? 'Erstelle Modul…' : 'Modul & Hauptkanal erstellen'}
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
              </View>
            </ScrollView>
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
