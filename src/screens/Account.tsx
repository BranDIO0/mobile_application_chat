import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Calendar,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  HardDrive,
  LogOut,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react-native';
import { formatError } from '../api/client';
import { MainHeader, SubHeader, TabBar } from '../components/Layout';
import { SelectField } from '../components/SelectField';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import type { UserRole } from '../hooks/useAuth';
import { useTheme } from '../theme/theme';
import { formatFileSize } from '../utils/roomParser';
import {
  DEFAULT_SEMESTER_CONFIG,
  MONTH_NAMES_DE,
  computeSemesterCodeForDate,
  formatSemesterLabel,
} from '../utils/semesterConfig';

function LogoutButton({
  variant = 'danger',
  showIcon = false,
}: {
  variant?: 'danger' | 'secondary';
  showIcon?: boolean;
}) {
  const { logout } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const isDanger = variant === 'danger';

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.actionBtn,
          {
            backgroundColor: isDanger ? colors.red10 : colors.input,
            borderColor: isDanger ? 'rgba(227, 0, 57, 0.3)' : colors.line,
            borderRadius: radii.md,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        {showIcon && <LogOut size={18} color={isDanger ? colors.red : colors.g900} />}
        <Text
          style={{
            fontSize: fs(14),
            fontWeight: '700',
            color: isDanger ? colors.red : colors.g900,
          }}
        >
          Abmelden
        </Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => !busy && setOpen(false)}>
        <Pressable style={styles.dialogBackdrop} onPress={() => !busy && setOpen(false)}>
          <Pressable
            style={[styles.dialogCard, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <LogOut size={30} color={colors.red} />
            <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
              Abmelden?
            </Text>
            <Text style={{ fontSize: fs(13.5), color: colors.g600, textAlign: 'center' }}>
              Möchtest du dich wirklich abmelden? Lokale Caches und Entwürfe werden gelöscht.
            </Text>
            <View style={{ width: '100%', gap: 8, marginTop: 8 }}>
              <Pressable
                disabled={busy}
                onPress={async () => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    await logout();
                  } finally {
                    setBusy(false);
                    setOpen(false);
                  }
                }}
                style={[styles.dialogBtn, { backgroundColor: colors.red, borderRadius: radii.md }]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                  {busy ? 'Melde ab…' : 'Abmelden'}
                </Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => setOpen(false)}
                style={[styles.dialogBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
              >
                <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                  Abbrechen
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function Profile() {
  const { displayName, setDisplayName, userId, mockMode, userRole } = useAuthContext();
  const { modules, channels, openChannel, activeSemesterCode, activeSemesterLabel } =
    useServerState();
  const { navigate, toast } = useUI();
  const { colors, fs, radii } = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(displayName);

  const roleLabel =
    userRole === 'admin'
      ? 'Administrator · Vollzugriff'
      : userRole === 'dozent'
        ? 'Dozent:in · Lehrende'
        : 'Studierender';

  const roleChipLabel =
    userRole === 'admin' ? 'Admin-Ansicht' : userRole === 'dozent' ? '[Dozent]' : 'Studierender';

  const joined = modules.filter((m) => m.joined);
  const subs = channels.filter((c) => !c.archived && (c.moduleId ? c.name !== 'Hauptkanal' : true));
  const realSent = channels.reduce(
    (n, c) => n + c.messages.filter((m) => m.from === 'self').length,
    0,
  );
  const sent = mockMode ? 142 + realSent : realSent;

  const save = () => {
    if (draft.trim()) setDisplayName(draft.trim());
    setEditing(false);
    toast('Profil gespeichert');
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title="Profil">
        {mockMode && (
          <Pressable
            onPress={() => {
              if (editing) {
                save();
              } else {
                setDraft(displayName);
                setEditing(true);
              }
            }}
            style={{ paddingHorizontal: 8, paddingVertical: 6 }}
          >
            <Text style={{ color: colors.navy, fontWeight: '700', fontSize: fs(14) }}>
              {editing ? 'Fertig' : 'Bearbeiten'}
            </Text>
          </Pressable>
        )}
      </SubHeader>

      <ScrollView style={styles.flex1}>
        <View style={[styles.profileHero, { backgroundColor: colors.navy }]}>
          <View style={[styles.profileAv, { backgroundColor: colors.red }]}>
            <Text style={{ color: '#ffffff', fontSize: fs(28), fontWeight: '700' }}>
              {displayName.trim()[0]?.toUpperCase() ?? 'A'}
            </Text>
          </View>
          {editing ? (
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={save}
              autoFocus
              style={[
                styles.profileNameInput,
                { fontSize: fs(18), borderRadius: radii.md },
              ]}
            />
          ) : (
            <Text style={{ color: '#ffffff', fontSize: fs(21), fontWeight: '700', marginTop: 8 }}>
              {displayName}
            </Text>
          )}
          <Text style={{ color: '#c8d9e7', fontSize: fs(12.5), marginTop: 2 }}>
            {userId} · {roleLabel}
          </Text>
          <View style={styles.chipRow}>
            <View
              style={[
                styles.profileChip,
                userRole === 'dozent' && { backgroundColor: colors.red },
              ]}
            >
              <Text style={styles.profileChipText}>{roleChipLabel}</Text>
            </View>
            <View style={styles.profileChip}>
              <Text style={styles.profileChipText}>Informatik B.Sc.</Text>
            </View>
            <View style={styles.profileChip}>
              <Text style={styles.profileChipText}>{activeSemesterLabel}</Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.statRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={styles.statItem}>
            <Text style={{ fontSize: fs(20), fontWeight: '800', color: colors.navy }}>
              {joined.length}
            </Text>
            <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>Kurse</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={{ fontSize: fs(20), fontWeight: '800', color: colors.navy }}>
              {subs.length}
            </Text>
            <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>Lerngruppen</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={{ fontSize: fs(20), fontWeight: '800', color: colors.navy }}>{sent}</Text>
            <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>Nachrichten</Text>
          </View>
        </View>

        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          AKTIVE KURSE
        </Text>
        {joined.length === 0 && (
          <View style={{ padding: 18 }}>
            <Text style={{ color: colors.g500, fontSize: fs(13) }}>
              Noch keinem Kurs beigetreten.
            </Text>
          </View>
        )}
        {joined.map((m) => {
          const chs = channels.filter((c) => !c.archived && c.moduleId === m.id);
          const subCount = chs.filter((c) => c.name !== 'Hauptkanal').length;
          const main = chs.find((c) => c.name === 'Hauptkanal') ?? chs[0];
          return (
            <Pressable
              key={m.id}
              onPress={() => main && openChannel(main.id)}
              style={({ pressed }) => [
                styles.listItem,
                {
                  backgroundColor: pressed ? colors.bg : colors.surface,
                  borderBottomColor: colors.line,
                },
              ]}
            >
              <View style={[styles.modAbbrAvatar, { backgroundColor: colors.navy }]}>
                <Text style={{ color: '#ffffff', fontSize: fs(11), fontWeight: '700' }}>
                  {m.abbr}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: fs(14), fontWeight: '600', color: colors.g900 }}>
                  {m.full}
                </Text>
                <Text style={{ fontSize: fs(12), color: colors.g500 }}>
                  {activeSemesterCode} · Hauptkanal
                  {subCount ? ` + ${subCount} Untergruppe${subCount > 1 ? 'n' : ''}` : ''}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.g400} />
            </Pressable>
          );
        })}

        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>KONTO</Text>
        <Pressable
          onPress={() => navigate('settings')}
          style={({ pressed }) => [
            styles.listItem,
            {
              backgroundColor: pressed ? colors.bg : colors.surface,
              borderBottomColor: colors.line,
            },
          ]}
        >
          <SettingsIcon size={20} color={colors.g600} />
          <Text style={{ flex: 1, fontSize: fs(14.5), fontWeight: '600', color: colors.g900 }}>
            Einstellungen
          </Text>
          <ChevronRight size={18} color={colors.g400} />
        </Pressable>

        <View style={{ padding: 18 }}>
          <LogoutButton variant="danger" showIcon />
        </View>
      </ScrollView>
    </View>
  );
}

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({
  value: i + 1,
  label: `${i + 1}.`,
}));
const MONTH_OPTIONS = MONTH_NAMES_DE.map((name, idx) => ({
  value: idx + 1,
  label: name,
}));

export function Settings() {
  const { settings: s, setSettings, navigate, reset, toast } = useUI();
  const {
    serverMode,
    setServerMode,
    accessToken,
    setAccessToken,
    userRole,
    setUserRole,
    displayName,
    userId,
    deleteAccount,
  } = useAuthContext();
  const {
    simulatedOffline,
    setSimulatedOffline,
    mediaCacheStats,
    clearOldMediaCache,
    semesterConfig,
    updateSemesterConfig,
    activeSemesterCode,
    activeSemesterLabel,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [deleting, setDeleting] = useState(false);
  const [tokenVisible, setTokenVisible] = useState(false);

  const autoDetectedSem = computeSemesterCodeForDate(undefined, semesterConfig);
  const setFlag = (k: 'highContrast' | 'showTabLabels' | 'reducedMotion') => (v: boolean) =>
    setSettings({ ...s, [k]: v });

  const shortName = displayName
    .split(' ')
    .map((w, i) => (i === 0 ? w : `${w[0]}.`))
    .join(' ');

  const cycleServerMode = () => {
    const order: ('live' | 'backup' | 'mock')[] = ['live', 'backup', 'mock'];
    const next = order[(order.indexOf(serverMode) + 1) % order.length]!;
    setServerMode(next);
    const labels = {
      live: 'Server: HSE-Live (www2.hs-esslingen.de)',
      backup: 'Server: Backup (api.chat.throin.de)',
      mock: 'Server: Mockup-Daten (Lokal)',
    };
    toast(labels[next]);
  };

  const serverModeLabel =
    serverMode === 'live'
      ? 'HSE-Server (Live)'
      : serverMode === 'backup'
        ? 'Backup (throin.de)'
        : 'Lokaler Mock-Server';

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccount();
      reset('login', 'pop');
      toast(`Konto ${userId} gelöscht`);
    } catch (e) {
      toast(formatError(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title="Einstellungen" />
      <ScrollView style={styles.flex1}>
        {/* 1. Konto & Profil (Oben) */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          KONTO & PROFIL
        </Text>
        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
            Hochschulkürzel
          </Text>
          <Text style={{ fontSize: fs(13.5), color: colors.g600, fontWeight: '600' }}>
            {userId}
          </Text>
        </View>
        <Pressable
          onPress={() => navigate('profile')}
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
            Anzeigename
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: fs(13.5), color: colors.g600, fontWeight: '600' }}>
              {shortName}
            </Text>
            <ChevronRight size={16} color={colors.g400} />
          </View>
        </Pressable>

        {/* 2. Usability & Barrierefreiheit */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          USABILITY & BARRIEREFREIHEIT
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Schriftgröße
            </Text>
            <Text style={{ fontSize: fs(12), fontWeight: '600', color: colors.g600 }}>
              {s.fontSizeScale === '130'
                ? 'Sehr groß (130 %)'
                : s.fontSizeScale === '115'
                  ? 'Groß (115 %)'
                  : 'Standard (100 %)'}
            </Text>
          </View>
          <View
            style={[
              styles.segGrid3,
              { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
            ]}
          >
            {(
              [
                { id: '100' as const, label: 'Standard (100 %)' },
                { id: '115' as const, label: 'Groß (115 %)' },
                { id: '130' as const, label: 'Sehr groß (130 %)' },
              ] as const
            ).map((opt) => {
              const active = s.fontSizeScale === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setSettings({ ...s, fontSizeScale: opt.id })}
                  style={[
                    styles.segCell,
                    { backgroundColor: active ? colors.navy : 'transparent' },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: fs(11),
                      fontWeight: '700',
                      color: active ? '#ffffff' : colors.g600,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Hoher Kontrast
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              WCAG AAA (7:1) & stärkere Konturen
            </Text>
          </View>
          <Switch
            value={s.highContrast}
            onValueChange={setFlag('highContrast')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Text-Labels in Navigation
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              Beschriftungen in unterer TabBar
            </Text>
          </View>
          <Switch
            value={s.showTabLabels}
            onValueChange={setFlag('showTabLabels')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Animationen reduzieren
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              Reduziert Übergänge & Bildschirmeffekte
            </Text>
          </View>
          <Switch
            value={s.reducedMotion}
            onValueChange={setFlag('reducedMotion')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        {/* 3. Medien-Speicher & Cache */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          MEDIEN-SPEICHER & CACHE (LRU / TTL)
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <HardDrive size={19} color={colors.navy} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>
                Lokaler Medien-Cache ({mediaCacheStats.count} / {mediaCacheStats.maxItems} Dateien)
              </Text>
              <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                Belegt: {formatFileSize(mediaCacheStats.totalBytes)} von max. 15 MB · Auto-Löschung
                nach 14 Tagen
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              disabled={mediaCacheStats.count === 0}
              onPress={() => void clearOldMediaCache(5)}
              style={[
                styles.smallOutlineBtn,
                {
                  flex: 1,
                  backgroundColor: colors.input,
                  borderColor: colors.line,
                  opacity: mediaCacheStats.count === 0 ? 0.5 : 1,
                },
              ]}
            >
              <Trash2 size={14} color={colors.navy} />
              <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.navy }}>
                Ältere bereinigen (Top 5)
              </Text>
            </Pressable>
            <Pressable
              disabled={mediaCacheStats.count === 0}
              onPress={() => void clearOldMediaCache(0)}
              style={[
                styles.smallOutlineBtn,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.line,
                  opacity: mediaCacheStats.count === 0 ? 0.5 : 1,
                },
              ]}
            >
              <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.navy }}>
                Alle leeren
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4. Ansicht & Rolle simulieren */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          ANSICHT & ROLLE SIMULIEREN (RECHTE-TEST)
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View
            style={[
              styles.segGrid3,
              { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
            ]}
          >
            {(
              [
                {
                  id: 'admin' as UserRole,
                  label: 'Admin',
                  Icon: ShieldCheck,
                  toastMsg: 'Rolle: Admin (Vollzugriff · Kann alle Räume & Module löschen)',
                },
                {
                  id: 'dozent' as UserRole,
                  label: 'Dozent',
                  Icon: GraduationCap,
                  toastMsg: 'Rolle: Dozent (Module erstellen, [Dozent]-Badge, eigene löschen)',
                },
                {
                  id: 'student' as UserRole,
                  label: 'Schüler',
                  Icon: User,
                  toastMsg: 'Rolle: Studierender (Räume erstellen & nur eigene Räume löschen)',
                },
              ] as const
            ).map(({ id, label, Icon, toastMsg }) => {
              const active = userRole === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    setUserRole(id);
                    toast(toastMsg);
                  }}
                  style={[
                    styles.segCell,
                    { backgroundColor: active ? colors.navy : 'transparent' },
                  ]}
                >
                  <Icon size={14} color={active ? '#ffffff' : colors.g600} strokeWidth={2.3} />
                  <Text
                    style={{
                      fontSize: fs(11.5),
                      fontWeight: '700',
                      color: active ? '#ffffff' : colors.g600,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ fontSize: fs(11.5), color: colors.g600, lineHeight: fs(17) }}>
            {userRole === 'admin'
              ? 'Admin (Standard): Darf Module & Räume erstellen sowie alle Räume und Module (inkl. Unterräumen) löschen.'
              : userRole === 'dozent'
                ? 'Dozent:in: Darf Module & Räume erstellen, wird im Chat mit [Dozent] markiert und darf eigene Module & Räume löschen.'
                : 'Schüler / Studierende:r: Darf Räume (Untergruppen & freie Gruppen) erstellen und nur eigene Räume löschen (keine Modul-Erstellung).'}
          </Text>
        </View>

        {/* 5. Semester-Zeitraum & Auto-Archivierung */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          SEMESTER-ZEITRAUM & AUTO-ARCHIVIERUNG
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line, gap: 10 },
          ]}
        >
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Calendar size={16} color={colors.navy} />
              <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.navy }}>
                Aktiv: {activeSemesterLabel} ({activeSemesterCode})
              </Text>
            </View>
            <Text style={{ fontSize: fs(11), fontWeight: '600', color: colors.g500 }}>
              {semesterConfig.mode === 'auto' ? 'Automatisch' : 'Simulation'}
            </Text>
          </View>

          <View
            style={[
              styles.segGrid3,
              { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
            ]}
          >
            {(
              [
                {
                  id: 'auto',
                  label: `Auto (${autoDetectedSem})`,
                  active: semesterConfig.mode === 'auto',
                  onSelect: () => {
                    updateSemesterConfig({ ...semesterConfig, mode: 'auto' });
                    toast(`Automatische Erkennung aktiv (${formatSemesterLabel(autoDetectedSem)})`);
                  },
                },
                {
                  id: 'WS26',
                  label: 'WS 26/27',
                  active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'WS26',
                  onSelect: () => {
                    updateSemesterConfig({
                      ...semesterConfig,
                      mode: 'manual',
                      manualSemester: 'WS26',
                    });
                    toast('Aktives Semester: WS 26/27 (SS25-Kurse archiviert)');
                  },
                },
                {
                  id: 'SS27',
                  label: 'SS 27 (Neu)',
                  active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'SS27',
                  onSelect: () => {
                    updateSemesterConfig({
                      ...semesterConfig,
                      mode: 'manual',
                      manualSemester: 'SS27',
                    });
                    toast('Neues Semester SS 27 gestartet · Alle WS26-Module + Unterräume archiviert!');
                  },
                },
                {
                  id: 'SS25',
                  label: 'SS 25',
                  active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'SS25',
                  onSelect: () => {
                    updateSemesterConfig({
                      ...semesterConfig,
                      mode: 'manual',
                      manualSemester: 'SS25',
                    });
                    toast('Aktives Semester: SS 25');
                  },
                },
              ] as const
            ).map((opt) => (
              <Pressable
                key={opt.id}
                onPress={opt.onSelect}
                style={[
                  styles.segCell,
                  { backgroundColor: opt.active ? colors.navy : 'transparent', paddingHorizontal: 3 },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: fs(10.5),
                    fontWeight: '700',
                    color: opt.active ? '#ffffff' : colors.g600,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.g700 }}>
                Beginn SSXX
              </Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <SelectField
                  label="Starttag Sommersemester"
                  value={semesterConfig.ssStartDay}
                  options={DAY_OPTIONS}
                  compact
                  style={{ width: 64 }}
                  onChange={(d) => {
                    updateSemesterConfig({ ...semesterConfig, ssStartDay: d });
                    toast(`SSXX-Beginn auf ${d}. ${MONTH_NAMES_DE[semesterConfig.ssStartMonth - 1]} gesetzt`);
                  }}
                />
                <SelectField
                  label="Startmonat Sommersemester"
                  value={semesterConfig.ssStartMonth}
                  options={MONTH_OPTIONS}
                  compact
                  style={{ flex: 1 }}
                  onChange={(m) => {
                    updateSemesterConfig({ ...semesterConfig, ssStartMonth: m });
                    toast(`SSXX-Beginn auf ${semesterConfig.ssStartDay}. ${MONTH_NAMES_DE[m - 1]} gesetzt`);
                  }}
                />
              </View>
            </View>

            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.g700 }}>
                Beginn WSXX
              </Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <SelectField
                  label="Starttag Wintersemester"
                  value={semesterConfig.wsStartDay}
                  options={DAY_OPTIONS}
                  compact
                  style={{ width: 64 }}
                  onChange={(d) => {
                    updateSemesterConfig({ ...semesterConfig, wsStartDay: d });
                    toast(`WSXX-Beginn auf ${d}. ${MONTH_NAMES_DE[semesterConfig.wsStartMonth - 1]} gesetzt`);
                  }}
                />
                <SelectField
                  label="Startmonat Wintersemester"
                  value={semesterConfig.wsStartMonth}
                  options={MONTH_OPTIONS}
                  compact
                  style={{ flex: 1 }}
                  onChange={(m) => {
                    updateSemesterConfig({ ...semesterConfig, wsStartMonth: m });
                    toast(`WSXX-Beginn auf ${semesterConfig.wsStartDay}. ${MONTH_NAMES_DE[m - 1]} gesetzt`);
                  }}
                />
              </View>
            </View>
          </View>

          <View style={styles.rowBetween}>
            <Text style={{ flex: 1, fontSize: fs(11), color: colors.g500, paddingRight: 8 }}>
              Zu Semesterbeginn werden alle Module + Unterräume älterer Semester automatisch ins
              Archiv verschoben.
            </Text>
            <Pressable
              onPress={() => {
                updateSemesterConfig(DEFAULT_SEMESTER_CONFIG);
                toast('Standard-Zeitraum wiederhergestellt (28. Feb. = SSXX · 31. Aug. = WSXX)');
              }}
              style={[
                styles.smallOutlineBtn,
                { backgroundColor: colors.input, borderColor: colors.line },
              ]}
            >
              <RotateCcw size={12} color={colors.navy} />
              <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.navy }}>
                Standard
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 6. Datenquelle & Server-Verbindung */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          DATENQUELLE & SERVER-VERBINDUNG
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View
            style={[
              styles.segGrid3,
              { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
            ]}
          >
            {(
              [
                { id: 'live', label: 'HSE-Live', msg: 'HSE-Server (www2.hs-esslingen.de) aktiv' },
                { id: 'backup', label: 'Backup', msg: 'Backup-Server (api.chat.throin.de) aktiv' },
                { id: 'mock', label: 'Mockup', msg: 'Mockup-Daten (Lokaler Server) aktiv' },
              ] as const
            ).map((opt) => {
              const active = serverMode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    setServerMode(opt.id);
                    toast(opt.msg);
                  }}
                  style={[
                    styles.segCell,
                    { backgroundColor: active ? colors.navy : 'transparent' },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: fs(11.5),
                      fontWeight: '700',
                      color: active ? '#ffffff' : colors.g600,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          onPress={cycleServerMode}
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
            Aktiver Endpunkt
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: fs(13), color: colors.g600, fontWeight: '600' }}>
              {serverModeLabel}
            </Text>
            <ChevronRight size={16} color={colors.g400} />
          </View>
        </Pressable>

        {serverMode === 'live' && (
          <View
            style={[
              styles.settingBlock,
              { backgroundColor: colors.surface, borderBottomColor: colors.line },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={{ fontSize: fs(13.5), color: colors.g900, fontWeight: '500' }}>
                X-Access-Token (HSE-Live)
              </Text>
              <Text
                style={{
                  fontSize: fs(11),
                  fontWeight: '600',
                  color: accessToken.trim() ? colors.navy : colors.g500,
                }}
              >
                {accessToken.trim() ? 'Gespeichert' : 'Fehlt'}
              </Text>
            </View>
            <View style={{ position: 'relative', flexDirection: 'row', alignItems: 'center' }}>
              <TextInput
                value={accessToken}
                onChangeText={setAccessToken}
                placeholder="Token eingeben (z. B. a71d…)"
                placeholderTextColor={colors.g500}
                secureTextEntry={!tokenVisible}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.tokenInput,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.line,
                    color: colors.g900,
                    borderRadius: radii.md,
                    fontSize: fs(13),
                  },
                ]}
              />
              <Pressable
                onPress={() => setTokenVisible((v) => !v)}
                style={styles.tokenEyeBtn}
                accessibilityLabel={tokenVisible ? 'Token verbergen' : 'Token anzeigen'}
              >
                {tokenVisible ? (
                  <EyeOff size={16} color={colors.g500} />
                ) : (
                  <Eye size={16} color={colors.g500} />
                )}
              </Pressable>
            </View>
          </View>
        )}

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Offline-Modus simulieren
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              Trennt Server-Verbindung zum Testen von Backoff & Warteschleife
            </Text>
          </View>
          <Switch
            value={simulatedOffline}
            onValueChange={setSimulatedOffline}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        <View style={{ padding: 18, gap: 10 }}>
          <LogoutButton variant="secondary" />
          <Pressable
            disabled={deleting}
            onPress={() => void handleDeleteAccount()}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: colors.red10,
                borderColor: 'rgba(227, 0, 57, 0.3)',
                borderRadius: radii.md,
                opacity: deleting ? 0.6 : pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={{ color: colors.red, fontWeight: '700', fontSize: fs(14) }}>
              {deleting ? 'Lösche Konto…' : 'Konto löschen'}
            </Text>
          </Pressable>
        </View>
        <Text
          style={{
            textAlign: 'center',
            fontSize: fs(11),
            color: colors.g500,
            paddingBottom: 24,
          }}
        >
          HEy! v1.0.0 · React Native (Expo)
        </Text>
      </ScrollView>
    </View>
  );
}

export function Notifications() {
  const { notifs, markAllRead, openNotif } = useServerState();
  const { colors, fs } = useTheme();
  const fresh = notifs.filter((n) => n.unread);
  const old = notifs.filter((n) => !n.unread);

  const renderItem = (n: (typeof notifs)[number]) => (
    <Pressable
      key={n.id}
      onPress={() => openNotif(n)}
      style={({ pressed }) => [
        styles.notifItem,
        {
          backgroundColor: pressed ? colors.bg : colors.surface,
          borderBottomColor: colors.line,
        },
      ]}
    >
      <View
        style={[
          styles.notifDot,
          { backgroundColor: n.unread ? colors.red : colors.g300 },
        ]}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: fs(13.5), color: colors.g900, lineHeight: fs(19) }}>
          {n.html}
        </Text>
        <Text style={{ fontSize: fs(11.5), color: colors.g500, marginTop: 2 }}>{n.time}</Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <MainHeader title="Benachrichtigungen" />
      <ScrollView style={styles.flex1}>
        <View style={[styles.rowBetween, { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 4 }]}>
          <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.g500 }}>
            NEU ({fresh.length})
          </Text>
          <Pressable disabled={!fresh.length} onPress={markAllRead}>
            <Text
              style={{
                fontSize: fs(13),
                fontWeight: '600',
                color: fresh.length ? colors.navy : colors.g400,
              }}
            >
              Alle lesen
            </Text>
          </Pressable>
        </View>
        {fresh.map(renderItem)}
        {!fresh.length && (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <Text style={{ color: colors.g500, fontSize: fs(13.5) }}>Alles gelesen.</Text>
          </View>
        )}
        {old.length > 0 && (
          <>
            <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
              FRÜHER
            </Text>
            {old.map(renderItem)}
          </>
        )}
      </ScrollView>
      <TabBar active="notifications" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  secHeading: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 6,
  },
  profileHero: {
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 18,
  },
  profileAv: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileNameInput: {
    marginTop: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 200,
    textAlign: 'center',
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  profileChip: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  profileChipText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '600',
  },
  statRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingVertical: 14,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modAbbrAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingBlock: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segGrid3: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: 1.5,
  },
  segCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  tokenInput: {
    flex: 1,
    paddingLeft: 10,
    paddingRight: 38,
    paddingVertical: 8,
    borderWidth: 1.5,
  },
  tokenEyeBtn: {
    position: 'absolute',
    right: 4,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  dialogBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  notifDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginTop: 6,
  },
});
