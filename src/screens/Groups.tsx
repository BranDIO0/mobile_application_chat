import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  Check,
  ChevronRight,
  CloudDownload,
  Download,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react-native';
import { chatApi } from '../api/chatApi';
import { getAccessToken } from '../api/client';
import { CATEGORIES, type FileAtt } from '../data/catalog';
import { MainHeader, SubHeader, TabBar } from '../components/Layout';
import { SelectField } from '../components/SelectField';
import { initials, useAuthContext, useServerState, useUI } from '../context/AppContext';
import { useTheme } from '../theme/theme';
import { buildCustomGroupRoomName, formatFileSize } from '../utils/roomParser';

export function Catalog() {
  const { modules, joinModule, openModuleMain, canCreateModule, activeSemesterLabel } =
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
        {canCreateModule ? (
          <Pressable
            onPress={() => setModuleModalOpen(true)}
            style={({ pressed }) => [
              styles.btnPrimary,
              {
                height: 42,
                backgroundColor: colors.red,
                borderRadius: radii.md,
                opacity: pressed ? 0.85 : 1,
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
        {CATEGORIES.map((cat) => {
          const items = list.filter((m) => m.category === cat);
          if (!items.length) return null;
          return (
            <View key={cat}>
              <Text style={[styles.catHeading, { color: colors.g500, fontSize: fs(12) }]}>
                {cat.toUpperCase()}
              </Text>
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
                        onPress={() => setSubgroupModal(m.id)}
                        accessibilityLabel="Untergruppe erstellen"
                        style={[styles.roundIconBtn, { backgroundColor: colors.input }]}
                      >
                        <Plus size={16} color={colors.navy} />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      disabled={joiningId === m.id}
                      onPress={async () => {
                        setJoiningId(m.id);
                        await joinModule(m.id);
                        setJoiningId(null);
                      }}
                      style={[
                        styles.joinBtn,
                        { backgroundColor: colors.navy, borderRadius: radii.pill },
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

const FREEGROUP_TYPES = [
  { value: 'Freies Projekt', label: 'Freies Projekt' },
  { value: 'Studiengruppe', label: 'Studiengruppe' },
  { value: 'AStA / Hochschulgruppe', label: 'AStA / Hochschulgruppe' },
];

export function FreeGroup() {
  const { createCustomGroup } = useServerState();
  const { mockMode } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const [name, setName] = useState('');
  const [type, setType] = useState('Freies Projekt');
  const [invitee, setInvitee] = useState('');
  const [chips, setChips] = useState<string[]>(() => (mockMode ? ['abcdit44', 'abcdit09'] : []));
  const [busy, setBusy] = useState(false);

  const canCreate = Boolean(name.trim()) && !busy;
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

export function Invite() {
  const { activeChannel: ch, inviteState, sendInvite, profiles, withdrawInvite, removeMember } =
    useServerState();
  const { userId, displayName, mockMode } = useAuthContext();
  const { colors, fs, radii } = useTheme();
  const st = inviteState(ch.id);
  const [user, setUser] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (targetId?: string) => {
    const v = (targetId ?? user).trim().toLowerCase();
    if (!v) return setErr('Bitte ein Kürzel eingeben');
    if (!/^[a-z]{4,6}\w{0,4}$/i.test(v)) return setErr('Ungültiges Kürzel (z. B. jaehit00)');
    if (st.pending.includes(v) || st.members.some((m) => m.id.toLowerCase() === v))
      return setErr(`${v} ist bereits eingeladen oder Mitglied`);
    setBusy(true);
    setErr('');
    const errMsg = await sendInvite(ch.id, v);
    setBusy(false);
    if (errMsg) {
      setErr(errMsg);
    } else {
      setUser('');
    }
  };

  const needle = user.trim().toLowerCase();
  const availableServerUsers = profiles.filter(
    (prof) =>
      prof.userid.toLowerCase() !== userId.toLowerCase() &&
      !st.pending.includes(prof.userid.toLowerCase()) &&
      !st.members.some((m) => m.id.toLowerCase() === prof.userid.toLowerCase()),
  );
  const filteredServerUsers = needle
    ? availableServerUsers.filter((prof) =>
        `${prof.userid} ${prof.nickname} ${prof.fullname}`.toLowerCase().includes(needle),
      )
    : availableServerUsers;

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title="Einladen" sub={`${ch.name} (#${ch.chatid})`} />
      <ScrollView contentContainerStyle={styles.formBody} keyboardShouldPersistTaps="handled">
        <View style={styles.field}>
          <Text style={{ fontSize: fs(13), fontWeight: '600', color: colors.g700 }}>
            Hochschulkürzel oder Name suchen *
          </Text>
          <TextInput
            value={user}
            onChangeText={(v) => {
              setUser(v);
              setErr('');
            }}
            onSubmitEditing={() => void submit()}
            placeholder="z. B. jaehit00 oder Name filtern…"
            placeholderTextColor={colors.g500}
            autoCapitalize="none"
            editable={!busy}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: err ? colors.red : colors.inputBorder,
                color: colors.g900,
                borderRadius: radii.md,
                fontSize: fs(14),
              },
            ]}
          />
          {err ? (
            <Text style={{ color: colors.red, fontSize: fs(12) }}>{err}</Text>
          ) : (
            <Text style={{ color: colors.g500, fontSize: fs(11.5) }}>
              Tippe zum Filtern der Liste oder gib das Kürzel direkt ein
            </Text>
          )}
        </View>

        <Pressable
          disabled={busy}
          onPress={() => void submit()}
          style={[styles.btnPrimary, { backgroundColor: colors.red, borderRadius: radii.md }]}
        >
          <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14.5) }}>
            {busy ? 'Sende Einladung…' : 'Einladung senden'}
          </Text>
        </Pressable>

        {availableServerUsers.length > 0 && (
          <View style={{ gap: 6, marginTop: 4 }}>
            <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.g500 }}>
              REGISTRIERTE NUTZER ({filteredServerUsers.length}
              {needle ? ` von ${availableServerUsers.length}` : ''})
            </Text>
            {filteredServerUsers.length === 0 ? (
              <Text style={{ color: colors.g500, fontSize: fs(13) }}>
                Kein registrierter Nutzer für „{user}“ gefunden.
              </Text>
            ) : (
              <View style={[styles.cardList, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                {filteredServerUsers.map((prof) => (
                  <View
                    key={prof.hash || prof.userid}
                    style={[styles.listRow, { borderBottomColor: colors.line }]}
                  >
                    <View style={[styles.smAv, { backgroundColor: colors.navy }]}>
                      <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>
                        {prof.userid[0]!.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>
                        {prof.nickname}{' '}
                        <Text style={{ fontWeight: '400', color: colors.g500 }}>({prof.userid})</Text>
                      </Text>
                      <Text style={{ fontSize: fs(12), color: colors.g500 }}>{prof.fullname}</Text>
                    </View>
                    <Pressable
                      disabled={busy}
                      onPress={() => void submit(prof.userid)}
                      style={[styles.joinBtn, { backgroundColor: colors.navy, borderRadius: radii.pill }]}
                    >
                      <Text style={{ color: '#ffffff', fontSize: fs(12), fontWeight: '700' }}>
                        Einladen
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.g500, marginTop: 8 }}>
          EINLADUNGEN AUSSTEHEND
        </Text>
        {st.pending.length === 0 ? (
          <Text style={{ color: colors.g500, fontSize: fs(13) }}>Keine offenen Einladungen.</Text>
        ) : (
          <View style={[styles.cardList, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            {st.pending.map((u) => (
              <View key={u} style={[styles.listRow, { borderBottomColor: colors.line }]}>
                <View style={[styles.smAv, { backgroundColor: colors.navy }]}>
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>
                    {u[0]!.toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>{u}</Text>
                  <Text style={{ fontSize: fs(12), color: colors.g500 }}>Einladung gesendet</Text>
                </View>
                {mockMode && (
                  <Pressable onPress={() => withdrawInvite(ch.id, u)}>
                    <Text style={{ color: colors.red, fontWeight: '700', fontSize: fs(12.5) }}>
                      Zurückziehen
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}

        <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.g500, marginTop: 8 }}>
          AKTUELLE MITGLIEDER
        </Text>
        <View style={[styles.cardList, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          {st.members.map((m) => {
            const self = m.id === 'self';
            return (
              <View key={m.id} style={[styles.listRow, { borderBottomColor: colors.line }]}>
                <View style={[styles.smAv, { backgroundColor: self ? colors.red : colors.navy }]}>
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>
                    {self ? initials(displayName)[0] : m.id[0]!.toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>
                    {self ? `${userId} (Du)` : m.id}
                  </Text>
                  <Text style={{ fontSize: fs(12), color: colors.g500 }}>{m.role}</Text>
                </View>
                {!self && mockMode && (
                  <Pressable onPress={() => removeMember(ch.id, m.id)}>
                    <Text style={{ color: colors.g600, fontWeight: '600', fontSize: fs(12.5) }}>
                      Entfernen
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

export function Invitations() {
  const { invitations, respondInvitation, joinRoomById, openChannel } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [joinId, setJoinId] = useState('');
  const [joining, setJoining] = useState(false);

  const open = invitations.filter((i) => i.status === 'open');
  const archived = invitations.filter((i) => i.status !== 'open');

  const handleJoinById = async () => {
    const num = Number(joinId.trim());
    if (!joinId.trim() || Number.isNaN(num) || joining) return;
    setJoining(true);
    const ok = await joinRoomById(num);
    setJoining(false);
    if (ok) {
      setJoinId('');
      openChannel(String(num));
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <MainHeader title="Einladungen" />
      <ScrollView style={styles.flex1} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 10 }}>
          <View
            style={[
              styles.panel,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.g900 }}>
              Direkt per Raum-ID beitreten
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={joinId}
                onChangeText={setJoinId}
                keyboardType="numeric"
                placeholder="Raum-ID (z. B. 0 oder 12)"
                placeholderTextColor={colors.g500}
                onSubmitEditing={() => void handleJoinById()}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.input,
                    borderColor: colors.inputBorder,
                    color: colors.g900,
                    borderRadius: 10,
                    fontSize: fs(14),
                  },
                ]}
              />
              <Pressable
                disabled={!joinId.trim() || joining}
                onPress={() => void handleJoinById()}
                style={[
                  styles.joinBtn,
                  {
                    backgroundColor: !joinId.trim() || joining ? colors.g300 : colors.navy,
                    borderRadius: 10,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13) }}>
                  {joining ? '…' : 'Beitreten'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <Text style={[styles.catHeading, { color: colors.g500, fontSize: fs(12) }]}>
          OFFEN ({open.length})
        </Text>
        {open.length === 0 && (
          <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={{ color: colors.g500, fontSize: fs(13.5) }}>
              Keine offenen Einladungen.
            </Text>
          </View>
        )}
        {open.map((i) => (
          <View
            key={i.id}
            style={[
              styles.inviteCard,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.roomIconBox, { backgroundColor: colors.chatBg }]}>
                <MessageCircle size={20} color={colors.navy} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: fs(14.5), fontWeight: '700', color: colors.g900 }}>
                  {i.room}
                </Text>
                <Text style={{ fontSize: fs(12), color: colors.g500 }}>
                  Von {i.from} · {i.when}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Pressable
                onPress={() => void respondInvitation(i.id, true)}
                style={[
                  styles.invActionBtn,
                  { backgroundColor: colors.navy, borderRadius: radii.md },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13) }}>
                  Annehmen
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void respondInvitation(i.id, false)}
                style={[
                  styles.invActionBtn,
                  { backgroundColor: colors.input, borderRadius: radii.md },
                ]}
              >
                <Text style={{ color: colors.g700, fontWeight: '600', fontSize: fs(13) }}>
                  Ablehnen
                </Text>
              </Pressable>
            </View>
          </View>
        ))}

        {archived.length > 0 && (
          <>
            <Text style={[styles.catHeading, { color: colors.g500, fontSize: fs(12) }]}>
              ARCHIVIERT
            </Text>
            {archived.map((i) => (
              <View
                key={i.id}
                style={[
                  styles.listRow,
                  {
                    backgroundColor: colors.surface,
                    borderBottomColor: colors.line,
                    paddingHorizontal: 18,
                  },
                ]}
              >
                <View
                  style={[
                    styles.smAv,
                    { backgroundColor: i.status === 'accepted' ? colors.success : colors.g400 },
                  ]}
                >
                  {i.status === 'accepted' ? (
                    <Check size={15} color="#ffffff" strokeWidth={3} />
                  ) : (
                    <X size={15} color="#ffffff" strokeWidth={3} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: fs(14), fontWeight: '600', color: colors.g900 }}>
                    {i.room}
                  </Text>
                  <Text style={{ fontSize: fs(12), color: colors.g500 }}>
                    {i.status === 'accepted' ? 'Angenommen' : 'Abgelehnt'} · {i.when}
                  </Text>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <TabBar active="invitations" />
    </View>
  );
}

export function FileView() {
  const { openFileState, toast } = useUI();
  const { token, serverMode } = useAuthContext();
  const {
    channel,
    moduleOf,
    loadMediaFromCache,
    cacheMediaOnDemand,
    isMediaCachedLocally,
    isOffline,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const { file, sharedBy, channelId } = openFileState;
  const ch = channel(channelId);
  const mod = moduleOf(ch);
  const isImg = file.kind === 'img';
  const ext = file.name.split('.').pop()?.toUpperCase();
  const cachedLocally = isMediaCachedLocally(file, channelId);

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() =>
    file.url && file.url.startsWith('data:') ? file.url : null,
  );
  const [loadingOnDemand, setLoadingOnDemand] = useState<boolean>(false);
  const [fromLocalCache, setFromLocalCache] = useState<boolean>(() =>
    Boolean(file.url && file.url.startsWith('data:')),
  );

  const serverMediaUrl =
    file.photoid && token
      ? chatApi.photoUrl(file.photoid, token)
      : file.fileid && token
        ? chatApi.fileUrl(file.fileid, token)
        : file.url && file.url !== '#'
          ? file.url
          : undefined;

  useEffect(() => {
    let cancelled = false;
    const loadOnDemand = async () => {
      if (file.url && file.url.startsWith('data:')) {
        setResolvedUrl(file.url);
        setFromLocalCache(true);
        await cacheMediaOnDemand(file, channelId, file.url);
        return;
      }

      const cachedDataUrl = await loadMediaFromCache(file, channelId);
      if (cancelled) return;
      if (cachedDataUrl) {
        setResolvedUrl(cachedDataUrl);
        setFromLocalCache(true);
        return;
      }

      if (!serverMediaUrl || isOffline) {
        setResolvedUrl(null);
        setFromLocalCache(false);
        return;
      }

      setLoadingOnDemand(true);
      try {
        if (Platform.OS === 'web') {
          const headers: Record<string, string> = {};
          if (serverMode === 'live') {
            const accessTok = getAccessToken();
            if (accessTok) headers['X-Access-Token'] = accessTok;
          }
          const res = await fetch(serverMediaUrl, { headers });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          });
          if (cancelled) return;
          setResolvedUrl(dataUrl);
          setFromLocalCache(true);
          await cacheMediaOnDemand(file, channelId, dataUrl);
        } else {
          // Native download to cache directory
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const dest = `${FileSystem.cacheDirectory}dl_${Date.now()}_${safeName}`;
          const headers: Record<string, string> = {};
          if (serverMode === 'live') {
            const accessTok = getAccessToken();
            if (accessTok) headers['X-Access-Token'] = accessTok;
          }
          const dl = await FileSystem.downloadAsync(serverMediaUrl, dest, { headers });
          if (cancelled) return;
          const b64 = await FileSystem.readAsStringAsync(dl.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const mime = isImg ? 'image/jpeg' : 'application/pdf';
          const dataUrl = `data:${mime};base64,${b64}`;
          setResolvedUrl(dataUrl);
          setFromLocalCache(true);
          await cacheMediaOnDemand(file, channelId, dataUrl);
        }
      } catch {
        if (!cancelled) {
          setResolvedUrl(serverMediaUrl);
          setFromLocalCache(false);
        }
      } finally {
        if (!cancelled) setLoadingOnDemand(false);
      }
    };
    void loadOnDemand();
    return () => {
      cancelled = true;
    };
  }, [file, channelId, isImg, serverMediaUrl, isOffline, serverMode, loadMediaFromCache, cacheMediaOnDemand]);

  const handleDownloadOrShare = async () => {
    const targetUrl = resolvedUrl ?? serverMediaUrl;
    if (!targetUrl || targetUrl === '#') {
      toast(isOffline ? 'Offline: Datei nicht im lokalen Cache' : `${file.name} bereit`);
      return;
    }

    if (Platform.OS === 'web') {
      void Linking.openURL(targetUrl).catch(() => {});
      toast(`${file.name} geöffnet (${isImg ? 'getphoto' : 'getfile'})`);
      return;
    }

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const targetPath = `${FileSystem.cacheDirectory}${safeName}`;
      if (targetUrl.startsWith('data:')) {
        const b64 = targetUrl.split(',')[1] ?? '';
        await FileSystem.writeAsStringAsync(targetPath, b64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      } else {
        await FileSystem.downloadAsync(targetUrl, targetPath);
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(targetPath);
      } else {
        await Share.share({ message: file.name, url: targetPath });
      }
    } catch {
      toast(`${file.name} konnte nicht geteilt werden`);
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title={file.name}>
        <Pressable
          disabled={loadingOnDemand}
          onPress={() => void handleDownloadOrShare()}
          style={styles.roundIconBtn}
          accessibilityLabel="Herunterladen"
        >
          <Download size={21} color={colors.g900} />
        </Pressable>
      </SubHeader>
      <ScrollView contentContainerStyle={styles.filePreviewBody}>
        {loadingOnDemand ? (
          <View style={styles.fileLoaderBox}>
            <ActivityIndicator size="large" color={colors.navy} />
            <Text style={{ fontSize: fs(14), fontWeight: '700', color: colors.g900 }}>
              Lade {isImg ? 'Foto (getphoto)' : 'Datei (getfile)'} vom Server…
            </Text>
            <Text style={{ fontSize: fs(12), color: colors.g500, textAlign: 'center' }}>
              On-Demand-Abruf · Wird im LRU-Medien-Cache abgelegt
            </Text>
          </View>
        ) : isImg && resolvedUrl && resolvedUrl !== '#' ? (
          <Image
            source={{ uri: resolvedUrl }}
            style={[
              styles.filePreviewImg,
              { borderColor: colors.line, backgroundColor: colors.surface, borderRadius: radii.lg },
            ]}
            resizeMode="contain"
          />
        ) : (
          <View
            style={[
              styles.fileThumbCard,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <View
              style={[
                styles.fileThumbTop,
                { backgroundColor: isImg ? colors.navy : colors.red },
              ]}
            >
              {isImg ? (
                <ImageIcon size={40} color="#ffffff" strokeWidth={1.6} />
              ) : (
                <FileText size={40} color="#ffffff" strokeWidth={1.6} />
              )}
            </View>
            <View style={{ padding: 14, gap: 6 }}>
              <View style={{ height: 7, backgroundColor: colors.input, borderRadius: 4, width: '100%' }} />
              <View style={{ height: 7, backgroundColor: colors.input, borderRadius: 4, width: '75%' }} />
              <View style={{ height: 7, backgroundColor: colors.input, borderRadius: 4, width: '55%' }} />
            </View>
          </View>
        )}

        <Text style={{ fontSize: fs(16), fontWeight: '700', color: colors.g900, textAlign: 'center' }}>
          {file.name}
        </Text>
        <Text style={{ fontSize: fs(12.5), color: colors.g500 }}>
          {file.size} · {ext === 'JPG' ? 'JPEG' : ext} · {file.timestamp || '29.10.2026'}
        </Text>

        <View
          style={[
            styles.cacheBadge,
            {
              backgroundColor: cachedLocally || fromLocalCache ? colors.successBg : colors.chatBg,
            },
          ]}
        >
          {cachedLocally || fromLocalCache ? (
            <>
              <Check size={13} color={colors.success} strokeWidth={2.6} />
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.success }}>
                Lokal im LRU-Medien-Cache verfügbar
              </Text>
            </>
          ) : (
            <>
              <CloudDownload size={13} color={colors.navy} strokeWidth={2.4} />
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
                On-Demand via {isImg ? 'getphoto' : 'getfile'}
              </Text>
            </>
          )}
        </View>

        <Text style={{ fontSize: fs(12.5), color: colors.g600, marginTop: 4 }}>
          Geteilt von {sharedBy}
          {ch ? ` · ${ch.name}` : ''}
          {mod ? ` · ${mod.short}` : ''}
        </Text>

        <View style={{ width: '100%', gap: 10, marginTop: 12 }}>
          <Pressable
            disabled={loadingOnDemand}
            onPress={() => void handleDownloadOrShare()}
            style={[styles.btnPrimary, { backgroundColor: colors.red, borderRadius: radii.md }]}
          >
            <Download size={18} color="#ffffff" />
            <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
              Herunterladen / Öffnen
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleDownloadOrShare()}
            style={[styles.btnSecondary, { backgroundColor: colors.input, borderRadius: radii.md }]}
          >
            <Share2 size={18} color={colors.g900} />
            <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>Teilen</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

interface RoomAttachmentItem {
  msgId: string;
  file: FileAtt;
  senderLabel: string;
  timeLabel: string;
  caption?: string;
}

export function RoomMedia() {
  const { openFile } = useUI();
  const {
    activeChannel: ch,
    moduleOf,
    isMediaCachedLocally,
    mediaCacheStats,
    clearOldMediaCache,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const mod = moduleOf(ch);
  const [activeTab, setActiveTab] = useState<'photos' | 'docs'>('photos');

  const allAttachments: RoomAttachmentItem[] = ch.messages
    .filter((m): m is typeof m & { file: FileAtt } => Boolean(m.file))
    .map((m) => ({
      msgId: m.id,
      file: m.file,
      senderLabel: m.from === 'self' ? 'Du' : m.from,
      timeLabel: m.file.timestamp || m.time,
      caption: m.text,
    }))
    .reverse();

  const photos = allAttachments.filter((a) => a.file.kind === 'img');
  const docs = allAttachments.filter((a) => a.file.kind !== 'img');
  const displayed = activeTab === 'photos' ? photos : docs;

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader
        tone="chat"
        title="Dateien & Medien"
        sub={`${ch.name}${mod ? ` · ${mod.short}` : ''} · ${allAttachments.length} Einträge`}
      />

      <View
        style={[
          styles.mediaTabBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <Pressable
          onPress={() => setActiveTab('photos')}
          style={[
            styles.mediaTabBtn,
            activeTab === 'photos' && { borderBottomWidth: 3, borderBottomColor: colors.red },
          ]}
        >
          <ImageIcon size={16} color={activeTab === 'photos' ? colors.navy : colors.g500} />
          <Text
            style={{
              fontSize: fs(13),
              fontWeight: '700',
              color: activeTab === 'photos' ? colors.navy : colors.g500,
            }}
          >
            Fotos ({photos.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('docs')}
          style={[
            styles.mediaTabBtn,
            activeTab === 'docs' && { borderBottomWidth: 3, borderBottomColor: colors.red },
          ]}
        >
          <FileText size={16} color={activeTab === 'docs' ? colors.navy : colors.g500} />
          <Text
            style={{
              fontSize: fs(13),
              fontWeight: '700',
              color: activeTab === 'docs' ? colors.navy : colors.g500,
            }}
          >
            Dokumente ({docs.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
        {displayed.length === 0 ? (
          <View
            style={[
              styles.mediaEmptyBox,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <FolderOpen size={34} color={colors.g400} strokeWidth={1.6} />
            <Text style={{ fontSize: fs(14.5), fontWeight: '700', color: colors.g900 }}>
              {activeTab === 'photos'
                ? 'Noch keine Fotos in diesem Raum'
                : 'Noch keine Dokumente in diesem Raum'}
            </Text>
            <Text style={{ fontSize: fs(12.5), color: colors.g500, textAlign: 'center' }}>
              {activeTab === 'photos'
                ? 'Aufgenommene Kamera-Fotos und geteilte Bilder erscheinen automatisch hier.'
                : 'Geteilte PDFs, Übungsblätter und Vorlesungsunterlagen erscheinen hier.'}
            </Text>
          </View>
        ) : activeTab === 'photos' ? (
          <View style={styles.photoGrid}>
            {photos.map((item) => {
              const cached = isMediaCachedLocally(item.file, ch.id);
              const hasInlinePreview = Boolean(
                cached || (item.file.url && item.file.url.startsWith('data:')),
              );
              return (
                <Pressable
                  key={`${item.msgId}-${item.file.name}`}
                  onPress={() =>
                    openFile(
                      item.file,
                      item.senderLabel === 'Du' ? 'dir' : item.senderLabel,
                      ch.id,
                    )
                  }
                  style={[
                    styles.photoCard,
                    { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.md },
                  ]}
                >
                  <View style={[styles.photoThumb, { backgroundColor: colors.chatBg }]}>
                    {hasInlinePreview && item.file.url ? (
                      <Image
                        source={{ uri: item.file.url }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={{ alignItems: 'center', gap: 4 }}>
                        <ImageIcon size={26} color={colors.navy} />
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.navy }}>
                          On-Demand
                        </Text>
                      </View>
                    )}
                    <View
                      style={[
                        styles.photoCachePill,
                        { backgroundColor: cached ? colors.success : colors.navy },
                      ]}
                    >
                      <Text style={{ color: '#ffffff', fontSize: 9.5, fontWeight: '700' }}>
                        {cached ? 'Lokal' : 'getphoto'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ padding: 8 }}>
                    <Text numberOfLines={1} style={{ fontSize: fs(12), fontWeight: '700', color: colors.g900 }}>
                      {item.file.name}
                    </Text>
                    <Text numberOfLines={1} style={{ fontSize: fs(10.5), color: colors.g500 }}>
                      {item.senderLabel} · {item.file.size}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={[styles.cardList, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            {docs.map((item) => {
              const cached = isMediaCachedLocally(item.file, ch.id);
              return (
                <Pressable
                  key={`${item.msgId}-${item.file.name}`}
                  onPress={() =>
                    openFile(
                      item.file,
                      item.senderLabel === 'Du' ? 'dir' : item.senderLabel,
                      ch.id,
                    )
                  }
                  style={[styles.listRow, { borderBottomColor: colors.line }]}
                >
                  <View style={[styles.roomIconBox, { backgroundColor: colors.red10 }]}>
                    <FileText size={20} color={colors.red} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>
                      {item.file.name}
                    </Text>
                    <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                      Von {item.senderLabel} · {item.timeLabel} · {item.file.size}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.docBadge,
                      { backgroundColor: cached ? colors.successBg : colors.chatBg },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: cached ? colors.success : colors.navy,
                      }}
                    >
                      {cached ? 'Lokal' : 'Laden'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <HardDrive size={18} color={colors.navy} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.g900 }}>
                Lokaler Medien-Speicher (Auto-Bereinigung)
              </Text>
              <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                {mediaCacheStats.count} von max. {mediaCacheStats.maxItems} Dateien gecacht (
                {formatFileSize(mediaCacheStats.totalBytes)} / 15 MB · TTL: 14 Tage)
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: fs(11.5), color: colors.g600 }}>
            Ältere Bilder werden automatisch aus dem Gerätespeicher entfernt und erst bei Bedarf
            erneut über getphoto / getfile geladen.
          </Text>
          {mediaCacheStats.count > 0 && (
            <Pressable
              onPress={() => void clearOldMediaCache(0)}
              style={[styles.btnSecondary, { backgroundColor: colors.input, borderRadius: radii.md, height: 38 }]}
            >
              <Trash2 size={14} color={colors.navy} />
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
                Lokalen Medien-Cache freigeben ({mediaCacheStats.count})
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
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
  btnSecondary: {
    height: 44,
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
  catHeading: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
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
  cardList: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  smAv: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteCard: {
    marginHorizontal: 18,
    marginBottom: 10,
    padding: 14,
    borderWidth: 1,
  },
  roomIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invActionBtn: {
    flex: 1,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filePreviewBody: {
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  fileLoaderBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  filePreviewImg: {
    width: '92%',
    height: 240,
    borderWidth: 1.5,
  },
  fileThumbCard: {
    width: 140,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginBottom: 6,
  },
  fileThumbTop: {
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cacheBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  mediaTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  mediaTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  mediaEmptyBox: {
    padding: 28,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoCard: {
    width: '48%',
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoThumb: {
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  photoCachePill: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  docBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
  },
});
