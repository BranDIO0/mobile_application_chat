import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronRight, Settings as SettingsIcon } from 'lucide-react-native';
import { SubHeader } from '../../components/Layout';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { getRoleDisplayLabel } from '../../data/roles';
import { useTheme } from '../../theme/theme';
import { LogoutButton } from './LogoutButton';

export function Profile() {
  const {
    displayName,
    setDisplayName,
    userId,
    mockMode,
    userRole,
    isSimulatingRole,
    detectedProgram,
  } = useAuthContext();
  const { modules, channels, openChannel, activeSemesterCode, activeSemesterLabel } =
    useServerState();
  const { navigate, toast } = useUI();
  const { colors, fs, radii } = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(displayName);

  const roleLabel = `${getRoleDisplayLabel(userRole)}${isSimulatingRole ? ' (Simuliert)' : ''}`;

  const roleChipLabel =
    userRole === 'admin'
      ? 'Admin'
      : userRole === 'dozent'
        ? isSimulatingRole
          ? '[Dozent] · Simuliert'
          : '[Dozent]'
        : isSimulatingRole
          ? 'Studierende:r · Simuliert'
          : 'Studierende:r';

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
              <Text style={styles.profileChipText}>
                {userRole === 'dozent'
                  ? 'Hochschule Esslingen'
                  : (detectedProgram?.profileLabel ?? 'Hochschule Esslingen')}
              </Text>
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
});
