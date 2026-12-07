import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SubHeader } from '../../components/Layout';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import { initials, useAuthContext, useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function Invite() {
  const {
    activeChannel: ch,
    inviteState,
    sendInvite,
    profiles,
    withdrawInvite,
    removeMember,
    isOffline,
  } = useServerState();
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
        {isOffline && (
          <OfflineNotice message="Offline – Einladungen können erst mit Serververbindung gesendet werden." />
        )}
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
          disabled={busy || isOffline}
          onPress={() => void submit()}
          style={[
            styles.btnPrimary,
            { backgroundColor: busy || isOffline ? colors.g300 : colors.red, borderRadius: radii.md },
          ]}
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
                      disabled={busy || isOffline}
                      onPress={() => void submit(prof.userid)}
                      style={[
                        styles.joinBtn,
                        {
                          backgroundColor: busy || isOffline ? colors.g300 : colors.navy,
                          borderRadius: radii.pill,
                        },
                      ]}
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
  btnPrimary: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  joinBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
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
});
