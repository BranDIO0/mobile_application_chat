import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, ChevronRight, GraduationCap, Plus, Search, X } from 'lucide-react-native';
import { MainHeader, TabBar } from '../../components/Layout';
import { FacultyIcon } from '../../components/common/FacultyIcon';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import {
  FacultyFilterBar,
  type FacultyFilterValue,
} from '../../components/groups/FacultyFilterBar';
import {
  FACULTIES,
  getFacultyById,
  resolveModuleFacultyId,
} from '../../data/faculties';
import { moduleMatchesProgram } from '../../data/programs';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function Catalog() {
  const { modules, joinModule, openModuleMain, canCreateModule, activeSemesterLabel, isOffline } =
    useServerState();
  const { setModuleModalOpen, setSubgroupModal } = useUI();
  const { mockMode, userId, detectedProgram } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const [q, setQ] = useState('');
  const [filterState, setFilterState] = useState<{
    userId: string;
    value: FacultyFilterValue;
  } | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const defaultFilter: FacultyFilterValue = detectedProgram ? 'my-program' : 'all';
  const selectedFaculty: FacultyFilterValue =
    filterState?.userId === userId
      ? filterState.value === 'my-program' && !detectedProgram
        ? 'all'
        : filterState.value
      : defaultFilter;

  const setSelectedFaculty = (value: FacultyFilterValue) => {
    setFilterState({ userId, value });
  };

  const needle = q.trim().toLowerCase();

  const searchMatched = useMemo(
    () =>
      modules.filter((m) => {
        if (!needle) return true;
        const fac = getFacultyById(resolveModuleFacultyId(m));
        return `${m.full} ${m.short} ${m.code} ${m.prof} ${fac.name} ${fac.shortName}`
          .toLowerCase()
          .includes(needle);
      }),
    [modules, needle],
  );

  const facultyCounts = useMemo(() => {
    const counts: Record<FacultyFilterValue, number> = {
      'my-program': 0,
      all: searchMatched.length,
      an: 0,
      eg: 0,
      ms: 0,
      mt: 0,
      wt: 0,
      it: 0,
      sp: 0,
    };
    for (const m of searchMatched) {
      const fId = resolveModuleFacultyId(m);
      counts[fId] += 1;
      if (detectedProgram && moduleMatchesProgram(m, detectedProgram)) {
        counts['my-program'] += 1;
      }
    }
    return counts;
  }, [detectedProgram, searchMatched]);

  const list = useMemo(() => {
    if (selectedFaculty === 'all') return searchMatched;
    if (selectedFaculty === 'my-program' && detectedProgram) {
      return searchMatched.filter((m) => moduleMatchesProgram(m, detectedProgram));
    }
    return searchMatched.filter((m) => resolveModuleFacultyId(m) === selectedFaculty);
  }, [detectedProgram, searchMatched, selectedFaculty]);

  const visibleFaculties =
    selectedFaculty === 'all' || selectedFaculty === 'my-program'
      ? FACULTIES
      : FACULTIES.filter((f) => f.id === selectedFaculty);

  const hasActiveFilter = selectedFaculty !== 'all' || Boolean(needle);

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
            placeholder={`Fach oder Fakultät suchen… (${activeSemesterLabel})`}
            placeholderTextColor={colors.g500}
            style={{ flex: 1, fontSize: fs(14), color: colors.g900, paddingVertical: 8 }}
          />
          {q.length > 0 && (
            <Pressable
              onPress={() => setQ('')}
              accessibilityRole="button"
              accessibilityLabel="Suche zurücksetzen"
              style={{ padding: 4 }}
            >
              <X size={16} color={colors.g500} />
            </Pressable>
          )}
        </View>
        <FacultyFilterBar
          selected={selectedFaculty}
          counts={facultyCounts}
          detectedProgram={detectedProgram}
          onSelect={setSelectedFaculty}
        />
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
        {visibleFaculties.map((fac) => {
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
                <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.g500 }}>
                  {items.length}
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
          <View style={styles.emptyWrap}>
            <Text style={{ color: colors.g500, fontSize: fs(14), textAlign: 'center' }}>
              {needle
                ? `Kein Fach gefunden für „${q}“.`
                : selectedFaculty === 'my-program' && detectedProgram
                  ? `Keine Module für ${detectedProgram.chipLabel} gefunden.`
                  : `Keine Module in ${getFacultyById(selectedFaculty === 'all' || selectedFaculty === 'my-program' ? undefined : selectedFaculty).name}.`}
            </Text>
            {hasActiveFilter && (
              <Pressable
                onPress={() => {
                  setQ('');
                  setSelectedFaculty('all');
                }}
                style={[styles.resetBtn, { backgroundColor: colors.input, borderRadius: radii.pill }]}
              >
                <Text style={{ color: colors.navy, fontSize: fs(12.5), fontWeight: '700' }}>
                  Alle Studiengänge anzeigen
                </Text>
              </Pressable>
            )}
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
  emptyWrap: {
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  resetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
