import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, ChevronRight, GraduationCap, Plus, Search } from 'lucide-react-native';
import { MainHeader, TabBar } from '../../components/Layout';
import { FacultyIcon } from '../../components/common/FacultyIcon';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import { FACULTIES, resolveModuleFacultyId } from '../../data/faculties';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function Catalog() {
  const { modules, joinModule, openModuleMain, canCreateModule, activeSemesterLabel, isOffline } =
    useServerState();
  const { setModuleModalOpen, setSubgroupModal } = useUI();
  const { mockMode } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const [q, setQ] = useState('');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const list = modules.filter(
    (m) => !needle || `${m.full} ${m.code} ${m.prof}`.toLowerCase().includes(needle),
  );

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <MainHeader title="Modulkatalog" />
      <View
        style={[
          styles.searchBarWrap,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <View
          style={[
            styles.searchInputWrap,
            { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
          ]}
        >
          <Search size={18} color={colors.g500} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={`Fach suchen… (${activeSemesterLabel})`}
            placeholderTextColor={colors.g500}
            style={{ flex: 1, fontSize: fs(14), color: colors.g900, paddingVertical: 8 }}
          />
        </View>
        {isOffline && (
          <OfflineNotice message="Offline – gespeicherte Kurse bleiben lesbar; Beitreten & Erstellen erfordern eine Verbindung." />
        )}
        {canCreateModule ? (
          <Pressable
            disabled={isOffline}
            onPress={() => setModuleModalOpen(true)}
            style={({ pressed }) => [
              styles.btnPrimary,
              {
                height: 42,
                backgroundColor: isOffline ? colors.g300 : colors.red,
                borderRadius: radii.md,
                opacity: isOffline ? 0.7 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Plus size={18} color="#ffffff" />
            <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
              Neues Modul (Kurs) erstellen
            </Text>
          </Pressable>
        ) : (
          <View
            style={[
              styles.studentHintBox,
              { backgroundColor: colors.chatBg, borderColor: colors.chatLine, borderRadius: radii.md },
            ]}
          >
            <GraduationCap size={16} color={colors.navy} strokeWidth={2.2} />
            <Text style={{ flex: 1, fontSize: fs(12), color: colors.navy }}>
              Studierenden-Ansicht: Du kannst Kursen beitreten & eigene Lerngruppen erstellen
              (Module werden von Dozierenden angelegt).
            </Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.flex1}>
        {FACULTIES.map((fac) => {
          const items = list.filter((m) => resolveModuleFacultyId(m) === fac.id);
          if (!items.length) return null;
          return (
            <View key={fac.id}>
              <View style={styles.facHeadingRow}>
                <View style={[styles.facIconBadge, { backgroundColor: fac.bg }]}>
                  <FacultyIcon facultyId={fac.id} size={14} color={fac.accent} />
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.catHeading, { color: colors.g700, fontSize: fs(12) }]}
                >
                  {fac.name}
                </Text>
              </View>
              {items.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => m.joined && openModuleMain(m.id)}
                  style={[
                    styles.moduleItem,
                    { backgroundColor: colors.surface, borderBottomColor: colors.line },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={{ fontSize: fs(14.5), fontWeight: '700', color: colors.g900 }}>
                      {m.full}
                    </Text>
                    <Text style={{ fontSize: fs(12), color: colors.g500, marginTop: 2 }}>
                      {m.code} · {m.prof}
                      {mockMode || m.participants > 0 ? ` · ${m.participants} Teiln.` : ''}
                    </Text>
                  </View>
                  {m.joined ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Pressable
                        onPress={() => openModuleMain(m.id)}
                        style={[
                          styles.btnToChat,
                          { backgroundColor: colors.successBg, borderColor: colors.success },
                        ]}
                      >
                        <Check size={14} color={colors.success} strokeWidth={2.6} />
                        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.success }}>
                          Zum Chat
                        </Text>
                        <ChevronRight size={14} color={colors.success} strokeWidth={2.4} />
                      </Pressable>
                      <Pressable
                        disabled={isOffline}
                        onPress={() => setSubgroupModal(m.id)}
                        accessibilityLabel="Untergruppe erstellen"
                        style={[
                          styles.roundIconBtn,
                          { backgroundColor: colors.input, opacity: isOffline ? 0.45 : 1 },
                        ]}
                      >
                        <Plus size={16} color={colors.navy} />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      disabled={joiningId === m.id || isOffline}
                      onPress={async () => {
                        if (isOffline) return;
                        setJoiningId(m.id);
                        await joinModule(m.id);
                        setJoiningId(null);
                      }}
                      style={[
                        styles.joinBtn,
                        {
                          backgroundColor: isOffline ? colors.g300 : colors.navy,
                          borderRadius: radii.pill,
                        },
                      ]}
                    >
                      <Text style={{ color: '#ffffff', fontSize: fs(12.5), fontWeight: '700' }}>
                        {joiningId === m.id ? 'Beitritt…' : 'Beitreten'}
                      </Text>
                    </Pressable>
                  )}
                </Pressable>
              ))}
            </View>
          );
        })}
        {!list.length && (
          <View style={{ padding: 28, alignItems: 'center' }}>
            <Text style={{ color: colors.g500, fontSize: fs(14) }}>
              Kein Fach gefunden für „{q}“.
            </Text>
          </View>
        )}
      </ScrollView>
      <TabBar active="catalog" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  searchBarWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1.2,
  },
  btnPrimary: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  studentHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
  },
  facHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
  },
  facIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catHeading: {
    flex: 1,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  moduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  btnToChat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9999,
    borderWidth: 1,
  },
  roundIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
